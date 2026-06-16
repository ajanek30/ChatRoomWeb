import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from '../../shared/types.js';
import { registerSignalingHandlers } from './signaling.js';
import { getRoomList } from './roomManager.js';

const PORT = parseInt(process.env.PORT ?? '3001', 10);

// ============================================================
// Express + HTTP Server
// ============================================================
const app = express();
app.use(cors());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

const httpServer = createServer(app);

// ============================================================
// Socket.IO Server
// ============================================================
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log(`[Connected] ${socket.id}`);

  // Register all event handlers
  registerSignalingHandlers(io, socket);

  // Send the current room list to the newly connected client
  socket.emit('room:list-update', getRoomList());
});

// ============================================================
// Start Server
// ============================================================
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 LAN Video Chat signaling server running on http://0.0.0.0:${PORT}`);
  console.log(`   Local network clients can connect via this machine's LAN IP on port ${PORT}`);
});
