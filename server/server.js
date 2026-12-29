const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const PORT = Number(process.env.PORT) || 10000;
const rooms = new Map();
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ game: 'NEON FRACTURE', status: 'online', service: 'room-server', transport: 'websocket', rooms: rooms.size }));
});
const wss = new WebSocketServer({ server });
function send(ws, data) { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }
function makeCode() { const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code; do { code = Array.from({length:6},()=>chars[Math.floor(Math.random()*chars.length)]).join(''); } while (rooms.has(code)); return code; }
function leave(ws) {
  const room = ws.room && rooms.get(ws.room);
  if (!room) return;
  if (room.host === ws) {
    if (room.guest) send(room.guest, {type:'peer-left'});
    rooms.delete(ws.room);
  } else if (room.guest === ws) {
    room.guest = null;
    send(room.host, {type:'peer-left'});
  }
  ws.room = null;
}
wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'create') {
      if (ws.room) leave(ws);
      const code = makeCode(); rooms.set(code, {host:ws, guest:null}); ws.room = code;
      send(ws, {type:'created', room:code}); return;
    }
    if (msg.type === 'join') {
      const code = String(msg.room || '').trim().toUpperCase(); const room = rooms.get(code);
      if (!room) { send(ws,{type:'error',code:'room-not-found',message:'Комната не найдена. Проверь код.'}); return; }
      if (room.host === ws) { send(ws,{type:'error',code:'same-player',message:'Нельзя подключиться к собственной комнате.'}); return; }
      if (room.guest && room.guest.readyState === WebSocket.OPEN) { send(ws,{type:'error',code:'room-full',message:'Комната уже заполнена.'}); return; }
      room.guest = ws; ws.room = code;
      send(ws,{type:'joined',room:code}); send(room.host,{type:'peer-joined',room:code}); return;
    }
    if (msg.type === 'relay') {
      const room = ws.room && rooms.get(ws.room); if (!room) return;
      const target = room.host === ws ? room.guest : room.host;
      if (target && msg.data && typeof msg.data === 'object') send(target,{type:'relay',data:msg.data}); return;
    }
    if (msg.type === 'leave') leave(ws);
  });
  ws.on('close', () => leave(ws));
  ws.on('error', () => leave(ws));
});
server.listen(PORT, '0.0.0.0', () => console.log(`NEON FRACTURE room server listening on ${PORT}`));
