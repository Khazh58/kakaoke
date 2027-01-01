'use strict';

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const MAX_CLIENTS_PER_ROOM = 8;
const MAX_PAYLOAD_BYTES = 64 * 1024;

const app = express();
const server = http.createServer(app);

const wss = new WebSocket.Server({
  server,
  path: '/ws',
  maxPayload: MAX_PAYLOAD_BYTES
});

// Active rooms and connected sockets.
const rooms = new Map();
const clients = new Map();

app.disable('x-powered-by');

app.use(express.static('public', {
  extensions: ['html']
}));

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'karaoke-link',
    rooms: rooms.size,
    connections: clients.size
  });
});

function send(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function makeRoomCode() {
  return `KL-${crypto.randomInt(100000, 1000000)}`;
}

function leave(ws) {
  const info = clients.get(ws);
  if (!info) return;

  const room = rooms.get(info.room);

  if (room) {
    if (info.role === 'host') {
      for (const peer of room.clients.values()) {
        send(peer.ws, {
          type: 'error',
          message: 'Host đã ngắt kết nối.'
        });
      }

      rooms.delete(info.room);
    } else {
      room.clients.delete(info.id);

      send(room.host, {
        type: 'peer-left',
        peerId: info.id
      });

      if (
        room.clients.size === 0 &&
        room.host.readyState !== WebSocket.OPEN
      ) {
        rooms.delete(info.room);
      }
    }
  }

  clients.delete(ws);
}

function handleCreateRoom(ws) {
  leave(ws);

  let code;

  do {
    code = makeRoomCode();
  } while (rooms.has(code));

  rooms.set(code, {
    host: ws,
    clients: new Map()
  });

  clients.set(ws, {
    role: 'host',
    room: code,
    id: 'host'
  });

  send(ws, {
    type: 'room-created',
    room: code
  });
}

function handleJoinRoom(ws, msg) {
  const code = String(msg.room || '')
    .trim()
    .toUpperCase()
    .slice(0, 12);

  const room = rooms.get(code);

  if (!room || room.host.readyState !== WebSocket.OPEN) {
    send(ws, {
      type: 'error',
      message: 'Không tìm thấy phòng. Kiểm tra mã phòng.'
    });
    return;
  }

  const previous = clients.get(ws);

  const alreadyInThisRoom =
    previous &&
    previous.role === 'client' &&
    previous.room === code;

  if (
    !alreadyInThisRoom &&
    room.clients.size >= MAX_CLIENTS_PER_ROOM
  ) {
    send(ws, {
      type: 'error',
      message: 'Phòng đã đủ 8 micro.'
    });
    return;
  }

  leave(ws);

  const id = crypto.randomUUID();

  const name = String(msg.name || 'Micro')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 24) || 'Micro';

  room.clients.set(id, {
    ws,
    name
  });

  clients.set(ws, {
    role: 'client',
    room: code,
    id
  });

  send(ws, {
    type: 'joined',
    room: code,
    id
  });

  send(room.host, {
    type: 'peer-joined',
    peerId: id,
    name
  });
}

function handleSignal(ws, msg) {
  const info = clients.get(ws);

  if (!info || !msg.data || typeof msg.data !== 'object') {
    return;
  }

  const room = rooms.get(info.room);

  if (!room) return;

  // Client sends WebRTC signal to host.
  if (info.role === 'client' && msg.to === 'host') {
    send(room.host, {
      type: 'signal',
      from: info.id,
      data: msg.data
    });

    return;
  }

  // Host sends WebRTC signal to a client.
  if (info.role === 'host' && typeof msg.to === 'string') {
    const peer = room.clients.get(msg.to);

    if (peer) {
      send(peer.ws, {
        type: 'signal',
        from: 'host',
        data: msg.data
      });
    }
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;

    try {
      msg = JSON.parse(raw.toString());
    } catch (_error) {
      send(ws, {
        type: 'error',
        message: 'Dữ liệu gửi lên không hợp lệ.'
      });

      return;
    }

    if (!msg || typeof msg.type !== 'string') {
      return;
    }

    switch (msg.type) {
      case 'create-room':
        handleCreateRoom(ws);
        break;

      case 'join-room':
        handleJoinRoom(ws, msg);
        break;

      case 'signal':
        handleSignal(ws, msg);
        break;

      default:
        break;
    }
  });

  ws.on('close', () => leave(ws));
  ws.on('error', () => leave(ws));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Karaoke Link listening on ${PORT}`);
});

function shutdown() {
  for (const ws of clients.keys()) {
    try {
      ws.close(1001, 'Server shutting down');
    } catch (_error) {
      // Ignore sockets that are already closed.
    }
  }

  server.close(() => process.exit(0));

  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);const express = require('express');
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
      for (const entry of room.clients.values()) send(entry.ws, { type: 'error', message: 'Host đã ngắt kết nối.' });
      rooms.delete(info.room);
    } else {
      room.clients.delete(info.id);
      send(room.host, { type: 'peer-left', peerId: info.id });
    }
  }
  clients.delete(ws);
}
wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === 'create-room') {
      leave(ws);
      let code;
