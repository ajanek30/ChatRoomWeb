// ============================================================
// Shared Types — LAN Video Chat
// This file defines the data contract between frontend and backend.
// Both sides must stay in sync with these definitions.
// ============================================================

/** A user within a room */
export interface User {
  id: string;        // socket.id
  nickname: string;
  isOwner: boolean;
}

/** Room summary shown in the lobby list */
export interface RoomSummary {
  id: string;
  name: string;
  ownerNickname: string;
  userCount: number;
}

/** Full room detail for users inside the room */
export interface RoomDetail {
  id: string;
  name: string;
  users: User[];
}

/** A single chat message */
export interface ChatMessage {
  id: string;
  nickname: string;
  text: string;
  timestamp: number;
}

// ============================================================
// Socket.IO Event Payloads
// ============================================================

export interface CreateRoomPayload {
  roomName: string;
  nickname: string;
}

export interface JoinRoomPayload {
  roomId: string;
  nickname: string;
}

export interface ChatMessagePayload {
  roomId: string;
  text: string;
}

export interface SignalPayload {
  targetSocketId: string;
  signal: unknown;
}

export interface ReadyPayload {
  targetSocketId: string;
}

// ============================================================
// Socket.IO Typed Events
// ============================================================

export interface ServerToClientEvents {
  'room:list-update': (rooms: RoomSummary[]) => void;
  'room:joined': (room: RoomDetail) => void;
  'room:user-joined': (user: User) => void;
  'room:user-left': (userId: string) => void;
  'room:closed': () => void;
  'room:error': (message: string) => void;
  'chat:message': (message: ChatMessage) => void;
  'signal:offer': (payload: { fromSocketId: string; signal: unknown }) => void;
  'signal:answer': (payload: { fromSocketId: string; signal: unknown }) => void;
  'signal:ice-candidate': (payload: { fromSocketId: string; signal: unknown }) => void;
  'signal:ready': (payload: { fromSocketId: string }) => void;
}

export interface ClientToServerEvents {
  'room:create': (payload: CreateRoomPayload) => void;
  'room:join': (payload: JoinRoomPayload) => void;
  'room:leave': () => void;
  'room:list': () => void;
  'chat:message': (payload: ChatMessagePayload) => void;
  'signal:offer': (payload: SignalPayload) => void;
  'signal:answer': (payload: SignalPayload) => void;
  'signal:ice-candidate': (payload: SignalPayload) => void;
  'signal:ready': (payload: ReadyPayload) => void;
}
