import { supabase } from '../lib/supabase.js';

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    );
  }
  return supabase;
}

export function mapSoloPlantRow(row) {
  return {
    id: row.id,
    type: row.plant_type,
    stage: row.stage,
    outcome: row.outcome,
    durationSeconds: row.duration_seconds,
    completedAt: row.completed_at,
    sourceLabel: 'Solo',
  };
}

export function mapRoomPlantRow(row, profilesById = {}, roomName = 'Study Room') {
  const profile = profilesById[row.user_id];
  return {
    id: row.id,
    userId: row.user_id,
    sessionId: row.session_id,
    type: row.plant_type,
    stage: row.stage,
    outcome: row.outcome,
    durationSeconds: row.duration_seconds,
    completedAt: row.completed_at,
    growerName: profile?.display_name || 'Student',
    sourceLabel: roomName,
  };
}

export async function fetchProfile(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .select('id, display_name, avatar_plant, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function upsertProfile(userId, displayName, avatarPlant) {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .upsert(
      {
        id: userId,
        display_name: displayName.trim(),
        avatar_plant: avatarPlant,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('id, display_name, avatar_plant, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteOwnAccount() {
  const client = requireClient();
  const { error } = await client.rpc('delete_own_account');
  if (error) throw error;
}

export async function fetchSoloPlants(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('solo_plants')
    .select('id, plant_type, stage, outcome, duration_seconds, completed_at')
    .eq('user_id', userId)
    .order('completed_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapSoloPlantRow);
}

export async function insertSoloPlant(userId, plant) {
  const client = requireClient();
  const { data, error } = await client
    .from('solo_plants')
    .insert({
      user_id: userId,
      plant_type: plant.type,
      stage: plant.stage,
      outcome: plant.outcome,
      duration_seconds: Math.max(0, Math.round(plant.durationSeconds || 0)),
      completed_at: plant.completedAt || new Date().toISOString(),
    })
    .select('id, plant_type, stage, outcome, duration_seconds, completed_at')
    .single();

  if (error) throw error;
  return mapSoloPlantRow(data);
}

export async function importGuestPlants(userId, guestPlants) {
  const client = requireClient();
  if (!Array.isArray(guestPlants) || guestPlants.length === 0) return [];

  const rows = guestPlants.map((plant) => ({
    user_id: userId,
    plant_type: plant.type,
    stage: plant.stage === 'full' ? 'full' : 'sprout',
    outcome: plant.outcome === 'gave_up' ? 'gave_up' : 'completed',
    duration_seconds: Math.max(0, Math.round(plant.durationSeconds || 0)),
    completed_at: plant.completedAt || new Date().toISOString(),
  }));

  const { data, error } = await client
    .from('solo_plants')
    .insert(rows)
    .select('id, plant_type, stage, outcome, duration_seconds, completed_at');

  if (error) throw error;
  return (data || []).map(mapSoloPlantRow);
}

export async function fetchUserRoomPlants(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('room_plants')
    .select('id, room_id, session_id, user_id, plant_type, stage, outcome, duration_seconds, completed_at, rooms(name)')
    .eq('user_id', userId)
    .order('completed_at', { ascending: false });

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    sessionId: row.session_id,
    type: row.plant_type,
    stage: row.stage,
    outcome: row.outcome,
    durationSeconds: row.duration_seconds,
    completedAt: row.completed_at,
    sourceLabel: row.rooms?.name || 'Study Room',
  }));
}

export async function fetchServerTimeOffsetMs() {
  const client = requireClient();
  const before = Date.now();
  const { data, error } = await client.rpc('get_server_time');
  const after = Date.now();

  if (error || !data) return 0;
  const serverMs = new Date(data).getTime();
  if (Number.isNaN(serverMs)) return 0;
  const midpoint = (before + after) / 2;
  return serverMs - midpoint;
}

export async function fetchMyRooms(userId) {
  const client = requireClient();
  const { data: memberships, error: memError } = await client
    .from('room_members')
    .select('room_id, role, joined_at')
    .eq('user_id', userId)
    .order('joined_at', { ascending: false });

  if (memError) throw memError;
  if (!memberships || memberships.length === 0) return [];

  const roomIds = memberships.map((m) => m.room_id);
  const { data: rooms, error: roomError } = await client
    .from('rooms')
    .select('*')
    .in('id', roomIds)
    .order('created_at', { ascending: false });

  if (roomError) throw roomError;
  return rooms || [];
}

export async function createRoom(name) {
  const client = requireClient();
  const { data, error } = await client.rpc('create_room', { p_name: name });
  if (error) throw error;
  return data;
}

export async function joinRoomByCode(code) {
  const client = requireClient();
  const { data, error } = await client.rpc('join_room_by_code', { p_code: code });
  if (error) throw error;
  return data;
}

export async function fetchRoomState(roomId) {
  const client = requireClient();

  const [{ data: room, error: roomErr }, { data: members, error: memErr }, { data: plants, error: plantErr }] =
    await Promise.all([
      client.from('rooms').select('*').eq('id', roomId).maybeSingle(),
      client
        .from('room_members')
        .select('room_id, user_id, role, joined_at')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true }),
      client
        .from('room_plants')
        .select('id, room_id, session_id, user_id, plant_type, stage, outcome, duration_seconds, completed_at')
        .eq('room_id', roomId)
        .order('completed_at', { ascending: false }),
    ]);

  if (roomErr) throw roomErr;
  if (memErr) throw memErr;
  if (plantErr) throw plantErr;
  if (!room) return null;

  const userIds = Array.from(
    new Set([
      ...(members || []).map((m) => m.user_id),
      ...(plants || []).map((p) => p.user_id),
    ])
  );

  let profilesById = {};
  if (userIds.length > 0) {
    const { data: profiles, error: profErr } = await client
      .from('profiles')
      .select('id, display_name, avatar_plant')
      .in('id', userIds);

    if (profErr) throw profErr;
    profilesById = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
  }

  return {
    room,
    members: (members || []).map((member) => ({
      ...member,
      displayName: profilesById[member.user_id]?.display_name || 'Student',
      avatarPlant: profilesById[member.user_id]?.avatar_plant || 'sunflower',
    })),
    plants: (plants || []).map((plant) => mapRoomPlantRow(plant, profilesById, room.name)),
  };
}

