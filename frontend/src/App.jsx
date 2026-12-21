import { useEffect } from 'react';
import { useGame } from './lib/store';
import Home from './screens/Home';
import Lobby from './screens/Lobby';
import Auction from './screens/Auction';
import Match from './screens/Match';
import Results from './screens/Results';
import CookieConsent from './components/CookieConsent';

const SCREENS = { lobby: Lobby, auction: Auction, match: Match, results: Results };

export default function App() {
  const { room, connected, init, showStats, toggleStats, leave, theme, toggleTheme } = useGame();
  useEffect(() => init(), [init]);
  const Screen = room ? SCREENS[room.phase] || Lobby : Home;
  const canQuit = room && (room.phase === 'auction' || room.phase === 'match');
  const quit = () => {
    if (window.confirm('Sair da partida? Um bot assume o seu lugar, com o seu saldo e o seu elenco.')) leave();
  };
  return (
    <>
      <header className="bar">
        <strong className="num logo">Draft</strong>
        <div className="row tools">
          <button type="button" className="ghost" aria-pressed={!showStats} onClick={toggleStats}>
            {showStats ? 'Ocultar forças' : 'Mostrar forças'}
          </button>
          <button type="button" className="ghost" onClick={toggleTheme}>{theme === 'dark' ? 'Modo claro' : 'Modo escuro'}</button>
          {canQuit && <button type="button" className="ghost" onClick={quit}>Sair da partida</button>}
          <span className="muted" role="status"><i className={`dot ${connected ? 'on' : ''}`} />{connected ? 'Conectado' : 'Reconectando…'}</span>
        </div>
      </header>
      <main className="wrap"><Screen /></main>
      <CookieConsent />
    </>
  );
}