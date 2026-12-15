# Draft — front-end

React + Vite + Zustand + Socket.IO client. O servidor é autoritativo: o front só envia ações e renderiza o `room:state`.

## Rodar
```
npm install
cp .env.example .env   # aponte VITE_SERVER_URL para o back Node
npm run dev
```

## Contrato Socket.IO
O cliente conecta com `auth: { token }` (UUID salvo em localStorage). Ao reconectar com o mesmo token, o servidor deve reenviar `room:state`.

| Cliente → servidor (com ack `{ error? }`) | Payload |
|---|---|
| `room:create` | `{ nickname, pack: 'ucm' }` |
| `room:join` | `{ code, nickname }` |
| `auction:start` | — (só o anfitrião) |
| `bid:place` | `{ lotId, amount }` |
| `room:leave` | — |

| Servidor → cliente | Payload |
|---|---|
| `room:state` | snapshot completo (abaixo) |
| `room:closed` | — |

```
room: {
  now, you, code, hostId, phase: 'lobby'|'auction'|'match'|'results',
  config: { budget, slots, maxMembers },
  members: [{ id, name, online, budget, squad: [playerId] }],
  lot: { id, index, total, playerId, currentBid, leaderId, endsAt },   // endsAt em ms do servidor
  log: ['Ana deu R$ 12 em Thanos'],
  match: { round, rounds, minute, home:{name,goals}, away:{name,goals}, events:[{minute,text}] },
  standings: [{ id, name, points, wins, gf, ga }]
}
```
O servidor deve validar lance, saldo, vagas (guardar R$ 1 por vaga restante) e timer.

## Imagens
`src/data/players.json` aceita `image_url` por personagem; sem ele, a carta mostra o monograma.
Use apenas imagens que você tem direito de usar.
