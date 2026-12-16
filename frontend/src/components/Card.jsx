import { useState } from 'react';
import { useGame } from '../lib/store';

const TIER = { Lendário: 'leg', Épico: 'epi', Raro: 'rar', Comum: 'com' };
// Arte: image_url do personagem ou o arquivo public/img/<id>.webp. Sem arte, aparece o monograma.
const imageOf = (p) => p.image_url || `${import.meta.env.BASE_URL}img/${p.id}.webp`;
const STATS = [['ATQ', 'atq'], ['DEF', 'defesa'], ['INT', 'int'], ['VEL', 'vel']];

export default function Card({ p, small, selected, onClick }) {
  const [broken, setBroken] = useState(false);
  const showStats = useGame((s) => s.showStats); // botão "Ocultar forças" no cabeçalho
  const initials = p.nome.split(/[\s-]+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick ? !!selected : undefined}
      className={`card t-${TIER[p.tier]} ${small ? 'sm' : ''} ${selected ? 'sel' : ''}`}>
      <div className="top">{showStats ? <span className="ovr">{p.ovr}</span> : <span />}<span className="tier">{p.tier}</span></div>
      <div className="art">
        {!broken ? <img src={imageOf(p)} alt="" loading="lazy" onError={() => setBroken(true)} /> : initials}
      </div>
      <h3>{p.nome}</h3>
      <small>{p.categoria} · {p.funcao}</small>
      {showStats && STATS.map(([label, key]) => (
        <div className="stat" key={key}><span>{label}</span><i><b style={{ width: `${p[key]}%` }} /></i></div>
      ))}
    </Tag>
  );
}