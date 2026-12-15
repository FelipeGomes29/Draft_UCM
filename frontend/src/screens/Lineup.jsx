import { useState } from 'react';
import { useGame } from '../lib/store';
import { PLAYERS } from '../data/players';
import Card from '../components/Card';

export default function Lineup() {
  const { room, saveLineup, error } = useGame();
  const me = room.members.find((m) => m.id === room.you);
  const n = room.config.starters;
  const [sel, setSel] = useState(me.lineup || []);
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < n ? [...s, id] : s));
  const avg = sel.length ? Math.round(sel.reduce((a, id) => a + PLAYERS[id].ovr, 0) / sel.length) : 0;
  return (
    <section className="stack">
      <h2>Escale seus {n} titulares</h2>
      <p className="muted">{sel.length} de {n} escolhidos · nota média {avg}. A força do time decide as partidas.</p>
      <div className="cards">
        {me.squad.map((id) => (
          <Card key={id} p={PLAYERS[id]} selected={sel.includes(id)} onClick={me.ready ? undefined : () => toggle(id)} />
        ))}
      </div>
      <div className="row">
        <button className="bid" disabled={sel.length !== n || me.ready} onClick={() => saveLineup(sel)}>
          {me.ready ? 'Escalação enviada' : 'Confirmar escalação'}
        </button>
        <span className="muted">{room.members.filter((m) => m.ready).length} de {room.members.length} prontos</span>
      </div>
      {error && <p role="alert" className="err">{error}</p>}
    </section>
  );
}
