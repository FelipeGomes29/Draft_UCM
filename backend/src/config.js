const n = (key, fallback) => Number(process.env[key] ?? fallback);

export const config = {
  port: n('PORT', 3001),
  origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  budget: n('BUDGET', 100),
  slots: n('SLOTS', 5),          // personagens por equipe (todos jogam)
  minMembers: 2,
  deckFactor: n('DECK_FACTOR', 2), // lotes = técnicos × vagas × este fator (mais opções para passar)
  maxMembers: n('MAX_MEMBERS', 8),
  lotMs: n('LOT_MS', 10000),     // duração de cada lote
  snipeMs: n('SNIPE_MS', 3000),  // lance nos últimos segundos estende até este tempo
  gapMs: n('GAP_MS', 1200),      // pausa entre lotes
  tickMs: n('MATCH_TICK_MS', 300),
  pauseMs: n('MATCH_PAUSE_MS', 2000),
  roomTtlMs: n('ROOM_TTL_MS', 600000),
};