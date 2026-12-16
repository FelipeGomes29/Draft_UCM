import { randomBytes, randomInt } from 'node:crypto';
import { config } from './config.js';
import { PLAYERS, LIST } from './data.js';
import { simulate } from './sim.js';
import { saveRoomResult } from './persist.js';

const rooms = new Map();     // código -> sala
const sessions = new Map();  // token -> { code, memberId }
let out = { state() {}, closed() {} };
export const setTransport = (t) => { out = t; };

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const fail = (error) => ({ error });
const uid = () => randomBytes(6).toString('hex');
const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const newCode = () => {
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += CHARS[randomInt(CHARS.length)];
    if (!rooms.has(c)) return c;
  }
};
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();

function ctx(token) {
  const s = sessions.get(token);
  const room = s && rooms.get(s.code);
  const member = room && room.members.find((m) => m.id === s.memberId);
  return member ? { room, member } : null;
}
const log = (room, msg) => { room.log.push(msg); if (room.log.length > 50) room.log.shift(); };

// ---------- estado que vai para os clientes ----------
export function snapshot(room, you) {
  const l = room.lot;
  return {
    now: Date.now(), you, code: room.code, hostId: room.hostId, phase: room.phase, public: room.public,
    config: { budget: config.budget, slots: config.slots, maxMembers: config.maxMembers },
    members: room.members.map((m) => ({
      id: m.id, name: m.name, online: m.online, bot: m.bot, budget: m.budget, squad: m.squad, paid: m.paid,
    })),
    lot: l && { id: l.id, index: l.index, total: l.total, playerId: l.playerId, currentBid: l.currentBid, leaderId: l.leaderId, endsAt: l.endsAt },
    log: room.log.slice(-30), match: room.match, standings: room.standings,
  };
}
function push(room) {
  for (const m of room.members) if (m.online && m.socketId) out.state(m.socketId, snapshot(room, m.id));
}
function deleteRoom(room) {
  clearTimeout(room.timer);
  clearBots(room);
  for (const m of room.members) {
    sessions.delete(m.token);
    if (m.online && m.socketId) out.closed(m.socketId);
  }
  rooms.delete(room.code);
}

// ---------- sala e lobby ----------
function addMember(room, token, socketId, name) {
  const m = { id: uid(), token, socketId, online: true, left: false, bot: false, name, budget: config.budget, squad: [], paid: {}, lastBid: 0 };  room.members.push(m);
  sessions.set(token, { code: room.code, memberId: m.id });
  if (!room.hostId) room.hostId = m.id;
}
function checkFree(token, nickname) {
  const s = sessions.get(token);
  if (s && rooms.get(s.code)) return fail('Você já está em uma sala.');
  sessions.delete(token);
  const name = cleanName(nickname);
  if (name.length < 2 || name.length > 16) return fail('Use um apelido de 2 a 16 caracteres.');
  return { name };
}
export function createRoom(token, socketId, nickname, isPublic) {
  const r = checkFree(token, nickname);
  if (r.error) return r;
  const room = {
    code: newCode(), phase: 'lobby', public: isPublic, hostId: null, members: [], log: [],
    lot: null, lotSeq: 0, deck: [], total: 0, timer: null, botTimers: [],
    match: null, standings: [], fixtures: [], history: [], saved: false,
    createdAt: Date.now(), emptySince: 0,
  };
  rooms.set(room.code, room);
  addMember(room, token, socketId, r.name);
  push(room);
  return { ok: true, code: room.code };
}
export function joinRoom(token, socketId, code, nickname) {
  const r = checkFree(token, nickname);
  if (r.error) return r;
  const room = rooms.get(String(code ?? '').trim().toUpperCase());
  if (!room) return fail('Sala não encontrada. Confira o código.');
  if (room.phase !== 'lobby') return fail('Essa sala já começou o leilão.');
  if (room.members.length >= config.maxMembers) return fail('A sala está cheia.');
  if (room.members.some((m) => m.name.toLowerCase() === r.name.toLowerCase())) return fail('Já existe um técnico com esse apelido na sala.');
  addMember(room, token, socketId, r.name);
  push(room);
  return { ok: true, code: room.code };
}
export function leaveRoom(token) {
  const c = ctx(token);
  if (!c) return { ok: true };
  const { room, member } = c;
  sessions.delete(token);
  member.online = false; member.socketId = null;
  if (room.phase === 'lobby') {
    room.members = room.members.filter((m) => m !== member);
    if (!room.members.length) { rooms.delete(room.code); return { ok: true }; }
    if (room.hostId === member.id) room.hostId = room.members[0].id;
    push(room);
    return { ok: true };
  }
  if (room.phase === 'results') member.left = true;
  else {
    // leilão ou disputa em andamento: um bot assume o lugar (mesmo saldo e elenco)
    member.bot = true;
    log(room, `${member.name} saiu. Um bot assumiu o lugar.`);
  }
  if (!room.members.some((m) => !m.bot && !m.left)) { deleteRoom(room); return { ok: true }; }
  push(room);
  if (member.bot) scheduleBots(room, false);
  return { ok: true };
}
export function attach(token, socketId) {
  const c = ctx(token);
  if (!c) return;
  c.member.socketId = socketId; c.member.online = true;
  push(c.room);
}
export function detach(token, socketId) {
  const c = ctx(token);
  if (!c || c.member.socketId !== socketId) return;
  c.member.online = false; c.member.socketId = null;
  push(c.room);
}
export function startSweeper() {
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.members.some((m) => m.online)) { room.emptySince = 0; continue; }
      if (!room.emptySince) room.emptySince = now;
      else if (now - room.emptySince > config.roomTtlMs) deleteRoom(room);
    }
  }, 60000).unref();
}

