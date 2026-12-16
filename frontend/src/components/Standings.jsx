export default function Standings({ rows = [] }) {
  return (
    <div className="panel">
      <h3>Classificação</h3>
      <table>
        <thead><tr><th>Técnico</th><th>Pts</th><th title="Confrontos vencidos">V</th><th title="Duelos vencidos">DV</th><th title="Duelos perdidos">DP</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>{r.name}</td><td>{r.points}</td><td>{r.wins}</td><td>{r.gf}</td><td>{r.ga}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}