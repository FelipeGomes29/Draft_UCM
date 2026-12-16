import { useEffect, useState } from 'react';
import { useGame } from '../lib/store';
import { PLAYERS } from '../data/players';
import Card from '../components/Card';

function useCountdown(endsAt) {
  const offset = useGame((s) => s.offset);
  const [t, setT] = useState(0);
  useEffect(() => {
    const tick = () => setT(Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000)));
    tick();
    const i = setInterval(tick, 200);
    return () => clearInterval(i);
  }, [endsAt, offset]);
  return t;
}

export default function Auction() {
  const { room, bid, error } = useGame();
  const { lot, config, log = [] } = room;
  const me = room.members.find((m) => m.id === room.you);
  const p = PLAYERS[lot.playerId];
  const secs = useCountdown(lot.endsAt);
  const leader = room.members.find((m) => m.id === lot.leaderId);
  const next = lot.currentBid ? lot.currentBid + 1 : 1;
  const free = config.slots - me.squad.length;
  const maxBid = me.budget - Math.max(0, free - 1); // guarda R$ 1 por vaga restante
  const [passedLot, setPassedLot] = useState(0); // lote em que o técnico decidiu não disputar
  const passed = passedLot === lot.id;
  const blocked = free <= 0 || lot.leaderId === room.you || passed;
  const raise = (extra) => bid(lot.id, next + extra);
  return (
    <section className="stack">
      <div className="muted">Lote {lot.index} de {lot.total}</div>
      <div className="lot">
        <Card p={p} />
        <div className="stack">
          <div className={`num timer ${secs <= 3 ? 'hot' : ''}`} aria-live="off">{secs}s</div>
          <div className="panel">
            <div className="muted">Maior lance</div>
            <div className="num big">{lot.currentBid ? `R$ ${lot.currentBid}` : 'Sem lances'}</div>
            <div className="muted">{leader ? `de ${leader.name}` : 'lance mínimo R$ 1'}</div>
          </div>
          <div className="row">
            <button className="bid" disabled={blocked || next > maxBid} onClick={() => raise(0)}>Dar lance R$ {next}</button>
            {[2, 5].map((x) => (
              <button key={x} disabled={blocked || next + x > maxBid} onClick={() => raise(x)}>+{x}</button>
            ))}
            <button disabled={blocked || maxBid < next} onClick={() => bid(lot.id, maxBid)}>Máximo R$ {Math.max(0, maxBid)}</button>
            <button disabled={free <= 0 || lot.leaderId === room.you} onClick={() => setPassedLot(passed ? 0 : lot.id)}>
              {passed ? 'Voltar ao lote' : 'Passar este lote'}
            </button>
          </div>
          {passed && <p className="muted">Você passou neste lote. Os botões de lance voltam no próximo.</p>}
          {lot.leaderId === room.you && <p className="muted">Você está na frente.</p>}
          {free <= 0 && <p className="muted">Seu elenco está completo.</p>}
          {error && <p role="alert" className="err">{error}</p>}
          <ul className="list log" aria-live="polite">{log.slice(-6).reverse().map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
        <div className="panel">
          <h3>Técnicos</h3>
          <ul className="list">
            {room.members.map((m) => (
              <li key={m.id} className="row between"><span>{m.name}{m.id === room.you && ' (você)'}{m.bot && ' · bot'}</span><span className="muted">R$ {m.budget} · {m.squad.length}/{config.slots}</span></li>
            ))}
          </ul>
        </div>
      </div>
      <h3>Seu elenco ({me.squad.length} de {config.slots})</h3>
      <div className="cards">{me.squad.map((id) => <Card key={id} p={PLAYERS[id]} small />)}</div>
    </section>
  );
}