// ---------- leilão ----------
export function startAuction(token) {
  const c = ctx(token);
  if (!c) return fail('Sala não encontrada.');
  const { room, member } = c;
  if (room.hostId !== member.id) return fail('Só o anfitrião começa o leilão.');
  if (room.phase !== 'lobby') return fail('O leilão já começou.');
  if (room.members.length < config.minMembers) return fail('Precisa de pelo menos 2 técnicos.');
  room.deck = shuffle(LIST.map((p) => p.id)).slice(0, Math.min(LIST.length, room.members.length * config.slots * config.deckFactor));
  room.total = room.deck.length;
  room.phase = 'auction';
  log(room, 'O leilão começou.');
  nextLot(room);
  return { ok: true };
}
function nextLot(room) {
  clearTimeout(room.timer);
  clearBots(room);
  // bots não seguram o leilão: se só eles ainda têm vaga, o resto vem das sobras
  const open = room.members.some((m) => !m.left && !m.bot && m.squad.length < config.slots);
  if (!room.deck.length || !open) return endAuction(room);
  room.lot = {
    id: ++room.lotSeq, index: room.total - room.deck.length + 1, total: room.total, playerId: room.deck.shift(),
    currentBid: 0, leaderId: null, endsAt: Date.now() + config.lotMs, closed: false,
  };
  room.timer = setTimeout(() => closeLot(room), config.lotMs);
  push(room);
  scheduleBots(room, true);
}
function closeLot(room) {
  const lot = room.lot;
  if (!lot || lot.closed) return;
  lot.closed = true;
  clearBots(room);
  const p = PLAYERS[lot.playerId];
  const winner = room.members.find((m) => m.id === lot.leaderId);
  if (winner) {
    winner.budget -= lot.currentBid;
    winner.squad.push(lot.playerId);
    winner.paid[lot.playerId] = lot.currentBid;
    log(room, `${winner.name} levou ${p.nome} por R$ ${lot.currentBid}.`);
  } else log(room, `${p.nome} ficou sem lances.`);
  push(room);
  room.timer = setTimeout(() => nextLot(room), config.gapMs);
}
export function placeBid(token, lotId, amount) {
  const c = ctx(token);
  if (!c) return fail('Sala não encontrada.');
  const { room, member } = c;
  if (!room.lot || room.lot.id !== lotId) return fail('Esse lote já foi encerrado.');
  return applyBid(room, member, amount, true);
}
// Regras de lance, iguais para humanos e bots (human = aplica o limite de velocidade)
function applyBid(room, member, amount, human = false) {
  const lot = room.lot;
  const now = Date.now();
  if (room.phase !== 'auction' || !lot || lot.closed || now >= lot.endsAt) return fail('Esse lote já foi encerrado.');
  if (!Number.isInteger(amount)) return fail('Valor de lance inválido.');
  if (human) {
    if (now - member.lastBid < 120) return fail('Lances rápidos demais. Tente de novo.');
    member.lastBid = now;
  }
  const free = config.slots - member.squad.length;
  if (free <= 0) return fail('Seu elenco está completo.');
  if (lot.leaderId === member.id) return fail('Você já está na frente.');
  const min = lot.currentBid ? lot.currentBid + 1 : 1; // lance mínimo: R$ 1
  if (amount < min) return fail(`O lance mínimo é R$ ${min}.`);
  const max = member.budget - (free - 1); // guarda R$ 1 por vaga restante
  if (amount > max) return fail(free > 1 ? `Guarde R$ 1 por vaga restante. Seu máximo é R$ ${max}.` : 'Saldo insuficiente.');
  lot.currentBid = amount;
  lot.leaderId = member.id;
  lot.endsAt = Math.max(lot.endsAt, now + config.snipeMs); // anti-sniping
  clearTimeout(room.timer);
  room.timer = setTimeout(() => closeLot(room), lot.endsAt - now);
  log(room, `${member.name} deu R$ ${amount} em ${PLAYERS[lot.playerId].nome}.`);
  push(room);
  scheduleBots(room, false); // os bots reagem ao novo lance
  return { ok: true };
}

