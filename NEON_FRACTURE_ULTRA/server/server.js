'use strict';

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.use(cors({ origin: true }));
app.get('/', (_req, res) => res.json({ game: 'NEON FRACTURE', status: 'online', service: 'room-server' }));
app.get('/health', (_req, res) => res.status(200).json({ ok: true }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 1e5
});

const rooms = new Map();
const socketRoom = new Map();

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function leaveRoom(socket, notify = true) {
  const code = socketRoom.get(socket.id);
  if (!code) return;
  const room = rooms.get(code);
  socketRoom.delete(socket.id);
  socket.leave(code);
  if (!room) return;
  room.players = room.players.filter(id => id !== socket.id);
  if (notify) socket.to(code).emit('room-peer-left');
  if (room.players.length === 0) rooms.delete(code);
  else room.started = false;
}

io.on('connection', socket => {
  console.log('Connected:', socket.id);

  socket.on('create-room', ack => {
    if (socketRoom.has(socket.id)) leaveRoom(socket, false);
    const code = makeCode();
    rooms.set(code, { players: [socket.id], started: false, createdAt: Date.now() });
    socketRoom.set(socket.id, code);
    socket.join(code);
    if (typeof ack === 'function') ack({ ok: true, code });
    console.log('Room created:', code);
  });

  socket.on('join-room', (rawCode, ack) => {
    const code = String(rawCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Комната не найдена. Проверь код.' });
      return;
    }
    if (room.players.length >= 2 || room.started) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Комната уже заполнена.' });
      return;
    }
    if (socketRoom.has(socket.id)) leaveRoom(socket, false);
    room.players.push(socket.id);
    room.started = true;
    socketRoom.set(socket.id, code);
    socket.join(code);
    if (typeof ack === 'function') ack({ ok: true, code });
    io.to(code).emit('room-ready', { players: 2, hostId: room.players[0] });
    console.log('Room ready:', code);
  });

  socket.on('game-data', data => {
    const code = socketRoom.get(socket.id);
    const room = code && rooms.get(code);
    if (!room || !room.started || !data || typeof data !== 'object') return;
    const allowed = new Set(['state', 'hello', 'damage', 'nf-event']);
    if (data.type === 'damage') { data.amount = Math.max(0, Math.min(180, Number(data.amount) || 0)); data.headshot = !!data.headshot; }
    if (!allowed.has(data.type)) return;
    // Relay only small, known gameplay messages; never trust client-supplied room IDs.
    socket.to(code).emit('game-data', data);
  });

  socket.on('leave-room', () => leaveRoom(socket, true));
  socket.on('disconnect', () => {
    leaveRoom(socket, true);
    console.log('Disconnected:', socket.id);
  });
});

// Remove abandoned rooms periodically.
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [code, room] of rooms) if (room.createdAt < cutoff) rooms.delete(code);
}, 30 * 60 * 1000).unref();

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, '0.0.0.0', () => console.log(`NEON FRACTURE server running on port ${PORT}`));
