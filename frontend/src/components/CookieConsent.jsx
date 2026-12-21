import { useState } from 'react';
import PrivacyPolicy from './PrivacyPolicy';

const KEY = 'draft-cookie-consent'; // 'accepted' | 'rejected'

// Enquanto não há anúncios/analytics, aceitar ou recusar não muda o
// funcionamento do jogo (o token técnico é essencial e não depende disso).
// Quando esses scripts existirem, eles devem checar
// localStorage.getItem('draft-cookie-consent') === 'accepted' antes de carregar.
export function hasCookieConsent() {
  return localStorage.getItem(KEY) === 'accepted';
}

export default function CookieConsent() {
  const [choice, setChoice] = useState(() => localStorage.getItem(KEY));
  const [showPolicy, setShowPolicy] = useState(false);

  if (choice) return null;

  const decide = (value) => {
    localStorage.setItem(KEY, value);
    setChoice(value);
  };

  return (
    <>
      <div className="panel cookie-banner" role="dialog" aria-live="polite">
        <p>
          Usamos o armazenamento local do seu navegador só para manter você
          na sua sala (token técnico) e lembrar preferências de tela.
          Ainda não usamos cookies de anúncio ou de métricas.{' '}
          <button type="button" className="ghost" onClick={() => setShowPolicy(true)}>
            Saiba mais
          </button>
        </p>
        <div className="row">
          <button type="button" className="ghost" onClick={() => decide('rejected')}>Recusar</button>
          <button type="button" onClick={() => decide('accepted')}>Aceitar</button>
        </div>
      </div>
      {showPolicy && <PrivacyPolicy onClose={() => setShowPolicy(false)} />}
    </>
  );
}