// ---------- bots (assumem o lugar de quem saiu no meio da partida) ----------
const TIER_MULT = { 'Lendário': 1.8, 'Épico': 1.2, 'Raro': 0.7, 'Comum': 0.25 };
function clearBots(room) {
  for (const t of room.botTimers ?? []) clearTimeout(t);
  room.botTimers = [];
}
// Teto do bot: parte do saldo por vaga livre, maior para cartas melhores.
// Comum só entra quando restam poucos lotes para completar o elenco.
function botCeiling(room, m, p) {
  const free = config.slots - m.squad.length;
  const max = m.budget - (free - 1);
  const needy = room.deck.length < free * 2;
  if (p.tier === 'Comum' && !needy) return 0;
  const jitter = 0.8 + randomInt(41) / 100; // 0,80 a 1,20
  const share = m.budget / free;
  return Math.min(max, Math.max(1, Math.round(share * (TIER_MULT[p.tier] ?? 0.25) * jitter)));
}
function scheduleBots(room, first) {
  clearBots(room);
  const lot = room.lot;
  if (room.phase !== 'auction' || !lot || lot.closed) return;
  for (const m of room.members) {
    if (!m.bot || m.squad.length >= config.slots) continue;
    const delay = first ? 1500 + randomInt(3500) : 700 + randomInt(1800);
    room.botTimers.push(setTimeout(() => botBid(room, m.id, lot.id), delay));
  }
}
function botBid(room, memberId, lotId) {
  const lot = room.lot;
  const m = room.members.find((x) => x.id === memberId);
  if (!m || !lot || lot.closed || lot.id !== lotId || room.phase !== 'auction') return;
  if (lot.leaderId === m.id || Date.now() >= lot.endsAt) return;
  const ceiling = botCeiling(room, m, PLAYERS[lot.playerId]);
  const next = lot.currentBid ? lot.currentBid + 1 : 1;
  if (next > ceiling) return;
  applyBid(room, m, Math.min(ceiling, next + (randomInt(4) === 0 ? 1 : 0)));
}
function endAuction(room) {
  clearTimeout(room.timer);
  clearBots(room);
  room.lot = null;
  // vagas que ninguém preencheu recebem as sobras (as cartas mais fracas, em rodízio)
  const owned = new Set(room.members.flatMap((m) => m.squad));
  const pool = shuffle(LIST.filter((p) => !owned.has(p.id))).sort((a, b) => a.ovr - b.ovr).map((p) => p.id);
  const filled = new Set();
  while (pool.length && room.members.some((m) => m.squad.length < config.slots)) {
    for (const m of room.members) if (m.squad.length < config.slots && pool.length) { m.squad.push(pool.shift()); filled.add(m.name); }
  }
  if (filled.size) log(room, `Vagas vazias preenchidas com sobras: ${[...filled].join(', ')}.`);
  log(room, 'Leilão encerrado. Começam as batalhas.');
  startMatches(room);
}

