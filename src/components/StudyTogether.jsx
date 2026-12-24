import { useCallback, useEffect, useState } from 'react';
import {
  createRoom,
  fetchMyRooms,
  joinRoomByCode,
} from '../services/studyService.js';
import StudyRoom from './StudyRoom.jsx';

/**
 * Study Together hub: create a room, join with a 6-digit code, or open an active room.
 */
export default function StudyTogether({
  user,
  profile,
  initialRoomId = null,
  onClearInitialRoom,
  onPersonalPlantRecorded,
}) {
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(initialRoomId);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const list = await fetchMyRooms(user.id);
      setRooms(list);
    } catch (err) {
      setError(err?.message || 'Could not load your study rooms.');
    } finally {
      setLoadingRooms(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (initialRoomId) {
      setActiveRoomId(initialRoomId);
      onClearInitialRoom?.();
    }
  }, [initialRoomId, onClearInitialRoom]);

  async function handleCreateRoom(event) {
    event.preventDefault();
    const trimmed = roomName.trim();
    if (!trimmed) {
      setError('Please enter a room name.');
      return;
    }

    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const created = await createRoom(trimmed);
      setRoomName('');
      setActiveRoomId(created.id);
      await loadRooms();
    } catch (err) {
      setError(err?.message || 'Could not create study room.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinByCode(event) {
    event.preventDefault();
    const cleanCode = joinCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Please enter a 6-digit invite code.');
      return;
    }

    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const joined = await joinRoomByCode(cleanCode);
      setJoinCode('');
      setActiveRoomId(joined.id);
      await loadRooms();
    } catch (err) {
      setError(err?.message || 'Could not join that room.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleExitRoom(message = '') {
    setActiveRoomId(null);
    if (message) {
      setNotice(message);
    }
    loadRooms();
  }

  if (activeRoomId) {
    return (
      <StudyRoom
        roomId={activeRoomId}
        user={user}
        profile={profile}
        onExitRoom={handleExitRoom}
        onPersonalPlantRecorded={onPersonalPlantRecorded}
      />
    );
  }

  return (
    <div className="together-lobby">
      {notice && (
        <div className="status-banner status-banner--sprout" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setNotice('')}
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

      <div className="together-actions-grid">
        <section className="card" aria-labelledby="create-room-heading">
          <h2 id="create-room-heading" className="card-title">
            Create a Study Room
          </h2>
          <p className="lobby-desc">
            Start a room for up to 10 students and lead a shared focus timer.
          </p>
          <form onSubmit={handleCreateRoom} className="lobby-form" noValidate>
            <label htmlFor="room-name-input" className="field-label">
              Room name
            </label>
            <input
              id="room-name-input"
              type="text"
              maxLength={48}
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="e.g. Organic Chem Prep"
              className="text-input"
              disabled={submitting}
            />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Room'}
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="join-room-heading">
          <h2 id="join-room-heading" className="card-title">
            Join with 6-Digit Code
          </h2>
          <p className="lobby-desc">
            Enter a friend&apos;s 6-digit code or open an invite link they shared.
          </p>
          <form onSubmit={handleJoinByCode} className="lobby-form" noValidate>
            <label htmlFor="room-code-input" className="field-label">
              6-digit invite code
            </label>
            <input
              id="room-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="text-input code-input"
              disabled={submitting}
            />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Joining...' : 'Join Room'}
            </button>
          </form>
        </section>
      </div>

      <section className="card" aria-labelledby="my-rooms-heading">
        <div className="garden-header">
          <h2 id="my-rooms-heading" className="card-title">
            Your Study Rooms
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={loadRooms}
            disabled={loadingRooms}
          >
            Refresh
          </button>
        </div>

        {loadingRooms ? (
          <p className="lobby-desc">Loading your rooms...</p>
        ) : rooms.length === 0 ? (
          <p className="lobby-desc">
            You haven&apos;t joined any rooms yet. Create one or enter a 6-digit
            code above.
          </p>
        ) : (
          <ul className="room-list">
            {rooms.map((room) => (
              <li key={room.id} className="room-list-item">
                <div>
                  <strong>{room.name}</strong>
                  <span className="room-list-meta">
                    Code: #{room.invite_code} ·{' '}
                    {room.host_id === user.id ? 'Host' : 'Member'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-compact"
                  onClick={() => setActiveRoomId(room.id)}
                >
                  Open Room
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
