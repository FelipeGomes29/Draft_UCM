const { randomUUID } = require('crypto');
const { prisma, dbEnabled } = require('./db.cjs');

/**
 * Converte a sala (objeto real de rooms.js, não o snapshot) no formato gravável.
 * Usa: room.members[].paid, room.history, room.standings (já ordenada), room.createdAt.
 */
function buildResult(room, config) {
  const standings = room.standings ?? [];
  const rankOf = new Map(standings.map((s, i) => [s.id, i + 1]));
  const statOf = new Map(standings.map((s) => [s.id, s]));

  // standings não guarda empates/derrotas: calcula pelo histórico
  const dl = new Map(room.members.map((m) => [m.id, { draws: 0, losses: 0 }]));
  for (const x of room.history ?? []) {
    const h = dl.get(x.home), a = dl.get(x.away);
    if (!h || !a) continue;
    if (x.homeGoals === x.awayGoals) { h.draws++; a.draws++; }
    else if (x.homeGoals > x.awayGoals) a.losses++;
    else h.losses++;
  }

  const members = room.members.map((m) => {
    const s = statOf.get(m.id) ?? {};
    return {
      key: m.id,
      nickname: m.name,
      budgetLeft: m.budget,
      points: s.points ?? 0,
      wins: s.wins ?? 0,
      draws: dl.get(m.id).draws,
      losses: dl.get(m.id).losses,
      goalsFor: s.gf ?? 0,
      goalsAgainst: s.ga ?? 0,
      position: rankOf.get(m.id) ?? room.members.length,
      squad: (m.squad ?? []).map((pid) => ({ playerId: Number(pid), pricePaid: m.paid?.[pid] ?? 0 })),
    };
  });

  return {
    code: room.code,
    createdAt: new Date(room.createdAt ?? Date.now()),
    hostName: room.members.find((m) => m.id === room.hostId)?.name ?? '?',
    isPublic: Boolean(room.public),
    budget: config.budget,
    slots: config.slots,
    members,
    matches: room.history ?? [],
  };
}

/** Grava o resultado final. Nunca lança: falha de banco não pode derrubar a partida. */
async function saveRoomResult(room, config) {
  if (!dbEnabled) return null;
  try {
    const r = buildResult(room, config);
    const roomId = randomUUID();
    const memberIds = new Map(r.members.map((m) => [m.key, randomUUID()]));

    await prisma.$transaction(async (tx) => {
      await tx.room.create({
        data: {
          id: roomId, code: r.code, createdAt: r.createdAt, hostName: r.hostName, isPublic: r.isPublic,
          status: 'FINISHED', budget: r.budget, slots: r.slots, finishedAt: new Date(),
        },
      });
      await tx.roomMember.createMany({
        data: r.members.map((m) => ({
          id: memberIds.get(m.key), roomId, nickname: m.nickname, budgetLeft: m.budgetLeft,
          points: m.points, wins: m.wins, draws: m.draws, losses: m.losses,
          goalsFor: m.goalsFor, goalsAgainst: m.goalsAgainst, position: m.position,
        })),
      });
      await tx.roomSquad.createMany({
        data: r.members.flatMap((m) =>
          m.squad.map((s) => ({ roomId, memberId: memberIds.get(m.key), playerId: s.playerId, pricePaid: s.pricePaid }))
        ),
      });
      const valid = r.matches.filter((x) => memberIds.has(x.home) && memberIds.has(x.away));
      if (valid.length) {
        const withIds = valid.map((x) => ({ ...x, id: randomUUID() }));
        await tx.match.createMany({
          data: withIds.map((x) => ({
            id: x.id, roomId, round: x.round, homeMemberId: memberIds.get(x.home),
            awayMemberId: memberIds.get(x.away), homeGoals: x.homeGoals, awayGoals: x.awayGoals,
          })),
        });
        // Eventos (opcional): só grava se a partida trouxer x.events [{ minute, side, isGoal, text }]
        const events = withIds.flatMap((x) =>
          (x.events ?? []).map((e) => ({
            matchId: x.id, minute: e.minute, side: String(e.side).toLowerCase().startsWith('a') ? 'AWAY' : 'HOME',
            isGoal: Boolean(e.isGoal), text: String(e.text ?? '').slice(0, 300),
          }))
        );
        if (events.length) await tx.matchEvent.createMany({ data: events });
      }
    });
    return roomId;
  } catch (err) {
    console.error('[persist] falha ao gravar resultado:', err.message);
    return null;
  }
}

module.exports = { saveRoomResult, buildResult };