// ---------- partidas (as 5 cartas de cada técnico jogam) ----------
const sortStandings = (rows) =>
  rows.sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name));

function startMatches(room) {
  if (room.phase !== 'auction') return;
  clearTimeout(room.timer);
  room.phase = 'match';
  const pairs = [];
  for (let i = 0; i < room.members.length; i++) for (let j = i + 1; j < room.members.length; j++) pairs.push([room.members[i].id, room.members[j].id]);
  room.fixtures = shuffle(pairs);
  room.standings = room.members.map((m) => ({ id: m.id, name: m.name, points: 0, wins: 0, gf: 0, ga: 0 }));
  runFixture(room, 0);
}
function runFixture(room, i) {
  if (i >= room.fixtures.length) { room.phase = 'results'; push(room); persistResult(room); return; }
  const [home, away] = room.fixtures[i].map((id) => room.members.find((m) => m.id === id));
  const team = (m) => m.squad.map((id) => PLAYERS[id]);
  const sim = simulate(team(home), team(away), home.name, away.name);
  let minute = 0;
  const step = () => {
    minute = Math.min(90, minute + 5);
    const shown = sim.events.filter((e) => e.minute <= minute);
    const goals = (side) => shown.filter((e) => e.goal && e.side === side).length;
    room.match = {
      round: i + 1, rounds: room.fixtures.length, minute,
      home: { name: home.name, goals: goals('h') }, away: { name: away.name, goals: goals('a') },
      events: shown.map(({ minute: m, text }) => ({ minute: m, text })),
    };
    if (minute >= 90) {
      applyResult(room, home, away, sim.goals, i + 1, sim.events);
      push(room);
      room.timer = setTimeout(() => runFixture(room, i + 1), config.pauseMs);
      return;
    }
    push(room);
    room.timer = setTimeout(step, config.tickMs);
  };
  step();
}
function applyResult(room, home, away, [gh, ga], round, events) {
  room.history.push({
    round, home: home.id, away: away.id, homeGoals: gh, awayGoals: ga,
    events: events.map((e) => ({ minute: e.minute, side: e.side, isGoal: !!e.goal, text: e.text })),
  });
  const row = (m) => room.standings.find((r) => r.id === m.id);
  const h = row(home), a = row(away);
  h.gf += gh; h.ga += ga; a.gf += ga; a.ga += gh;
  if (gh > ga) { h.points += 3; h.wins++; } else if (ga > gh) { a.points += 3; a.wins++; } else { h.points++; a.points++; }
  sortStandings(room.standings);
}
function persistResult(room) {
  if (room.saved) return;
  room.saved = true;
  void saveRoomResult(room, config); // não trava o jogo; falha só vai para o log
}
// ---------- salas abertas (lista da página inicial) ----------
export function openRooms() {
  const list = [...rooms.values()]
    .filter((r) => r.public && r.phase === 'lobby' && r.members.length < config.maxMembers)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20)
    .map((r) => ({
      code: r.code,
      host: r.members.find((m) => m.id === r.hostId)?.name ?? '',
      members: r.members.length,
      max: config.maxMembers,
    }));
  return {
    ok: true,
    rooms: list,
    config: {
      budget: config.budget, slots: config.slots,
      minMembers: config.minMembers, maxMembers: config.maxMembers, lotSeconds: Math.round(config.lotMs / 1000),
    },
  };
}