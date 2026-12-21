import { createServer } from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import { config } from './config.js';
import * as R from './rooms.js';
import { createApi } from './api.js';

// Express cuida do HTTP "normal" (helmet, CORS, rate-limit, /health, /api/*);
// o Socket.IO é montado em cima do mesmo servidor HTTP para o tempo real.
const app = express();
createApi(app, { clientOrigin: config.origin });
const http = createServer(app);
const io = new Server(http, { cors: { origin: config.origin }, maxHttpBufferSize: 1e4 });
R.setTransport({
  state: (id, snap) => io.to(id).emit('room:state', snap),
  closed: (id) => io.to(id).emit('room:closed'),
});

io.on('connection', (socket) => {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length < 16 || token.length > 64) return socket.disconnect(true);
  R.attach(token, socket.id); // reconexão: devolve a sala do técnico

  let hits = [];
  const handle = (event, fn) =>
    socket.on(event, (data, ack) => {
      const cb = typeof ack === 'function' ? ack : () => {};
      const now = Date.now();
      hits = hits.filter((t) => now - t < 1000);
      if (hits.push(now) > 20) return cb({ error: 'Muitas ações seguidas. Aguarde um instante.' });
      try {
        cb(fn(data && typeof data === 'object' ? data : {}) || { ok: true });
      } catch (e) {
        console.error(event, e);
        cb({ error: 'Erro interno do servidor.' });
      }
    });

  handle('room:create', (d) => R.createRoom(token, socket.id, d.nickname, d.public === true));
  handle('rooms:list', () => R.openRooms());
  handle('room:join', (d) => R.joinRoom(token, socket.id, d.code, d.nickname));
  handle('auction:start', () => R.startAuction(token));
  handle('bid:place', (d) => R.placeBid(token, d.lotId, d.amount));
  handle('room:leave', () => R.leaveRoom(token));
  socket.on('disconnect', () => R.detach(token, socket.id));
});

R.startSweeper();
http.listen(config.port, () => console.log(`Draft server em http://localhost:${config.port}`));