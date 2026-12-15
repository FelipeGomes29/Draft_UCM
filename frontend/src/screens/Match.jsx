import { useGame } from '../lib/store';
import Standings from '../components/Standings';

export default function Match() {
  const { room } = useGame();
  const m = room.match;
  return (
    <section className="stack">
      <p className="muted">Rodada {m.round} de {m.rounds}</p>
      <div className="panel score">
        <h3>{m.home.name}</h3>
        <div className="num big">{m.home.goals} x {m.away.goals}</div>
        <h3>{m.away.name}</h3>
      </div>
      <div className="panel">
        <h3>{m.minute}' de jogo</h3>
        <ol className="list feed" aria-live="polite">
          {[...m.events].reverse().map((e, i) => <li key={i}><span className="num">{e.minute}'</span> {e.text}</li>)}
        </ol>
      </div>
      <Standings rows={room.standings} />
    </section>
  );
}
