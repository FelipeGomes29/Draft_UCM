import { useState } from 'react';
import { useGame } from '../lib/store';

export default function Lobby() {
  const { room, start, leave, error } = useGame();
  const [copied, setCopied] = useState(false);
  const host = room.hostId === room.you;
  const copy = async () => {
    await navigator.clipboard.writeText(`${location.origin}/?sala=${room.code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <section className="stack">
      <div className="panel row between">
        <div><div className="muted">Código da sala</div><h2 className="code">{room.code}</h2></div>
        <button onClick={copy}>{copied ? 'Link copiado' : 'Copiar link'}</button>
      </div>
      <div className="panel">
        <h3>Técnicos ({room.members.length} de {room.config.maxMembers})</h3>
        <ul className="list">
          {room.members.map((m) => (
            <li key={m.id}>{m.name}{m.id === room.hostId && <span className="muted"> · anfitrião</span>}{!m.online && <span className="muted"> · offline</span>}</li>
          ))}
        </ul>
      </div>
      <p className="muted">Cada técnico começa com R$ {room.config.budget} e preenche {room.config.slots} vagas. {room.public ? 'Sala aberta: aparece na lista da página inicial.' : 'Sala privada: só entra quem tem o código ou o link.'}</p>
      <div className="row">
        {host
          ? <button className="bid" disabled={room.members.length < 2} onClick={start}>Começar leilão</button>
          : <p className="muted">Aguardando o anfitrião começar.</p>}
        <button onClick={leave}>Sair da sala</button>
      </div>
      {error && <p role="alert" className="err">{error}</p>}
    </section>
  );
}
