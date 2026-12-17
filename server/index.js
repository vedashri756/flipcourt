import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { CATEGORIES } from './prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const manager = new RoomManager(io);

function allowAction(socket, key, minIntervalMs) {
  const now = Date.now();
  if (!socket.data.rateLimits) socket.data.rateLimits = {};
  const last = socket.data.rateLimits[key] || 0;
  if (now - last < minIntervalMs) return false;
  socket.data.rateLimits[key] = now;
  return true;
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: manager.rooms.size, uptimeSec: Math.round(process.uptime()) });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    categories: CATEGORIES,
    lanIps: getLanIps(),
    publicRooms: manager.getPublicRooms(),
  });
});

io.on('connection', (socket) => {
  socket.emit('rooms:list', manager.getPublicRooms());

  socket.on('room:create', ({ playerName, avatar, isPublic = true }, cb) => {
    if (!allowAction(socket, 'create', 1500)) {
      cb?.({ ok: false, error: 'Slow down a moment before creating another room.' });
      return;
    }
    const { room, player } = manager.createRoom({
      hostSocketId: socket.id,
      playerName,
      avatar,
      isPublic,
    });
    socket.join(room.code);
    cb?.({ ok: true, code: room.code, playerId: player.id, state: manager.serializeRoom(room) });
  });

  socket.on('room:join', ({ code, playerName, avatar }, cb) => {
    const result = manager.joinRoom({
      code,
      socketId: socket.id,
      playerName,
      avatar,
    });
    if (result.error) {
      cb?.({ ok: false, error: result.error });
      return;
    }
    socket.join(result.room.code);
    manager.broadcastState(result.room);
    cb?.({
      ok: true,
      code: result.room.code,
      playerId: result.player.id,
      state: manager.serializeRoom(result.room),
    });
  });

  socket.on('room:addBot', ({ code }, cb) => {
    const res = manager.addBot(code, socket.id);
    cb?.(res);
  });

  socket.on('room:removeBot', ({ code, botId }) => {
    manager.removeBot(code, socket.id, botId);
  });

  socket.on('room:settings', ({ code, settings }) => {
    manager.updateSettings(code, socket.id, settings);
  });

  socket.on('room:ready', ({ code }) => {
    manager.toggleReady(code, socket.id);
  });

  socket.on('room:kick', ({ code, targetId }) => {
    manager.kickPlayer(code, socket.id, targetId);
  });

  socket.on('room:leave', ({ code }) => {
    manager.leaveRoom(code, socket.id);
  });

  socket.on('room:customPrompt', ({ code, prompt }, cb) => {
    const res = manager.addCustomPrompt(code, socket.id, prompt);
    cb?.(res);
  });

  socket.on('game:start', ({ code }, cb) => {
    const res = manager.startGame(code, socket.id);
    cb?.(res);
  });

  socket.on('game:pickStance', ({ code, stance }) => {
    manager.pickStance(code, socket.id, stance);
  });

  socket.on('game:argument', ({ code, text, source }) => {
    if (!allowAction(socket, 'argument', 650)) return;
    manager.postArgument(code, socket.id, { text, source });
  });

  socket.on('game:cite', ({ code, messageId }, cb) => {
    if (!allowAction(socket, 'cite', 800)) return;
    const res = manager.citeRecord(code, socket.id, { messageId });
    cb?.(res);
  });

  socket.on('game:typing', ({ code, stance }) => {
    if (!allowAction(socket, 'typing', 500)) return;
    const room = manager.rooms.get(code);
    const player = room?.players.get(socket.id);
    if (!player || !player.stance) return;
    socket.to(code).emit('room:typing', {
      playerId: socket.id,
      playerName: player.name,
      stance: stance || player.stance,
    });
  });

  socket.on('game:react', ({ code, messageId, emoji }) => {
    if (!allowAction(socket, 'react', 150)) return;
    manager.toggleReaction(code, socket.id, { messageId, emoji });
  });

  socket.on('game:vote', ({ code, bestFlipId, bestPointId }) => {
    manager.castVote(code, socket.id, { bestFlipId, bestPointId });
  });

  socket.on('game:next', ({ code }) => {
    manager.advanceFromVerdict(code, socket.id);
  });

  socket.on('game:rematch', ({ code }) => {
    manager.rematch(code, socket.id);
  });

  socket.on('game:skip', ({ code }) => {
    manager.skipPhase(code, socket.id);
  });

  // Voice status & WebRTC signaling
  socket.on('voice:state', ({ code, micEnabled, speaking }) => {
    manager.setVoiceState(code, socket.id, { micEnabled, speaking });
  });

  socket.on('webrtc:offer', ({ to, sdp }) => {
    io.to(to).emit('webrtc:offer', { from: socket.id, sdp });
  });

  socket.on('webrtc:answer', ({ to, sdp }) => {
    io.to(to).emit('webrtc:answer', { from: socket.id, sdp });
  });

  socket.on('webrtc:ice', ({ to, candidate }) => {
    io.to(to).emit('webrtc:ice', { from: socket.id, candidate });
  });

  socket.on('disconnect', () => {
    manager.handleDisconnect(socket.id);
  });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3001);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`FlipCourt server listening on http://localhost:${PORT}`);
});
