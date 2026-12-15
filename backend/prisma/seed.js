/* Seed dos personagens. Rode com: npx prisma db seed
 * Idempotente: pode rodar várias vezes (upsert por id). */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const PACK_NAME = 'UCM';
const FILE = path.join(__dirname, '..', 'src', 'data', 'players.json');

// Aceita variações de nome de campo (PT/EN). Ajuste aqui se o seu JSON usar outros nomes.
const pick = (o, keys) => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k];
  return undefined;
};
const clean = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

const ROLES = new Set(['FRENTE', 'TANQUE', 'MENTE', 'SUPORTE']);
const TIERS = new Set(['LENDARIO', 'EPICO', 'RARO', 'COMUM']);
const tierFromOvr = (ovr) => (ovr >= 90 ? 'LENDARIO' : ovr >= 80 ? 'EPICO' : ovr >= 68 ? 'RARO' : 'COMUM');

function normalize(raw, i) {
  const num = (keys) => Number(pick(raw, keys));
  const idRaw = Number(pick(raw, ['id', 'ID', 'codigo']));
  const p = {
    id: Number.isInteger(idRaw) ? idRaw : i + 1,
    name: pick(raw, ['name', 'nome']),
    category: pick(raw, ['category', 'categoria']) ?? 'Aliado',
    role: clean(pick(raw, ['role', 'funcao', 'função'])),
    atq: num(['atq', 'ATQ']),
    def: num(['def', 'DEF', 'defesa']),
    intel: num(['int', 'INT', 'intel']),
    vel: num(['vel', 'VEL']),
    ovr: num(['ovr', 'OVR']),
    imageUrl: pick(raw, ['image_url', 'imageUrl']) ?? null,
  };
  p.tier = clean(pick(raw, ['tier', 'raridade'])) || tierFromOvr(p.ovr);
  return p;
}

function validate(p) {
  const errs = [];
  if (!p.name) errs.push('sem nome');
  if (!ROLES.has(p.role)) errs.push(`função inválida (${p.role})`);
  if (!TIERS.has(p.tier)) errs.push(`raridade inválida (${p.tier})`);
  for (const k of ['atq', 'def', 'intel', 'vel', 'ovr']) {
    if (!Number.isInteger(p[k]) || p[k] < 0 || p[k] > 99) errs.push(`${k} inválido (${p[k]})`);
  }
  return errs;
}

async function main() {
  const rows = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const list = Array.isArray(rows) ? rows : rows.players;
  const players = list.map(normalize);

  const problems = [];
  const ids = new Set();
  players.forEach((p) => {
    const e = validate(p);
    if (ids.has(p.id)) e.push('id duplicado');
    ids.add(p.id);
    if (e.length) problems.push(`#${p.id} ${p.name ?? '?'}: ${e.join(', ')}`);
  });
  if (problems.length) {
    console.error('Seed abortado. Problemas nos dados:\n' + problems.join('\n'));
    process.exit(1);
  }
  if (players.length !== 200) console.warn(`Aviso: esperado 200 personagens, encontrei ${players.length}.`);

  const pack = await prisma.pack.upsert({
    where: { name: PACK_NAME },
    update: { active: true },
    create: { name: PACK_NAME, active: true },
  });

  await prisma.$transaction(
    players.map((p) => {
      const { id, ...rest } = p;
      return prisma.player.upsert({
        where: { id },
        update: { ...rest, packId: pack.id },
        create: { id, ...rest, packId: pack.id },
      });
    }),
    { timeout: 60_000 }
  );

  const total = await prisma.player.count({ where: { packId: pack.id } });
  const byTier = await prisma.player.groupBy({ by: ['tier'], where: { packId: pack.id }, _count: true });
  console.log(`OK: ${total} personagens no pacote "${PACK_NAME}" (id ${pack.id}).`);
  console.log(byTier.map((t) => `${t.tier}: ${t._count}`).join(' | '));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect()); 