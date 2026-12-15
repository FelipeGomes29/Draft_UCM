import { useEffect } from 'react';
import { useGame } from './lib/store';
import Home from './screens/Home';
import Lobby from './screens/Lobby';
import Auction from './screens/Auction';
import Match from './screens/Match';
import Results from './screens/Results';

const SCREENS = { lobby: Lobby, auction: Auction, match: Match, results: Results };

export default function App() {
  const { room, connected, init } = useGame();
  useEffect(() => init(), [init]);
  const Screen = room ? SCREENS[room.phase] || Lobby : Home;
  return (
    <>
      <header className="bar">
        <strong className="num logo">Draft</strong>
        <span className="muted" role="status"><i className={`dot ${connected ? 'on' : ''}`} />{connected ? 'Conectado' : 'Reconectando…'}</span>
      </header>
      <main className="wrap"><Screen /></main>
    </>
  );
}
