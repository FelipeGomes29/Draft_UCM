/* API REST do Draft (Express). Convive com o Socket.IO no mesmo servidor HTTP.
 * Rotas (todas GET, somente leitura):
 *   /health
 *   /api/ranking?period=week|month|all&limit=20
 *   /api/historico?limit=20&cursor=<id>          (só salas abertas/públicas)
 *   /api/historico/:id                           (detalhe de uma partida, por UUID)
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { prisma, dbEnabled } = require('./db.cjs');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clampInt = (v, def, min, max) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

// Cache simples em memória para o ranking (evita bater no banco a cada visita)
const cache = new Map();
async function cached(key, ttlMs, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.val;
  const val = await fn();
  cache.set(key, { val, exp: Date.now() + ttlMs });
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  return val;
}

function createApi(app, { clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173' } = {}) {
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: clientOrigin, methods: ['GET'] }));
  app.use(express.json({ limit: '10kb' }));

  // /health fica fora do limite para o monitor da hospedagem
  app.get('/health', async (_req, res) => {
    let db = 'off';
    if (dbEnabled) {
      try { await prisma.$queryRaw`SELECT 1`; db = 'up'; } catch { db = 'down'; }
    }
    res.status(db === 'down' ? 503 : 200).json({ ok: db !== 'down', uptime: Math.round(process.uptime()), db });
  });

  const api = express.Router();
  api.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }));
  api.use((_req, res, next) => {
    if (!dbEnabled) return res.status(503).json({ error: 'banco indisponível' });
    next();
  });

  // ---- Ranking: soma por apelido nas partidas finalizadas (sem bots) ----
  api.get('/ranking', async (req, res, next) => {
    try {
      const period = ['week', 'month', 'all'].includes(req.query.period) ? req.query.period : 'all';
      const limit = clampInt(req.query.limit, 20, 1, 50);
      const data = await cached(`rank:${period}:${limit}`, 30_000, async () => {
        const days = period === 'week' ? 7 : period === 'month' ? 30 : null;
        const room = { status: 'FINISHED', ...(days ? { finishedAt: { gte: new Date(Date.now() - days * 864e5) } } : {}) };
        const where = { isBot: false, room };
        const rows = await prisma.roomMember.groupBy({
          by: ['nickname'],
          where,
          _sum: { points: true, wins: true, draws: true, losses: true, goalsFor: true, goalsAgainst: true },
          _count: { _all: true },
          orderBy: [{ _sum: { points: 'desc' } }, { _sum: { wins: 'desc' } }],
          take: limit,
        });
        const titles = await prisma.roomMember.groupBy({
          by: ['nickname'],
          where: { ...where, position: 1, nickname: { in: rows.map((r) => r.nickname) } },
          _count: { _all: true },
        });
        const titleOf = new Map(titles.map((t) => [t.nickname, t._count._all]));
        return rows.map((r, i) => ({
          rank: i + 1,
          nickname: r.nickname,
          games: r._count._all,
          titles: titleOf.get(r.nickname) ?? 0,
          points: r._sum.points ?? 0,
          wins: r._sum.wins ?? 0,
          draws: r._sum.draws ?? 0,
          losses: r._sum.losses ?? 0,
          goalDiff: (r._sum.goalsFor ?? 0) - (r._sum.goalsAgainst ?? 0),
        }));
      });
      res.json({ period, ranking: data });
    } catch (e) { next(e); }
  });

  // ---- Histórico: últimas partidas de salas abertas ----
  api.get('/historico', async (req, res, next) => {
    try {
      const limit = clampInt(req.query.limit, 20, 1, 50);
      const cursor = typeof req.query.cursor === 'string' && UUID.test(req.query.cursor) ? req.query.cursor : null;
      const rooms = await prisma.room.findMany({
        where: { status: 'FINISHED', isPublic: true },
        orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true, code: true, finishedAt: true, budget: true, slots: true,
          members: { orderBy: { position: 'asc' }, select: { nickname: true, position: true, points: true } },
        },
      });
      const hasMore = rooms.length > limit;
      const page = hasMore ? rooms.slice(0, limit) : rooms;
      res.json({
        items: page.map((r) => ({
          id: r.id, code: r.code, finishedAt: r.finishedAt, budget: r.budget, slots: r.slots,
          players: r.members.length, champion: r.members[0]?.nickname ?? null, members: r.members,
        })),
        nextCursor: hasMore ? page[page.length - 1].id : null,
      });
    } catch (e) { next(e); }
  });

  // ---- Detalhe de uma partida (qualquer sala finalizada, acessada pelo UUID) ----
  api.get('/historico/:id', async (req, res, next) => {
    try {
      if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'id inválido' });
      const room = await prisma.room.findFirst({
        where: { id: req.params.id, status: 'FINISHED' },
        select: {
          id: true, code: true, finishedAt: true, budget: true, slots: true,
          members: {
            orderBy: { position: 'asc' },
            select: {
              id: true, nickname: true, isBot: true, position: true, points: true, wins: true, draws: true,
              losses: true, goalsFor: true, goalsAgainst: true, budgetLeft: true,
              squad: { select: { pricePaid: true, player: { select: { id: true, name: true, role: true, tier: true, ovr: true } } } },
            },
          },
          matches: { orderBy: { round: 'asc' }, select: { round: true, homeMemberId: true, awayMemberId: true, homeGoals: true, awayGoals: true } },
        },
      });
      if (!room) return res.status(404).json({ error: 'não encontrada' });
      res.json({
        ...room,
        members: room.members.map((m) => ({ ...m, spent: m.squad.reduce((s, x) => s + x.pricePaid, 0) })),
      });
    } catch (e) { next(e); }
  });

  app.use('/api', api);
  app.use((_req, res) => res.status(404).json({ error: 'rota não encontrada' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[api]', err.message);
    res.status(500).json({ error: 'erro interno' });
  });
  return app;
}

module.exports = { createApi };