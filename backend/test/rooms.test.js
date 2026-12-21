// Testes automatizados da lógica do leilão/sala (src/rooms.js).
// Rodar com: npm test  (usa o test runner nativo do Node, sem dependências extras)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// Config de teste: lotes de 1s (dá folga para os testes assíncronos sem
// deixar o teste do leilão completo lento), orçamento e vagas pequenos.
process.env.PORT = '0';
process.env.BUDGET = '30';
process.env.SLOTS = '2';
process.env.MAX_MEMBERS = '6';
process.env.DECK_FACTOR = '1';
process.env.LOT_MS = '1000';
process.env.SNIPE_MS = '150';
process.env.GAP_MS = '100';
process.env.MATCH_TICK_MS = '10';
process.env.MATCH_PAUSE_MS = '10';
process.env.ROOM_TTL_MS = '600000';

const R = await import('../src/rooms.js');

// Captura o último snapshot enviado a cada "socket" (aqui, um id fake por jogador).
const snaps = new Map();
R.setTransport({
  state: (id, snap) => snaps.set(id, snap),
  closed: () => {},
});

const player = (name) => ({ token: randomUUID(), socketId: randomUUID(), name });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('cleanName: remove caracteres de controle, <> e espaços duplicados', () => {
  assert.equal(R.cleanName('  Ana   Paula  '), 'Ana Paula');
  assert.equal(R.cleanName('<script>alert(1)</script>'), 'scriptalert(1)/script');
  assert.equal(R.cleanName('a\u0007b\u001fc'), 'abc');
  assert.equal(R.cleanName(null), '');
});

test('sala: apelido duplicado, apelido curto, sala cheia e token já em sala', () => {
  const A = player('Carla');
  const created = R.createRoom(A.token, A.socketId, A.name, false);
  assert.ok(created.ok, created.error);

  // mesmo token não pode criar/entrar em outra sala enquanto já está em uma
  const dup = R.createRoom(A.token, A.socketId, 'Carla2', false);
  assert.equal(dup.error, 'Você já está em uma sala.');

  // apelido repetido (case-insensitive) na mesma sala
  const B = player('carla');
  const sameName = R.joinRoom(B.token, B.socketId, created.code, 'carla');
  assert.match(sameName.error, /apelido/i);

  // apelido muito curto
  const C = player('X');
  const shortName = R.joinRoom(C.token, C.socketId, created.code, 'A');
  assert.match(shortName.error, /apelido/i);

  // sala não encontrada
  const notFound = R.joinRoom(randomUUID(), randomUUID(), 'ZZZZZ', 'Fulano');
  assert.match(notFound.error, /não encontrada/i);

  // preenche até o limite (MAX_MEMBERS=6: já tem a Carla, +5 cabem, a 6ª falha)
  const names = ['Davi', 'Edu', 'Fabio', 'Gabi', 'Helo', 'Ivo'];
  let last;
  for (const n of names) {
    const p = player(n);
    last = R.joinRoom(p.token, p.socketId, created.code, n);
  }
  assert.match(last.error, /cheia/i);
});

test('leilão: só o anfitrião inicia, mínimo de 2 técnicos, não inicia 2x', () => {
  const A = player('Ana2');
  const created = R.createRoom(A.token, A.socketId, A.name, false);

  const alone = R.startAuction(A.token);
  assert.match(alone.error, /pelo menos 2/);

  const B = player('Beto2');
  R.joinRoom(B.token, B.socketId, created.code, B.name);

  const byGuest = R.startAuction(B.token);
  assert.match(byGuest.error, /anfitrião/i);

  const ok = R.startAuction(A.token);
  assert.ok(ok.ok, ok.error);

  const again = R.startAuction(A.token);
  assert.match(again.error, /já começou/i);
});

