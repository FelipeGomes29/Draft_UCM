// Testa a saída no meio do leilão: o bot assume o lugar e a partida termina normalmente.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const env = { ...process.env, PORT: '3998', LOT_MS: '3000', SNIPE_MS: '300', GAP_MS: '200', MATCH_TICK_MS: '20', MATCH_PAUSE_MS: '100', SLOTS: '3', BUDGET: '30' };
const srv = spawn(process.execPath, ['src/server.js'], { env, stdio: ['ignore', 'inherit', 'inherit'] });
const fail = (m) => { console.error('FALHOU:', m); srv.kill(); process.exit(1); };
setTimeout(() => fail('tempo esgotado'), 90000);
await new Promise((r) => setTimeout(r, 800));

const call = (c, e, d) => new Promise((r) => c.s.emit(e, d, r));
const mk = (bidParity) => {
  const c = { s: io('http://localhost:3998', { auth: { token: randomUUID() } }), lastLot: 0 };
  c.s.on('room:state', (st) => {
    c.state = st;
    if (bidParity !== null && st.phase === 'auction' && st.lot && st.lot.id !== c.lastLot) {
      c.lastLot = st.lot.id;
      if (st.lot.id % 2 === bidParity) c.s.emit('bid:place', { lotId: st.lot.id, amount: 1 }, () => {});
    }
    if (st.phase === 'results' && !c.done) { c.done = true; check(); }
  });
  return c;
};
const A = mk(1), B = mk(0), C = mk(null);
await Promise.all([A, B, C].map((c) => new Promise((r) => c.s.on('connect', r))));
const created = await call(A, 'room:create', { nickname: 'Ana', pack: 'ucm', public: false });
if (created.error) fail(created.error);
for (const [c, n] of [[B, 'Beto'], [C, 'Caio']]) { const j = await call(c, 'room:join', { code: created.code, nickname: n }); if (j.error) fail(j.error); }
if ((await call(A, 'auction:start')).error) fail('não iniciou');

// Caio sai no primeiro lote
while (!C.state?.lot) await new Promise((r) => setTimeout(r, 50));
await call(C, 'room:leave');
await new Promise((r) => setTimeout(r, 300));
const caio = A.state.members.find((m) => m.name === 'Caio');
if (!caio?.bot) fail('Caio deveria ser bot');
console.log('Caio virou bot');

function check() {
  if (!(A.done && B.done)) return;
  const st = A.state;
  if (st.members.length !== 3) fail('membros inesperados');
  if (!st.members.every((m) => m.squad.length === st.config.slots)) fail('elenco incompleto');
  for (const m of st.members) {
    const spent = Object.values(m.paid).reduce((a, b) => a + b, 0);
    if (spent !== st.config.budget - m.budget) fail(`gasto não bate para ${m.name}: ${spent} vs ${st.config.budget - m.budget}`);
  }
  const bot = st.members.find((m) => m.name === 'Caio');
  console.log('OK. Bot comprou', Object.keys(bot.paid).length, 'carta(s) por lance; saldo', bot.budget);
  console.log('Gastos:', st.members.map((m) => `${m.name}${m.bot ? '(bot)' : ''}: ${st.config.budget - m.budget}`).join(' | '));
  srv.kill(); process.exit(0);
}