export async function leaveRoom(roomId) {
  const client = requireClient();
  const { error } = await client.rpc('leave_room', { p_room_id: roomId });
  if (error) throw error;
}

export async function kickRoomMember(roomId, targetUserId) {
  const client = requireClient();
  const { error } = await client.rpc('kick_room_member', {
    p_room_id: roomId,
    p_target_user_id: targetUserId,
  });
  if (error) throw error;
}

export async function resetRoomInviteCode(roomId) {
  const client = requireClient();
  const { data, error } = await client.rpc('reset_room_invite_code', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

export async function startRoomTimer(roomId, durationSeconds) {
  const client = requireClient();
  const { data, error } = await client.rpc('start_room_timer', {
    p_room_id: roomId,
    p_duration_seconds: durationSeconds,
  });
  if (error) throw error;
  return data;
}

export async function stopRoomTimer(roomId) {
  const client = requireClient();
  const { data, error } = await client.rpc('stop_room_timer', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

export async function recordRoomPlant(
  roomId,
  sessionId,
  plantType,
  stage,
  outcome,
  durationSeconds
) {
  const client = requireClient();
  const { data, error } = await client.rpc('record_room_plant', {
    p_room_id: roomId,
    p_session_id: sessionId,
    p_plant_type: plantType,
    p_stage: stage,
    p_outcome: outcome,
    p_duration_seconds: Math.max(0, Math.round(durationSeconds || 0)),
  });
  if (error) throw error;
  return data;
}
