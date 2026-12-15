// Joga uma partida completa com 2 clientes e confere as regras principais.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const byId = Object.fromEntries(JSON.parse(readFileSync(new URL('../src/data/players.json', import.meta.url))).map((p) => [p.id, p]));
const env = { ...process.env, PORT: '3999', LOT_MS: '600', SNIPE_MS: '300', GAP_MS: '200', MATCH_TICK_MS: '20', MATCH_PAUSE_MS: '100', SLOTS: '3', BUDGET: '30' };
const srv = spawn(process.execPath, ['src/server.js'], { env, stdio: ['ignore', 'inherit', 'inherit'] });
const fail = (m) => { console.error('FALHOU:', m); srv.kill(); process.exit(1); };
setTimeout(() => fail('tempo esgotado'), 60000);
await new Promise((r) => setTimeout(r, 800));

const call = (c, e, d) => new Promise((r) => c.s.emit(e, d, r));
function check() {
  if (!(A.done && B.done)) return;
  const st = A.state;
  if (!st.members.every((m) => m.squad.length === st.config.slots)) fail('elenco incompleto');
  if (st.standings.length !== 2) fail('classificação inválida');
  if (!st.members.every((m) => m.budget === 27)) fail(`saldo inesperado: ${st.members.map((m) => m.budget)}`);
  const pts = st.standings.reduce((a, r) => a + r.points, 0);
  if (pts !== 2 && pts !== 3) fail(`pontos inesperados: ${pts}`);
  console.log('OK', JSON.stringify(st.standings), 'saldos', st.members.map((m) => m.budget));
  srv.kill(); process.exit(0);
}
const mk = (parity) => {
  const c = { s: io('http://localhost:3999', { auth: { token: randomUUID() } }), lastLot: 0 };
  c.s.on('room:state', (st) => {
    c.state = st;
    if (st.phase === 'auction' && st.lot && st.lot.id !== c.lastLot) {
      c.lastLot = st.lot.id;
      if (st.lot.id % 2 === parity) c.s.emit('bid:place', { lotId: st.lot.id, amount: 1 }, () => {});
    }
    if (st.phase === 'lineup') fail('a fase de escalação não deveria existir');
    if (st.phase === 'results' && !c.done) { c.done = true; check(); }
  });
  return c;
};
const A = mk(1), B = mk(0);
await Promise.all([A, B].map((c) => new Promise((r) => c.s.on('connect', r))));
const created = await call(A, 'room:create', { nickname: 'Ana', pack: 'ucm', public: true });
if (created.error) fail(created.error);
const listed = await call(B, 'rooms:list');
if (!listed.rooms?.some((r) => r.code === created.code)) fail('sala aberta não aparece na lista');
if (!listed.config?.budget) fail('lista sem configuração');
const joined = await call(B, 'room:join', { code: created.code, nickname: 'Beto' });
if (joined.error) fail(joined.error);
if (!(await call(B, 'auction:start')).error) fail('não-anfitrião conseguiu iniciar');
const started = await call(A, 'auction:start');
if (started.error) fail(started.error);
if (!(await call(A, 'bid:place', { lotId: 1, amount: 0 })).error) fail('lance inválido foi aceito');