test('leilão: lance mínimo, lance máximo, líder não repete lance, lote encerrado', async () => {
  // 5 técnicos: A dá o primeiro lance; C e D testam valores inválidos de
  // forma independente (lance "fresco", sem esbarrar no limite de 1 lance
  // a cada 120ms por técnico); E testa o teto do lance; B fecha no teto.
  const A = player('Ana3');
  const B = player('Beto3');
  const C = player('Caio3');
  const D = player('Duda3');
  const E = player('Eva3');
  const created = R.createRoom(A.token, A.socketId, A.name, false);
  R.joinRoom(B.token, B.socketId, created.code, B.name);
  R.joinRoom(C.token, C.socketId, created.code, C.name);
  R.joinRoom(D.token, D.socketId, created.code, D.name);
  R.joinRoom(E.token, E.socketId, created.code, E.name);
  R.startAuction(A.token);

  const lot = snaps.get(A.socketId).lot;
  assert.ok(lot, 'deveria haver um lote aberto');

  // lance 0 é inválido (mínimo é 1 no primeiro lance)
  assert.equal(R.placeBid(C.token, lot.id, 0).error, 'O lance mínimo é R$ 1.');
  // valor não inteiro (checado antes de qualquer outra regra)
  assert.equal(R.placeBid(C.token, lot.id, 1.5).error, 'Valor de lance inválido.');

  // lance válido: Ana abre com 1 crédito
  assert.ok(R.placeBid(A.token, lot.id, 1).ok);

  // o próprio líder não pode dar lance em cima de si mesmo (espera passar o
  // limite de 1 lance a cada 120ms por técnico antes de repetir)
  await sleep(150);
  assert.equal(R.placeBid(A.token, lot.id, 2).error, 'Você já está na frente.');

  // lance seguinte precisa ser pelo menos currentBid + 1
  assert.equal(R.placeBid(D.token, lot.id, 1).error, 'O lance mínimo é R$ 2.');

  // lance acima do máximo (budget 30, 2 vagas livres -> máximo = 30 - 1 = 29)
  const over = R.placeBid(E.token, lot.id, 1000);
  assert.match(over.error, /máximo/);

  // lance exatamente no teto funciona (outro técnico "fresco")
  assert.ok(R.placeBid(B.token, lot.id, 29).ok);

  // lote errado (id que não corresponde ao lote atual) é sempre rejeitado,
  // independente do limite de velocidade
  const closed = R.placeBid(A.token, lot.id + 999, 1000);
  assert.match(closed.error, /encerrado/i);
});

test('leilão completo: sem personagem repetido, sobras cobrem vagas vazias, saldo bate', async () => {
  const A = player('Xana');
  const B = player('Yuri');
  const created = R.createRoom(A.token, A.socketId, A.name, false);
  R.joinRoom(B.token, B.socketId, created.code, B.name);
  R.startAuction(A.token);

  // Ana disputa (e vence, sem concorrência) só os lotes de índice ímpar, até
  // completar o elenco; Yuri nunca dá lance -> suas vagas vêm da "sobra".
  let lastLotId = 0;
  const deadline = Date.now() + 20000;
  for (;;) {
    const snap = snaps.get(A.socketId);
    if (snap?.phase === 'results') break;
    if (Date.now() > deadline) assert.fail('leilão/partida não terminou a tempo');
    if (snap?.phase === 'auction' && snap.lot && snap.lot.id !== lastLotId) {
      lastLotId = snap.lot.id;
      if (snap.lot.index % 2 === 1) R.placeBid(A.token, snap.lot.id, 1);
    }
    await sleep(30);
  }

  const final = snaps.get(A.socketId);
  const ana = final.members.find((m) => m.name === 'Xana');
  const yuri = final.members.find((m) => m.name === 'Yuri');

  assert.equal(ana.squad.length, 2, 'elenco da Ana deveria ter 2 personagens');
  assert.equal(yuri.squad.length, 2, 'elenco do Yuri deveria ter 2 personagens (via sobra)');

  const allIds = [...ana.squad, ...yuri.squad];
  assert.equal(new Set(allIds).size, allIds.length, 'não pode haver personagem repetido entre as equipes');

  // Yuri nunca deu lance: tudo que ele tem veio de "sobra", de graça
  assert.equal(yuri.budget, 30, 'Yuri não deveria ter gasto nada (só recebeu sobras)');

  // Ana gastou créditos vencendo lotes
  assert.ok(ana.budget < 30, 'Ana deveria ter gasto créditos vencendo lotes');
});