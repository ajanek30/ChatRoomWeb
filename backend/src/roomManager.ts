import { v4 as uuidv4 } from 'uuid';
import type { User, RoomSummary, RoomDetail } from '../../shared/types.js';

// ============================================================
// In-Memory Room State
// ============================================================

export interface RoomState {
  id: string;
  name: string;
  ownerId: string; // socket.id of the room owner
  users: Map<string, User>; // socketId -> User
}

/** Map of roomId -> RoomState */
const rooms = new Map<string, RoomState>();

/** Reverse lookup: socketId -> roomId (for fast disconnect handling) */
const socketToRoom = new Map<string, string>();

// ============================================================
// Room Manager Functions
// ============================================================

/**
 * Creates a new room with the given name, owned by the specified socket.
 * The owner is added as the first user with isOwner=true.
 * @throws Error if the room name is empty or blank.
 */
export function createRoom(
  name: string,
  ownerSocketId: string,
  ownerNickname: string
): RoomDetail {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Room name cannot be empty.');
  }

  const roomId = uuidv4();
  const owner: User = {
    id: ownerSocketId,
    nickname: ownerNickname,
    isOwner: true,
  };

  const room: RoomState = {
    id: roomId,
    name: trimmedName,
    ownerId: ownerSocketId,
    users: new Map([[ownerSocketId, owner]]),
  };

  rooms.set(roomId, room);
  socketToRoom.set(ownerSocketId, roomId);

  return toRoomDetail(room);
}

/**
 * Joins an existing room.
 * @throws Error if room doesn't exist or nickname is already taken (case-insensitive).
 */
export function joinRoom(
  roomId: string,
  socketId: string,
  nickname: string
): RoomDetail {
  const room = rooms.get(roomId);
  if (!room) {
    throw new Error('Room not found. It may have been closed.');
  }

  // Check for duplicate nickname (case-insensitive)
  const lowerNickname = nickname.toLowerCase();
  for (const user of room.users.values()) {
    if (user.nickname.toLowerCase() === lowerNickname) {
      throw new Error(
        `Nickname "${nickname}" is already taken in this room. Please choose a different one.`
      );
    }
  }

  const newUser: User = {
    id: socketId,
    nickname,
    isOwner: false,
  };

  room.users.set(socketId, newUser);
  socketToRoom.set(socketId, roomId);

  return toRoomDetail(room);
}

/**
 * Removes a user from a room.
 * Returns the room state (or null if deleted), whether the leaving user
 * was the owner, and the socket IDs of remaining guests.
 */
export function leaveRoom(
  roomId: string,
  socketId: string
): { room: RoomState | null; wasOwner: boolean; guestIds: string[] } {
  const room = rooms.get(roomId);
  if (!room) {
    return { room: null, wasOwner: false, guestIds: [] };
  }

  const wasOwner = room.ownerId === socketId;
  room.users.delete(socketId);
  socketToRoom.delete(socketId);

  // Collect remaining guest socket IDs
  const guestIds = Array.from(room.users.keys());

  if (wasOwner) {
    // Owner left — room will be closed, clean up all remaining users
    for (const guestId of guestIds) {
      socketToRoom.delete(guestId);
    }
    return { room: null, wasOwner: true, guestIds };
  }

  // If room is empty after guest left, clean it up
  if (room.users.size === 0) {
    rooms.delete(roomId);
    return { room: null, wasOwner: false, guestIds: [] };
  }

  return { room, wasOwner: false, guestIds };
}

/**
 * Handles a socket disconnect by finding the room the socket was in
 * and removing them.
 * @returns Disconnect info or null if the socket wasn't in any room.
 */
export function handleDisconnect(
  socketId: string
): { roomId: string; wasOwner: boolean; guestIds: string[] } | null {
  const roomId = socketToRoom.get(socketId);
  if (!roomId) {
    return null;
  }

  const result = leaveRoom(roomId, socketId);
  return {
    roomId,
    wasOwner: result.wasOwner,
    guestIds: result.guestIds,
  };
}

/**
 * Returns a summary list of all active rooms for the lobby.
 */
export function getRoomList(): RoomSummary[] {
  const summaries: RoomSummary[] = [];

  for (const room of rooms.values()) {
    const owner = room.users.get(room.ownerId);
    summaries.push({
      id: room.id,
      name: room.name,
      ownerNickname: owner?.nickname ?? 'Unknown',
      userCount: room.users.size,
    });
  }

  return summaries;
}

/**
 * Returns full room detail (for users inside the room), or null if not found.
 */
export function getRoomDetail(roomId: string): RoomDetail | null {
  const room = rooms.get(roomId);
  if (!room) {
    return null;
  }
  return toRoomDetail(room);
}

/**
 * Returns the roomId for a given socket, or null if not in any room.
 */
export function getUserRoom(socketId: string): string | null {
  return socketToRoom.get(socketId) ?? null;
}

/**
 * Deletes a room from the map entirely. Also cleans up socketToRoom entries.
 */
export function deleteRoom(roomId: string): void {
  const room = rooms.get(roomId);
  if (room) {
    for (const userId of room.users.keys()) {
      socketToRoom.delete(userId);
    }
    rooms.delete(roomId);
  }
}

// ============================================================
// Helpers
// ============================================================

function toRoomDetail(room: RoomState): RoomDetail {
  return {
    id: room.id,
    name: room.name,
    users: Array.from(room.users.values()),
  };
}
