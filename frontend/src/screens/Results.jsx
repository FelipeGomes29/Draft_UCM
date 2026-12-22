import { useState } from 'react';
import { useGame } from '../lib/store';
import { PLAYERS } from '../data/players';
import Standings from '../components/Standings';
import Card from '../components/Card';
import { shareResultImage } from '../lib/shareCard';

export default function Results() {
  const { room, leave, showStats } = useGame();
  const [status, setStatus] = useState('');
  const champ = room.standings[0];
  const text = `${champ.name} foi campeão da sala ${room.code} no Draft com ${champ.points} pontos.`;
  const share = async () => {
    setStatus('busy');
    try {
      const r = await shareResultImage(room, showStats);
      setStatus(r === 'downloaded' ? 'downloaded' : '');
    } catch {
      if (navigator.share) await navigator.share({ text, url: location.origin }).catch(() => {});
      else { await navigator.clipboard.writeText(`${text} ${location.origin}`); setStatus('copied'); return; }
      setStatus('');
    }
  };
  const byId = new Map(room.members.map((m) => [m.id, m]));
  return (
    <section className="stack">
      <h2 className="hero">{champ.name} é o campeão</h2>
      <Standings rows={room.standings} />
      <h3>Equipes e gastos</h3>
      {room.standings.map((s, i) => {
        const m = byId.get(s.id);
        if (!m) return null;
        return (
          <div className="panel stack" key={m.id}>
            <div className="row between">
              <h3>{i + 1}º {m.name}{m.id === room.you && ' (você)'}{m.bot && ' · bot'}</h3>
              <span className="muted">Gastou R$ {room.config.budget - m.budget} · sobrou R$ {m.budget}</span>
            </div>
            <div className="cards">
              {m.squad.map((id) => (
                <div className="bought" key={id}>
                  <Card p={PLAYERS[id]} small />
                  <div className="num paid">{m.paid?.[id] != null ? `R$ ${m.paid[id]}` : 'Sobra'}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="row">
        <button className="bid" onClick={share} disabled={status === 'busy'}>{{ busy: 'Gerando imagem…', downloaded: 'Imagem baixada', copied: 'Texto copiado' }[status] ?? 'Compartilhar resultado'}</button>
        <button onClick={leave}>Jogar de novo</button>
      </div>
    </section>
  );
}