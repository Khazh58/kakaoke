const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const crypto = require('crypto');

const app = express();
app.disable('x-powered-by');
app.use(express.static('public', { extensions: ['html'] }));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'karaoke-link', rooms: rooms.size }));
const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws', maxPayload: 64 * 1024 });
const rooms = new Map();
const clients = new Map();

function send(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function makeCode() { return 'KL-' + crypto.randomInt(100000, 1000000); }
function leave(ws) {
  const info = clients.get(ws);
  if (!info) return;
  const room = rooms.get(info.room);
  if (room) {
    if (info.role === 'host') {
      for (const entry of room.clients.values()) {
        send(entry.ws, { type: 'error', code: 'host-left', message: 'Host đã ngắt kết nối.' });
        clients.delete(entry.ws);
      }
      rooms.delete(info.room);
    } else {
      room.clients.delete(info.id);
      send(room.host, { type: 'peer-left', peerId: info.id });
    }
  }
  clients.delete(ws);
}
wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'create-room') {
      leave(ws);
      let code;
      do { code = makeCode(); } while (rooms.has(code));
      rooms.set(code, { host: ws, clients: new Map() });
      clients.set(ws, { role: 'host', room: code, id: 'host' });
      send(ws, { type: 'room-created', room: code });
      return;
    }
    if (msg.type === 'join-room') {
      const code = (typeof msg.room === 'string' ? msg.room : '').toUpperCase().slice(0, 12);
      const room = rooms.get(code);
      if (!room || room.host.readyState !== WebSocket.OPEN) {
        send(ws, { type: 'error', code: 'no-room', message: 'Không tìm thấy phòng. Kiểm tra mã phòng.' });
        return;
      }
      if (room.clients.size >= 8) {
        send(ws, { type: 'error', message: 'Phòng đã đủ 8 micro.' });
        return;
      }
      leave(ws);
      const id = crypto.randomUUID();
      const name = ((typeof msg.name === 'string' && msg.name) || 'Micro').replace(/[<>]/g, '').slice(0, 24);
      room.clients.set(id, { ws, name });
      clients.set(ws, { role: 'client', room: code, id });
      send(ws, { type: 'joined', room: code, id });
      send(room.host, { type: 'peer-joined', peerId: id, name });
      return;
    }
    if (msg.type === 'signal') {
      const info = clients.get(ws);
      if (!info) return;
      const room = rooms.get(info.room);
      if (!room) return;
      if (info.role === 'client' && msg.to === 'host') {
        send(room.host, { type: 'signal', from: info.id, data: msg.data });
      } else if (info.role === 'host' && room.clients.has(msg.to)) {
        send(room.clients.get(msg.to).ws, { type: 'signal', from: 'host', data: msg.data });
      }
    }
  });
  ws.on('close', () => leave(ws));
  ws.on('error', () => leave(ws));
});
// Ping định kỳ: giữ kết nối không bị proxy cắt và dọn các máy đã mất mạng
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);
const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`Karaoke Link listening on ${port}`));
