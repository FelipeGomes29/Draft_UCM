// Teste de carga: sobe o servidor real e simula várias salas simultâneas,
// cada uma com alguns técnicos dando lances até o fim do leilão e da disputa.
// Rodar: node scripts/load-test.js [salas] [técnicos_por_sala]
// Ex.:   node scripts/load-test.js 50 4      (50 salas, 4 técnicos cada = 200 conexões)
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const ROOMS = Number(process.argv[2] ?? 30);
const PER_ROOM = Number(process.argv[3] ?? 4);
const PORT = 3997;

// Lotes bem curtos para o leilão/partida correr rápido sob carga.
const env = {
  ...process.env, PORT: String(PORT),
  LOT_MS: '800', SNIPE_MS: '200', GAP_MS: '100', DECK_FACTOR: '1',
  MATCH_TICK_MS: '20', MATCH_PAUSE_MS: '50',
  SLOTS: '5', BUDGET: '100', MAX_MEMBERS: '8',
};
const srv = spawn(process.execPath, ['src/server.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
let serverErr = null;
srv.on('exit', (code) => { if (code !== 0 && code !== null) serverErr = `servidor saiu com código ${code}`; });
await new Promise((r) => setTimeout(r, 700));

const metrics = { connected: 0, connectErrors: 0, roomsCreated: 0, roomsFailed: 0, roomsFinished: 0, bidErrors: 0 };
const latencies = [];

function makeClient() {
  const c = io(`http://localhost:${PORT}`, { auth: { token: randomUUID() }, reconnection: false, timeout: 8000 });
  c.on('connect_error', () => { metrics.connectErrors++; });
  return c;
}
const call = (c, event, data) => {
  const t0 = Date.now();
  return new Promise((resolve) => {
    c.timeout(8000).emit(event, data, (err, res) => {
      latencies.push(Date.now() - t0);
      resolve(err ? { error: 'timeout' } : res);
    });
  });
};

async function runRoom(roomIndex) {
  const clients = Array.from({ length: PER_ROOM }, () => makeClient());
  await Promise.all(clients.map((c) => new Promise((resolve) => {
    c.on('connect', () => { metrics.connected++; resolve(); });
    c.on('connect_error', resolve);
  })));

  const states = new Map();
  for (const c of clients) c.on('room:state', (st) => states.set(c.id, st));

  const created = await call(clients[0], 'room:create', { nickname: `R${roomIndex}-1`, public: false });
  if (created.error) { metrics.roomsFailed++; clients.forEach((c) => c.close()); return; }
  for (let i = 1; i < clients.length; i++) {
    const j = await call(clients[i], 'room:join', { code: created.code, nickname: `R${roomIndex}-${i + 1}` });
    if (j.error) metrics.roomsFailed++;
  }
  const start = await call(clients[0], 'auction:start');
  if (start.error) { metrics.roomsFailed++; clients.forEach((c) => c.close()); return; }
  metrics.roomsCreated++;

  const lastLot = new Map();
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    const st = states.get(clients[0].id);
    if (st?.phase === 'results') { metrics.roomsFinished++; break; }
    if (st?.phase === 'auction' && st.lot && lastLot.get(roomIndex) !== st.lot.id) {
      lastLot.set(roomIndex, st.lot.id);
      // um técnico aleatório por lote dá um lance mínimo (gera contenção real no servidor)
      const bidder = clients[roomIndex % clients.length];
      const r = await call(bidder, 'bid:place', { lotId: st.lot.id, amount: (st.lot.currentBid || 0) + 1 });
      if (r?.error && r.error !== 'Esse lote já foi encerrado.' && !/frente|completo|mínimo/.test(r.error)) metrics.bidErrors++;
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  clients.forEach((c) => c.close());
}

const t0 = Date.now();
await Promise.all(Array.from({ length: ROOMS }, (_, i) => runRoom(i)));
const elapsed = Date.now() - t0;

latencies.sort((a, b) => a - b);
const p = (q) => latencies.length ? latencies[Math.floor(latencies.length * q)] : 0;
console.log('--- Resultado do teste de carga ---');
console.log(`Salas pedidas: ${ROOMS} | técnicos por sala: ${PER_ROOM} | conexões: ${ROOMS * PER_ROOM}`);
console.log(`Conectados: ${metrics.connected} | erros de conexão: ${metrics.connectErrors}`);
console.log(`Salas iniciadas: ${metrics.roomsCreated} | falharam ao criar/entrar/iniciar: ${metrics.roomsFailed}`);
console.log(`Salas que terminaram (chegaram a 'results') dentro do prazo: ${metrics.roomsFinished}`);
console.log(`Erros inesperados em lances: ${metrics.bidErrors}`);
console.log(`Latência de eventos (ida e volta): p50=${p(0.5)}ms p90=${p(0.9)}ms p99=${p(0.99)}ms max=${latencies.at(-1) ?? 0}ms`);
console.log(`Tempo total: ${(elapsed / 1000).toFixed(1)}s`);
if (serverErr) console.log(`AVISO: ${serverErr}`);

srv.kill();
process.exit(metrics.roomsFinished < ROOMS * 0.9 ? 1 : 0);