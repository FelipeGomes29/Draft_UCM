# Draft — back-end

Node + Socket.IO. O servidor é autoritativo e cumpre o contrato descrito no README do front-end (`room:state` completo a cada mudança).

## Rodar
```
npm install
cp .env.example .env
npm run dev        # http://localhost:3001  (GET /health)
npm run smoke      # joga uma partida completa com 2 clientes
```
`CLIENT_ORIGIN` precisa ser a URL do front (várias separadas por vírgula).

## Regras aplicadas no servidor
- Lance: lote aberto, inteiro, maior que o atual (ou R$ 1 no primeiro lance), sem passar do saldo menos R$ 1 por vaga restante, líder não dá lance em cima de si mesmo.
- Anti-sniping: lance nos últimos `SNIPE_MS` estende o lote até `agora + SNIPE_MS`.
- Fim do leilão: vagas vazias são preenchidas com sobras (as cartas mais fracas, em rodízio).
- Sem escalação: as `SLOTS` (5) cartas de cada técnico jogam, e a disputa começa assim que o leilão acaba.
- Partidas: todos contra todos, gols por Poisson a partir de ataque x defesa das 5 cartas. Pontos 3/1/0, desempate por saldo e gols.
- Reconexão: o `token` do cliente devolve a sala; sala sem ninguém online por `ROOM_TTL_MS` é apagada.
- Proteções: limite de 20 eventos por segundo por conexão, apelido sanitizado, payload máximo de 10 KB.

## Limites do MVP
- Estado só em memória: reiniciar o servidor apaga as salas, e só funciona com 1 instância.
- Sem contas, histórico, pagamentos ou anúncios.
- Próximos passos: Postgres para histórico e ranking, adapter Redis para várias instâncias, loja e Pix.
