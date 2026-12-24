import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PLANT_STAGES,
  getGrowthStage,
  getPlantById,
  getPlantImagePath,
} from '../config/plants.js';
import { supabase } from '../lib/supabase.js';
import {
  fetchRoomState,
  fetchServerTimeOffsetMs,
  kickRoomMember,
  leaveRoom,
  recordRoomPlant,
  resetRoomInviteCode,
  startRoomTimer,
  stopRoomTimer,
} from '../services/studyService.js';
import {
  DEFAULT_TIMER_MODE,
  TIMER_MODES,
  formatCountdown,
} from '../utils/time.js';
import Garden from './Garden.jsx';
import MusicPlayer from './MusicPlayer.jsx';

const STATUS_LABELS = {
  studying: 'Studying',
  on_break: 'On break',
  away: 'Away',
};

/**
 * Live collaborative study room powered by Supabase Realtime + Postgres RPCs.
 * - Host starts/resets the shared timer; late joiners compute remaining time from server UTC.
 * - Leaving early plants a sprout only for that member without stopping the group timer.
 * - Presence shows Studying / On break / Away per member.
 */
export default function StudyRoom({
  roomId,
  user,
  profile,
  onExitRoom,
  onPersonalPlantRecorded,
}) {
  const [roomState, setRoomState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [selectedPreset, setSelectedPreset] = useState(DEFAULT_TIMER_MODE);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [myStatus, setMyStatus] = useState('on_break');
  const [presenceByUser, setPresenceByUser] = useState({});
  const [leftEarlySessionId, setLeftEarlySessionId] = useState(null);
  const [busyAction, setBusyAction] = useState(false);

  const channelRef = useRef(null);
  const recordedSessionIdsRef = useRef(new Set());
  const lastSeenSessionIdRef = useRef(null);

  const myAvatarPlant = profile?.avatar_plant || 'sunflower';
  const myDisplayName = profile?.display_name || 'Student';

  const loadRoom = useCallback(async () => {
    try {
      const [state, offset] = await Promise.all([
        fetchRoomState(roomId),
        fetchServerTimeOffsetMs(),
      ]);

      if (!state) {
        onExitRoom('This study room no longer exists.');
        return;
      }

      const amMember = state.members.some((m) => m.user_id === user.id);
      if (!amMember) {
        onExitRoom('You are no longer a member of that room.');
        return;
      }

      setServerOffsetMs(offset);
      setRoomState(state);
      setError('');
    } catch (err) {
      setError(err?.message || 'Could not refresh room.');
    } finally {
      setLoading(false);
    }
  }, [roomId, user.id, onExitRoom]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Subscribe to Realtime updates (room changes, member changes, shared plants, presence)
  useEffect(() => {
    if (!supabase) return undefined;

    const channel = supabase.channel(`study-room:${roomId}`, {
      config: {
        presence: { key: user.id },
      },
    });
    channelRef.current = channel;

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            onExitRoom('This study room was closed.');
            return;
          }
          if (payload.new) {
            setRoomState((prev) =>
              prev ? { ...prev, room: payload.new } : prev
            );
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_members',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          if (
            payload.eventType === 'DELETE' &&
            payload.old?.user_id === user.id
          ) {
            onExitRoom('You were removed from the room.');
            return;
          }
          loadRoom();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_plants',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          loadRoom();
        }
      )
      .on('broadcast', { event: 'room-sync' }, () => {
        loadRoom();
      })
      .on('presence', { event: 'sync' }, () => {
        const rawState = channel.presenceState();
        const nextMap = {};
        for (const [key, entries] of Object.entries(rawState)) {
          const latest = entries[entries.length - 1];
          if (latest) {
            nextMap[key] = latest;
          }
        }
        setPresenceByUser(nextMap);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: user.id,
            status: myStatus,
            updated_at: Date.now(),
          });
        }
      });

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [roomId, user.id, loadRoom, onExitRoom]);

  // Keep presence status synced whenever myStatus changes
  useEffect(() => {
    if (channelRef.current) {
      channelRef.current
        .track({
          user_id: user.id,
          status: myStatus,
          updated_at: Date.now(),
        })
        .catch(() => {});
    }
  }, [myStatus, user.id]);

  // Automatically reflect Away when tab is hidden while idle (not actively studying)
  const room = roomState?.room || null;
  const serverNowMs = nowMs + serverOffsetMs;
  const endMs = room?.timer_end_at ? new Date(room.timer_end_at).getTime() : 0;
  const totalMs = (room?.timer_duration_seconds || 1500) * 1000;
  const rawRemainingMs =
    room?.timer_status === 'running' && endMs > 0 ? Math.max(0, endMs - serverNowMs) : 0;
  const isTimerRunning = room?.timer_status === 'running' && rawRemainingMs > 0;
  const isParticipatingInCurrentSession =
    Boolean(room?.active_session_id) &&
    leftEarlySessionId !== room?.active_session_id;

  // Tick local clock while group timer is running
  useEffect(() => {
    if (!isTimerRunning) return undefined;

    const tick = () => setNowMs(Date.now());
    tick();
    const id = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isTimerRunning]);

  // Keep browser tab title synced with group timer
  useEffect(() => {
    if (isTimerRunning) {
      document.title = `${formatCountdown(rawRemainingMs)} — ${room?.name || 'StudyGarden'}`;
    } else {
      document.title = 'StudyGarden — Study together, grow together';
    }
    return () => {
      document.title = 'StudyGarden — Study together, grow together';
    };
  }, [isTimerRunning, rawRemainingMs, room?.name]);

  // When a new active_session_id starts, switch active members to 'studying'
  useEffect(() => {
    if (!room?.active_session_id) return;
    if (lastSeenSessionIdRef.current !== room.active_session_id) {
      lastSeenSessionIdRef.current = room.active_session_id;
      setLeftEarlySessionId(null);
      if (isTimerRunning) {
        setMyStatus((prev) => (prev === 'away' ? 'away' : 'studying'));
      }
    }
  }, [room?.active_session_id, isTimerRunning]);

  // Record this member's full plant when an active group session completes at 00:00
  useEffect(() => {
    if (!room || !roomState) return;
    if (room.timer_status !== 'running' || !room.active_session_id || !room.timer_end_at) {
      return;
    }

    const sessionId = room.active_session_id;
    const expired = endMs <= serverNowMs;
    if (!expired) return;

    if (
      leftEarlySessionId === sessionId ||
      recordedSessionIdsRef.current.has(sessionId)
    ) {
      return;
    }

    const alreadyRecorded = roomState.plants.some(
      (p) => p.sessionId === sessionId && p.userId === user.id
    );
    if (alreadyRecorded) {
      recordedSessionIdsRef.current.add(sessionId);
      return;
    }

    // Prevent late joiners arriving after a session ended from claiming past plants
    const myMembership = roomState.members.find((m) => m.user_id === user.id);
    const joinedAtMs = myMembership ? new Date(myMembership.joined_at).getTime() : Infinity;
    if (joinedAtMs > endMs) {
      recordedSessionIdsRef.current.add(sessionId);
      return;
    }

    recordedSessionIdsRef.current.add(sessionId);
    setMyStatus('on_break');

    recordRoomPlant(
      room.id,
      sessionId,
      myAvatarPlant,
      'full',
      'completed',
      room.timer_duration_seconds
    )
      .then(() => {
        setBanner(
          `Session complete! Your ${getPlantById(myAvatarPlant).name} was added to the shared garden and your streak.`
        );
        loadRoom();
        onPersonalPlantRecorded?.();
      })
      .catch((err) => {
        recordedSessionIdsRef.current.delete(sessionId);
        setError(err?.message || 'Could not save your session plant.');
      });
  }, [
    room,
    roomState,
    endMs,
    serverNowMs,
    leftEarlySessionId,
    user.id,
    myAvatarPlant,
    loadRoom,
    onPersonalPlantRecorded,
  ]);

  const progress = useMemo(() => {
    if (!isTimerRunning || totalMs <= 0) return 0;
    return Math.min(1, Math.max(0, (totalMs - rawRemainingMs) / totalMs));
  }, [isTimerRunning, totalMs, rawRemainingMs]);

  if (loading || !roomState || !room) {
    return (
      <section className="card">
        <p>{loading ? 'Opening study room...' : error || 'Loading...'}</p>
        {error && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onExitRoom()}
          >
            Back to rooms
          </button>
        )}
      </section>
    );
  }

  const isHost = room.host_id === user.id;
  const currentStage =
    leftEarlySessionId === room.active_session_id
      ? 'sprout'
      : getGrowthStage(progress);
  const progressPercent = Math.round(progress * 100);

  async function broadcastSync() {
    if (channelRef.current) {
      await channelRef.current
        .send({ type: 'broadcast', event: 'room-sync', payload: {} })
        .catch(() => {});
    }
  }

  async function handleStartGroupTimer() {
    setError('');
    setBanner('');
    setBusyAction(true);
    try {
      const durationSeconds = TIMER_MODES[selectedPreset].durationSeconds;
      const updatedRoom = await startRoomTimer(room.id, durationSeconds);
      setRoomState((prev) => (prev ? { ...prev, room: updatedRoom } : prev));
      setNowMs(Date.now());
      setMyStatus('studying');
      await broadcastSync();
    } catch (err) {
      setError(err?.message || 'Could not start group timer.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleStopGroupTimer() {
    setError('');
    setBusyAction(true);
    try {
      const updatedRoom = await stopRoomTimer(room.id);
      setRoomState((prev) => (prev ? { ...prev, room: updatedRoom } : prev));
      setMyStatus('on_break');
      await broadcastSync();
    } catch (err) {
      setError(err?.message || 'Could not reset timer.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleLeaveSessionEarly() {
    if (!room.active_session_id || !isTimerRunning) return;
    setError('');
    setBusyAction(true);
    try {
      const elapsedSeconds = Math.max(
        0,
        Math.round((totalMs - rawRemainingMs) / 1000)
      );
      setLeftEarlySessionId(room.active_session_id);
      recordedSessionIdsRef.current.add(room.active_session_id);
      setMyStatus('on_break');

      await recordRoomPlant(
        room.id,
        room.active_session_id,
        myAvatarPlant,
        'sprout',
        'gave_up',
        elapsedSeconds
      );
      setBanner(
        `You left this session early — a ${getPlantById(myAvatarPlant).name} sprout was planted. The group timer keeps running for everyone else.`
      );
      await loadRoom();
      onPersonalPlantRecorded?.();
    } catch (err) {
      setError(err?.message || 'Could not record early leave.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleLeaveRoom() {
    setError('');
    setBusyAction(true);
    try {
      await leaveRoom(room.id);
      await broadcastSync();
      onExitRoom(`Left "${room.name}".`);
    } catch (err) {
      setError(err?.message || 'Could not leave room.');
      setBusyAction(false);
    }
  }

  async function handleKickMember(targetUserId, targetName) {
    setError('');
    setBusyAction(true);
    try {
      await kickRoomMember(room.id, targetUserId);
      setBanner(`Removed ${targetName} from the room.`);
      await loadRoom();
      await broadcastSync();
    } catch (err) {
      setError(err?.message || 'Could not remove member.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleResetInviteCode() {
    setError('');
    setBusyAction(true);
    try {
      const nextCode = await resetRoomInviteCode(room.id);
      setRoomState((prev) =>
        prev ? { ...prev, room: { ...prev.room, invite_code: nextCode } } : prev
      );
      setBanner(`Invite code reset to #${nextCode}.`);
      await broadcastSync();
    } catch (err) {
      setError(err?.message || 'Could not reset invite code.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCopyInvite(type) {
    const text =
      type === 'link'
        ? `${window.location.origin}/?room=${room.invite_code}`
        : room.invite_code;
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(type === 'link' ? 'Invite link copied!' : 'Code copied!');
      window.setTimeout(() => setCopyFeedback(''), 2500);
    } catch {
      setCopyFeedback(`Share code: ${room.invite_code}`);
    }
  }

  return (
    <div className="study-room">
      <section className="card room-header-card" aria-labelledby="room-title-heading">
        <div className="room-header-top">
          <div>
            <h2 id="room-title-heading" className="card-title">
              {room.name}
            </h2>
            <p className="room-invite-meta">
              Invite code: <strong>#{room.invite_code}</strong> ·{' '}
              {roomState.members.length}/10 members
            </p>
          </div>
          <div className="room-header-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={() => handleCopyInvite('link')}
            >
              Copy invite link
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={() => handleCopyInvite('code')}
            >
              Copy code
            </button>
            {isHost && (
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={handleResetInviteCode}
                disabled={busyAction}
              >
                Reset code
              </button>
            )}
            <button
              type="button"
              className="btn btn-terracotta btn-compact"
              onClick={handleLeaveRoom}
              disabled={busyAction}
            >
              Leave room
            </button>
          </div>
        </div>
        {copyFeedback && (
          <p className="copy-feedback" role="status">
            {copyFeedback}
          </p>
        )}
      </section>

      {banner && (
        <div className="status-banner" role="status">
          <span>{banner}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBanner('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="auth-alert" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="app-grid">
        <div className="side-column">
          <section className="card timer-card" aria-labelledby="group-timer-heading">
            <h3 id="group-timer-heading" className="card-title">
              Group Timer
            </h3>

            {isHost && !isTimerRunning && (
              <div className="mode-switch" role="group" aria-label="Group session duration">
                {Object.values(TIMER_MODES).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`mode-btn${
                      selectedPreset === preset.id ? ' mode-btn--active' : ''
                    }`}
                    onClick={() => setSelectedPreset(preset.id)}
                    aria-pressed={selectedPreset === preset.id}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <div className="plant-stage-preview">
              <img
                src={getPlantImagePath(myAvatarPlant, currentStage)}
                alt={`${myDisplayName}'s ${getPlantById(myAvatarPlant).name}`}
                className={`plant-stage-img${
                  isTimerRunning && isParticipatingInCurrentSession
                    ? ' plant-stage-img--growing'
                    : ''
                }`}
              />
              <span className="stage-badge" aria-live="polite">
                {getPlantById(myAvatarPlant).name} ·{' '}
                {(PLANT_STAGES[currentStage] || PLANT_STAGES.sprout).label}
              </span>
            </div>

            <p className="timer-readout" aria-live="off">
              {isTimerRunning
                ? formatCountdown(rawRemainingMs)
                : formatCountdown(TIMER_MODES[selectedPreset].durationSeconds * 1000)}
            </p>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Group session progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
            >
              <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>

            {!isTimerRunning ? (
              isHost ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleStartGroupTimer}
                  disabled={busyAction}
                >
                  Start Group Timer
                </button>
              ) : (
                <p className="lobby-desc">
                  Waiting for the host to start the next session.
                </p>
              )
            ) : (
              <div className="timer-actions">
                {isParticipatingInCurrentSession ? (
                  <button
                    type="button"
                    className="btn btn-terracotta"
                    onClick={handleLeaveSessionEarly}
                    disabled={busyAction}
                  >
                    Leave session early
                  </button>
                ) : (
                  <p className="lobby-desc">
                    You left this session early. Group timer continues!
                  </p>
                )}

                {isHost && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleStopGroupTimer}
                    disabled={busyAction}
                  >
                    Reset group timer
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="card" aria-labelledby="members-heading">
            <div className="garden-header">
              <h3 id="members-heading" className="card-title">
                Members ({roomState.members.length}/10)
              </h3>
            </div>

            <div className="my-status-row" role="group" aria-label="Your room status">
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`status-pill-btn${
                    myStatus === key ? ' status-pill-btn--active' : ''
                  }`}
                  onClick={() => setMyStatus(key)}
                  aria-pressed={myStatus === key}
                >
                  {label}
                </button>
              ))}
            </div>

            <ul className="member-list">
              {roomState.members.map((member) => {
                const presence = presenceByUser[member.user_id];
                const effectiveStatus =
                  member.user_id === user.id
                    ? myStatus
                    : presence?.status || 'away';
                const memberIsHost = member.user_id === room.host_id;

                return (
                  <li key={member.user_id} className="member-row">
                    <div className="member-identity">
                      <img
                        src={getPlantImagePath(member.avatarPlant, 'full')}
                        alt=""
                        className="member-avatar"
                      />
                      <div>
                        <span className="member-name">
                          {member.displayName}
                          {member.user_id === user.id ? ' (You)' : ''}
                          {memberIsHost ? ' · Host' : ''}
                        </span>
                        <span
                          className={`member-status-badge member-status--${effectiveStatus}`}
                        >
                          {STATUS_LABELS[effectiveStatus] || 'Away'}
                        </span>
                      </div>
                    </div>

                    {isHost && member.user_id !== user.id && (
                      <button
                        type="button"
                        className="btn-link-danger"
                        onClick={() =>
                          handleKickMember(member.user_id, member.displayName)
                        }
                        disabled={busyAction}
                      >
                        Remove
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <MusicPlayer />
        </div>

        <Garden
          plants={roomState.plants}
          title="Shared Room Garden"
          showGrower
          emptyMessage="When members finish a group session together, everyone's plant blooms right here."
        />
      </div>
    </div>
  );
}
