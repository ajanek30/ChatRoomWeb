import { v4 as uuidv4 } from 'uuid';
import type { Server, Socket } from 'socket.io';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  CreateRoomPayload,
  JoinRoomPayload,
  ChatMessagePayload,
  SignalPayload,
  ChatMessage,
} from '../../shared/types.js';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  handleDisconnect,
  getRoomList,
  getRoomDetail,
  getUserRoom,
  deleteRoom,
} from './roomManager.js';

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

/**
 * Registers all Socket.IO event handlers on a connected socket.
 * Every handler is wrapped in try-catch — errors are emitted as `room:error`.
 */
export function registerSignalingHandlers(
  io: TypedServer,
  socket: TypedSocket
): void {
  // ----------------------------------------------------------
  // room:list — client requests current lobby
  // ----------------------------------------------------------
  socket.on('room:list', () => {
    try {
      const rooms = getRoomList();
      socket.emit('room:list-update', rooms);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to list rooms.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // room:create — client creates a new room
  // ----------------------------------------------------------
  socket.on('room:create', (payload: CreateRoomPayload) => {
    try {
      const { roomName, nickname } = payload;
      const roomDetail = createRoom(roomName, socket.id, nickname);

      // Join the Socket.IO channel for this room
      socket.join(roomDetail.id);

      // Notify creator
      socket.emit('room:joined', roomDetail);

      // Broadcast updated room list to all connected clients
      io.emit('room:list-update', getRoomList());

      console.log(
        `[Room Created] "${roomDetail.name}" (${roomDetail.id}) by ${nickname} (${socket.id})`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create room.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // room:join — client joins an existing room
  // ----------------------------------------------------------
  socket.on('room:join', (payload: JoinRoomPayload) => {
    try {
      const { roomId, nickname } = payload;
      const roomDetail = joinRoom(roomId, socket.id, nickname);

      // Join the Socket.IO channel for this room
      socket.join(roomId);

      // Notify joiner with full room detail
      socket.emit('room:joined', roomDetail);

      // Notify existing room members about the new user
      const newUser = roomDetail.users.find((u) => u.id === socket.id);
      if (newUser) {
        socket.to(roomId).emit('room:user-joined', newUser);
      }

      // Broadcast updated room list to all connected clients
      io.emit('room:list-update', getRoomList());

      console.log(
        `[Room Joined] ${nickname} (${socket.id}) joined "${roomDetail.name}" (${roomId})`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to join room.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // room:leave — client voluntarily leaves
  // ----------------------------------------------------------
  socket.on('room:leave', () => {
    try {
      const roomId = getUserRoom(socket.id);
      if (!roomId) {
        return; // Not in any room, nothing to do
      }

      const { wasOwner, guestIds } = leaveRoom(roomId, socket.id);

      // Leave the Socket.IO channel
      socket.leave(roomId);

      if (wasOwner) {
        // Owner left — close room for everyone
        io.to(roomId).emit('room:closed');

        // Force all remaining sockets out of the channel
        for (const guestId of guestIds) {
          const guestSocket = io.sockets.sockets.get(guestId);
          if (guestSocket) {
            guestSocket.leave(roomId);
          }
        }

        // Delete the room
        deleteRoom(roomId);
      } else {
        // Guest left — notify remaining members
        socket.to(roomId).emit('room:user-left', socket.id);
      }

      // Broadcast updated room list to all connected clients
      io.emit('room:list-update', getRoomList());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to leave room.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // disconnect — socket disconnected (browser close, network drop, etc.)
  // ----------------------------------------------------------
  socket.on('disconnect', () => {
    try {
      const result = handleDisconnect(socket.id);
      if (!result) {
        console.log(`[Disconnected] ${socket.id} (was not in any room)`);
        return;
      }

      const { roomId, wasOwner, guestIds } = result;

      if (wasOwner) {
        // Owner disconnected — close room for everyone
        io.to(roomId).emit('room:closed');

        // Force all remaining sockets out of the channel
        for (const guestId of guestIds) {
          const guestSocket = io.sockets.sockets.get(guestId);
          if (guestSocket) {
            guestSocket.leave(roomId);
          }
        }

        // Delete the room
        deleteRoom(roomId);

        console.log(
          `[Disconnected] Owner ${socket.id} disconnected — room ${roomId} closed`
        );
      } else {
        // Guest disconnected — notify remaining members
        io.to(roomId).emit('room:user-left', socket.id);

        console.log(
          `[Disconnected] Guest ${socket.id} disconnected from room ${roomId}`
        );
      }

      // Broadcast updated room list to all connected clients
      io.emit('room:list-update', getRoomList());
    } catch (err) {
      // Can't emit to a disconnected socket, just log
      console.error(`[Disconnect Error] ${socket.id}:`, err);
    }
  });

  // ----------------------------------------------------------
  // chat:message — relay a chat message to the room
  // ----------------------------------------------------------
  socket.on('chat:message', (payload: ChatMessagePayload) => {
    try {
      const { roomId, text } = payload;

      const userRoomId = getUserRoom(socket.id);
      if (!userRoomId || userRoomId !== roomId) {
        socket.emit('room:error', 'You are not in this room.');
        return;
      }

      if (!text || !text.trim()) {
        socket.emit('room:error', 'Message cannot be empty.');
        return;
      }

      // Look up the sender's nickname from the room
      const roomDetail = getRoomDetail(roomId);
      const sender = roomDetail?.users.find((u) => u.id === socket.id);
      const nickname = sender?.nickname ?? 'Unknown';

      const chatMessage: ChatMessage = {
        id: uuidv4(),
        nickname,
        text: text.trim(),
        timestamp: Date.now(),
      };

      // Broadcast to everyone in the room (including sender)
      io.to(roomId).emit('chat:message', chatMessage);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send message.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // signal:offer — relay WebRTC offer to target peer
  // ----------------------------------------------------------
  socket.on('signal:offer', (payload: SignalPayload) => {
    try {
      const { targetSocketId, signal } = payload;

      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!targetSocket) {
        socket.emit('room:error', 'Target peer is no longer connected.');
        return;
      }

      targetSocket.emit('signal:offer', {
        fromSocketId: socket.id,
        signal,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to relay offer.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // signal:answer — relay WebRTC answer to target peer
  // ----------------------------------------------------------
  socket.on('signal:answer', (payload: SignalPayload) => {
    try {
      const { targetSocketId, signal } = payload;

      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!targetSocket) {
        socket.emit('room:error', 'Target peer is no longer connected.');
        return;
      }

      targetSocket.emit('signal:answer', {
        fromSocketId: socket.id,
        signal,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to relay answer.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // signal:ice-candidate — relay ICE candidate to target peer
  // ----------------------------------------------------------
  socket.on('signal:ice-candidate', (payload: SignalPayload) => {
    try {
      const { targetSocketId, signal } = payload;

      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!targetSocket) {
        // ICE candidates can arrive late; silently ignore
        return;
      }

      targetSocket.emit('signal:ice-candidate', {
        fromSocketId: socket.id,
        signal,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to relay ICE candidate.';
      socket.emit('room:error', message);
    }
  });

  // ----------------------------------------------------------
  // signal:ice-candidate — relay ICE candidate to target peer
  // ----------------------------------------------------------
  socket.on('signal:ice-candidate', (payload: SignalPayload) => {
    try {
      const { targetSocketId, signal } = payload;

      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!targetSocket) {
        // ICE candidates can arrive late; silently ignore
        return;
      }

      targetSocket.emit('signal:ice-candidate', {
        fromSocketId: socket.id,
        signal,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to relay ICE candidate.';
      socket.emit('room:error', message);
    }
  });
}
