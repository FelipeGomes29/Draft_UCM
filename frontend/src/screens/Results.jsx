import { useState } from 'react';
import { useGame } from '../lib/store';
import Standings from '../components/Standings';

export default function Results() {
  const { room, leave } = useGame();
  const [shared, setShared] = useState(false);
  const champ = room.standings[0];
  const text = `${champ.name} foi campeão da sala ${room.code} no Draft com ${champ.points} pontos.`;
  const share = async () => {
    if (navigator.share) await navigator.share({ text, url: location.origin }).catch(() => {});
    else { await navigator.clipboard.writeText(`${text} ${location.origin}`); setShared(true); }
  };
  return (
    <section className="stack">
      <h2 className="hero">{champ.name} é o campeão</h2>
      <Standings rows={room.standings} />
      <div className="row">
        <button className="bid" onClick={share}>{shared ? 'Texto copiado' : 'Compartilhar resultado'}</button>
        <button onClick={leave}>Jogar de novo</button>
      </div>
    </section>
  );
}
