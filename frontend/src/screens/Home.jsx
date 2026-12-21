import { useEffect, useState } from 'react';
import { useGame } from '../lib/store';
import PrivacyPolicy from '../components/PrivacyPolicy';

const MODES = [
  { id: 'classico', title: 'Leilão clássico', status: 'Disponível', text: 'Cada técnico entra com o mesmo orçamento e disputa personagens ao vivo. Fechou o elenco, a disputa decide quem leva a taça.' },
  { id: 'bots', title: 'Treino contra bots', status: 'Em breve', text: 'Sem amigos online? Monte o time contra técnicos controlados pelo computador.' },
  { id: 'diario', title: 'Desafio do dia', status: 'Em breve', text: 'O mesmo leilão para todo mundo, com ranking global.' },
];

export default function Home() {
  const { create, join, error, connected, openRooms, info, listRooms } = useGame();
  const [nick, setNick] = useState(localStorage.getItem('nick') || '');
  const [code, setCode] = useState(new URLSearchParams(location.search).get('sala') || '');
  const [isPublic, setIsPublic] = useState(false);
  const [mode, setMode] = useState('classico');
  const [showPrivacy, setShowPrivacy] = useState(false);
  const nickOk = nick.trim().length >= 2;
  const ok = nickOk && connected;
  const enter = (c) => { localStorage.setItem('nick', nick.trim()); join(c, nick.trim()); };

  useEffect(() => {
    if (!connected) return undefined;
    listRooms();
    const t = setInterval(listRooms, 4000);
    return () => clearInterval(t);
  }, [connected, listRooms]);

  const budget = info?.budget ?? 100;
  const seconds = info?.lotSeconds ?? 10;
  const range = `${info?.minMembers ?? 2} a ${info?.maxMembers ?? 8}`;
  const facts = info && [
    [`R$ ${info.budget}`, 'para cada técnico, e o que sobra não vale nada'],
    [info.slots, 'personagens em cada equipe'],
    [`${info.lotSeconds} s`, 'no relógio de cada leilão'],
    [range, 'técnicos por sala'],
  ];
  const faq = [
    ['O que é o Draft?', `É um jogo de leilão online e grátis. Cada técnico entra com R$ ${budget} e os personagens vão a leilão um por um, ao vivo: quem dá o maior lance leva. Quando o elenco fecha, as equipes se enfrentam em batalhas simuladas e decidem quem montou o melhor time.`],
    ['Quantas pessoas podem jogar?', `De ${range} técnicos por sala. Quem cria a sala escolhe se ela fica aberta na lista ou só por link.`],
    ['Preciso baixar algo ou criar conta?', 'Não. Funciona no navegador do celular ou do computador. Escolha um apelido e entre.'],
    ['Quais personagens estão no leilão?', 'Nesta versão de teste, 200 personagens do UCM. Cada um aparece uma única vez por sala, e vagas que sobrarem são preenchidas com os que ninguém quis.'],
    ['E se eu ficar sem créditos?', 'Você continua na sala, só não dá mais lances. O servidor sempre guarda R$ 1 por vaga que falta, então ninguém fica travado.'],
    ['Como a disputa é decidida?', 'Cada confronto tem 5 duelos, um personagem de cada equipe por vez. Cada duelo é decidido pelos atributos (ataque, defesa, inteligência e velocidade) e por um pouco de sorte: o mais forte tem mais chance, mas não ganha sempre. Quem vencer mais duelos leva o confronto (3 pontos), e as equipes se enfrentam todas contra todas.'],
  ];

  return (
    <div className="home">
      <section className="intro">
        <div className="stack">
          <h1 className="hero">Leilão de personagens do UCM, monte a melhor equipe</h1>
          <p>O Draft é um jogo de leilão online, grátis e sem cadastro. Cada técnico começa com R$ {budget} e os personagens vão a leilão um por um, ao vivo, com {seconds} segundos no relógio. Quem dá o maior lance leva.</p>
          <p className="muted">Fechou o elenco, começa a disputa: batalhas simuladas pelos atributos dos personagens e uma taça para quem gastou melhor. Funciona no celular e no computador. Crie a sala, mande o link no grupo e comece.</p>
        </div>
        <div className="panel stack">
          <h3>Entrar no jogo</h3>
          <label>Seu apelido<input value={nick} maxLength={16} onChange={(e) => setNick(e.target.value)} /></label>
          <button className="bid" disabled={!ok} onClick={() => { localStorage.setItem('nick', nick.trim()); create(nick.trim(), isPublic); }}>Criar sala</button>
          <label className="check"><input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />Deixar a sala aberta na lista</label>
          <div className="divider">ou entre com um código</div>
          <div className="row">
            <input aria-label="Código da sala" placeholder="Código da sala" value={code} maxLength={5} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button disabled={!ok || code.length < 4} onClick={() => enter(code)}>Entrar na sala</button>
          </div>
          {!connected && <p className="muted">Conectando ao servidor…</p>}
          {error && <p role="alert" className="err">{error}</p>}
        </div>
      </section>

      {facts && (
        <ul className="facts">
          {facts.map(([value, label]) => (
            <li key={label}><span className="num big">{value}</span><span className="muted">{label}</span></li>
          ))}
        </ul>
      )}

      <section className="section" id="modos">
        <h2>Modos de jogo</h2>
        <div className="modes">
          {MODES.map((m) => {
            const available = m.status === 'Disponível';
            return (
              <button key={m.id} type="button" className="mode" disabled={!available} aria-pressed={available && mode === m.id} onClick={() => setMode(m.id)}>
                <span className="badge">{available && mode === m.id ? 'Selecionado' : m.status}</span>
                <h3>{m.title}</h3>
                <p>{m.text}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section" id="salas">
        <div className="row between">
          <h2>Salas abertas</h2>
          <button onClick={listRooms} disabled={!connected}>Atualizar lista</button>
        </div>
        {openRooms.length === 0 ? (
          <p className="panel muted">Nenhuma sala aberta agora. Crie a sua e marque “Deixar a sala aberta na lista” para aparecer aqui.</p>
        ) : (
          <ul className="list">
            {openRooms.map((r) => (
              <li key={r.code} className="panel row between room-row">
                <div><strong>Sala de {r.host}</strong><div className="muted">Código {r.code} · {r.members} de {r.max} técnicos</div></div>
                <button disabled={!ok} onClick={() => enter(r.code)}>Entrar</button>
              </li>
            ))}
          </ul>
        )}
        {!nickOk && openRooms.length > 0 && <p className="muted">Digite seu apelido no topo da página para entrar em uma sala.</p>}
      </section>

      <section className="section" id="como-funciona">
        <h2>Como funciona</h2>
        <ol className="steps">
          <li className="panel"><h3>Crie ou entre numa sala</h3><p>Escolha um apelido, crie a sala e mande o link para os amigos, ou entre numa sala aberta.</p></li>
          <li className="panel"><h3>Dispute os personagens</h3><p>Um personagem por vez, com {seconds} segundos no relógio. O maior lance leva e ninguém compra o mesmo personagem duas vezes.</p></li>
          <li className="panel"><h3>Acompanhe a disputa</h3><p>Com o elenco fechado, as equipes se enfrentam em batalhas de 5 duelos, ao vivo. Quem somar mais pontos leva a taça.</p></li>
        </ol>
      </section>

      <section className="section" id="faq">
        <h2>Perguntas frequentes</h2>
        <div className="faq">
          {faq.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      <footer className="foot">
        Projeto independente em fase de teste. Os personagens do UCM são usados só no protótipo e pertencem aos seus donos, sem vínculo com a Marvel ou a Disney.
        {' · '}
        <button type="button" className="ghost" onClick={() => setShowPrivacy(true)}>Política de privacidade</button>
      </footer>
      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}