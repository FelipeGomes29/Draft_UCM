import { randomInt } from 'node:crypto';

// Batalha por duelos: cada personagem de um técnico enfrenta um do rival (1 contra 1).
// O placar é o número de duelos vencidos. Como são 5 duelos, não existe empate.
const rnd = () => randomInt(1e9) / 1e9;
const between = (a, b) => a + (b - a) * rnd();
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const pickOne = (xs) => xs[randomInt(xs.length)];
const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

const MAX_ROUNDS = 10;

// Um golpe: velocidade e inteligência decidem se acerta; ataque contra defesa decide o dano.
function strike(att, def) {
  const hitChance = clamp(0.62 + (att.vel - def.vel) / 300 + (att.int - def.int) / 600, 0.3, 0.92);
  if (rnd() > hitChance) return { kind: 'dodge', dmg: 0 };
  const crit = rnd() < clamp(att.int / 450, 0.05, 0.22);
  const raw = att.atq * att.form * between(0.45, 1.55) * (crit ? 1.7 : 1);
  const dmg = raw * (60 / (60 + def.defesa * 0.7));
  return { kind: crit ? 'crit' : 'hit', dmg };
}

/** Duelo 1 contra 1. Devolve quem venceu ('a' ou 'b') e os lances na ordem. */
export function duel(pa, pb) {
  // "forma do dia": um pouco de sorte, para o mais forte ganhar mais vezes, mas não sempre
  const A = { ...pa, form: between(0.6, 1.4), hp: 100 };
  const B = { ...pb, form: between(0.6, 1.4), hp: 100 };
  const log = [];
  for (let round = 0; round < MAX_ROUNDS && A.hp > 0 && B.hp > 0; round++) {
    const aFirst = A.vel + between(0, 40) >= B.vel + between(0, 40);
    const order = aFirst ? [['a', A, B], ['b', B, A]] : [['b', B, A], ['a', A, B]];
    for (const [side, att, def] of order) {
      if (att.hp <= 0 || def.hp <= 0) continue;
      const r = strike(att, def);
      def.hp -= r.dmg;
      log.push({ side, kind: r.kind, att: att.nome, def: def.nome });
    }
  }
  const winner = A.hp === B.hp ? (rnd() < 0.5 ? 'a' : 'b') : A.hp > B.hp ? 'a' : 'b';
  return { winner, log };
}

const SAY = {
  dodge: [(a, d) => `${d} se esquiva do ataque de ${a}.`, (a, d) => `${d} lê o golpe de ${a} e escapa.`],
  hit: [(a, d) => `${a} acerta ${d} em cheio.`, (a, d) => `${a} abre a guarda de ${d}.`],
  crit: [(a, d) => `${a} acha uma brecha e causa um golpe crítico em ${d}!`, (a, d) => `Golpe devastador de ${a} contra ${d}!`],
};

/**
 * Simula o confronto entre duas equipes.
 * Mantém o formato antigo: goals = [duelos do mandante, duelos do visitante] e events com
 * { minute, side: 'h'|'a', goal, text }. O evento com goal:true marca o duelo vencido.
 */
export function simulate(home, away, homeName, awayName) {
  const n = Math.min(home.length, away.length);
  const hs = shuffle(home).slice(0, n);
  const as = shuffle(away).slice(0, n);
  const events = [];
  const goals = { h: 0, a: 0 };
  for (let i = 0; i < n; i++) {
    const A = hs[i], B = as[i];
    const from = Math.floor((i * 90) / n) + 1;
    const to = Math.floor(((i + 1) * 90) / n);
    const { winner, log } = duel(A, B);
    const side = winner === 'a' ? 'h' : 'a';
    goals[side]++;
    const W = winner === 'a' ? A : B, L = winner === 'a' ? B : A;
    const wTeam = winner === 'a' ? homeName : awayName;
    const upset = L.ovr - W.ovr >= 8;

    // abertura + até 3 lances de destaque (críticos e esquivas) + final
    const spice = log.filter((l) => l.kind !== 'hit');
    const picks = (spice.length ? spice : log).slice(0, 3);
    const texts = [
      { side: 'h', goal: false, text: `Duelo ${i + 1}: ${A.nome} (${homeName}) x ${B.nome} (${awayName})` },
      ...picks.map((l) => ({ side: l.side === 'a' ? 'h' : 'a', goal: false, text: pickOne(SAY[l.kind])(l.att, l.def) })),
      { side, goal: true, text: `${upset ? 'Zebra! ' : ''}${W.nome} derrota ${L.nome} e marca ponto para ${wTeam}.` },
    ];
    texts.forEach((t, k) => {
      const minute = k === texts.length - 1 ? to : Math.min(to, from + Math.floor((k * (to - from)) / texts.length));
      events.push({ minute, ...t });
    });
  }
  return { goals: [goals.h, goals.a], events };
}