import { useState } from 'react';

const TIER = { Lendário: 'leg', Épico: 'epi', Raro: 'rar', Comum: 'com' };
const STATS = [['ATQ', 'atq'], ['DEF', 'defesa'], ['INT', 'inteligência'], ['VEL', 'vel']];

export default function Card({ p, small, selected, onClick }) {
  const [broken, setBroken] = useState(false);
  const initials = p.nome.split(/[\s-]+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick ? !!selected : undefined}
      className={`card t-${TIER[p.tier]} ${small ? 'sm' : ''} ${selected ? 'sel' : ''}`}>
      <div className="top"><span className="ovr">{p.ovr}</span><span className="tier">{p.tier}</span></div>
      <div className="art">
        {p.image_url && !broken ? <img src={p.image_url} alt="" loading="lazy" onError={() => setBroken(true)} /> : initials}
      </div>
      <h3>{p.nome}</h3>
      <small>{p.categoria} · {p.funcao}</small>
      {STATS.map(([label, key]) => (
        <div className="stat" key={key}><span>{label}</span><i><b style={{ width: `${p[key]}%` }} /></i></div>
      ))}
    </Tag>
  );
}
