import { randomInt } from 'node:crypto';

const rnd = () => randomInt(1e9) / 1e9;
const avg = (xs, f) => xs.reduce((a, x) => a + f(x), 0) / xs.length;
const poisson = (l) => {
  const limit = Math.exp(-l);
  let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > limit);
  return k - 1;
};
const pick = (xs, w) => {
  let r = rnd() * xs.reduce((a, x) => a + w(x), 0);
  for (const x of xs) { r -= w(x); if (r <= 0) return x; }
  return xs[0];
};
const power = (xs) => ({
  att: avg(xs, (p) => p.atq * 0.6 + p.vel * 0.2 + p.int * 0.2),
  def: avg(xs, (p) => p.defesa * 0.6 + p.int * 0.2 + p.vel * 0.2),
});
const lambda = (att, def) => Math.min(4, Math.max(0.3, 1.35 * Math.pow(att / def, 3)));

// Gols seguem Poisson: ataque de um time contra a defesa do outro.
export function simulate(home, away, homeName, awayName) {
  const H = power(home), A = power(away);
  const events = [];
  const goals = { h: 0, a: 0 };
  const run = (side, team, name, oppName, att, def) => {
    const l = lambda(att, def);
    goals[side] = poisson(l);
    const misses = poisson(l * 1.2);
    for (let i = 0; i < goals[side]; i++) {
      events.push({ minute: 1 + randomInt(90), side, goal: true, text: `Gol! ${pick(team, (p) => p.atq).nome} marca para ${name}.` });
    }
    for (let i = 0; i < misses; i++) {
      events.push({ minute: 1 + randomInt(90), side, goal: false, text: `${pick(team, (p) => p.atq).nome} arrisca e a defesa de ${oppName} bloqueia.` });
    }
  };
  run('h', home, homeName, awayName, H.att, A.def);
  run('a', away, awayName, homeName, A.att, H.def);
  events.sort((x, y) => x.minute - y.minute);
  return { goals: [goals.h, goals.a], events };
}
