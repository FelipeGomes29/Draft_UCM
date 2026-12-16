import { useGame } from '../lib/store';
import Standings from '../components/Standings';

export default function Match() {
  const { room } = useGame();
  const m = room.match;
  return (
    <section className="stack">
      <p className="muted">Confronto {m.round} de {m.rounds} · placar em duelos vencidos</p>
      <div className="panel score">
        <h3>{m.home.name}</h3>
        <div className="num big">{m.home.goals} x {m.away.goals}</div>
        <h3>{m.away.name}</h3>
      </div>
      <div className="panel">
        <h3>Batalha em andamento</h3>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((m.minute / 90) * 100)}><b style={{ width: `${(m.minute / 90) * 100}%` }} /></div>
        <ol className="list feed" aria-live="polite">
          {[...m.events].reverse().map((e, i) => <li key={i}>{e.text}</li>)}
        </ol>
      </div>
      <Standings rows={room.standings} />
    </section>
  );
}