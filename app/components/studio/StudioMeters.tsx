// Today's Studio limits (a meter list: name, bar, figure) and the last 7 days (four small one-colour
// column charts, one per limit: different limits never share a scale). Each column has a hover title, and the
// numbers are also in a table. Works on the server (no browser code).
import { LIMIT_KEYS, LIMIT_NAMES, STUDIO_TEXT, type HistoryDay, type LimitKey, type UsageItem } from "../../../lib/studio/model";

const dayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const dayLong = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

function Columns({ name, days, values }: { name: string; days: HistoryDay[]; values: number[] }) {
  const W = 220; const H = 96; const top = 16; const base = H - 18; const slot = W / Math.max(1, days.length); const bar = Math.min(20, slot - 8);
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  return (
    <figure className="studio-spark">
      <figcaption>{name}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name}, last 7 days: ${values.join(", ")}`}>
        <line x1="0" x2={W} y1={base} y2={base} className="studio-spark-axis" />
        {values.map((value, i) => {
          const h = value ? Math.max(3, ((base - top) * value) / max) : 0;
          const x = i * slot + (slot - bar) / 2; const y = base - h;
          const r = Math.min(4, h / 2, bar / 2);
          // 4px rounded data end, square at the baseline.
          const d = h ? `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + bar - r} Q${x + bar},${y} ${x + bar},${y + r} V${base} Z` : "";
          const today = i === values.length - 1;
          return (
            <g key={days[i].day} className="studio-spark-col">
              <title>{`${dayLong(days[i].day)}: ${value}`}</title>
              <rect x={i * slot} y="0" width={slot} height={H} fill="transparent" />
              {d ? <path d={d} className={today ? "studio-spark-bar today" : "studio-spark-bar"} /> : null}
              {(today || i === peak) && value ? <text x={x + bar / 2} y={y - 4} textAnchor="middle" className="studio-spark-value">{value}</text> : null}
              <text x={x + bar / 2} y={H - 4} textAnchor="middle" className="studio-spark-day">{today ? "Today" : dayName(days[i].day).slice(0, 2)}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export default function StudioMeters({ items, history, resetsAt, enabled, exempt = false }: { items: UsageItem[]; history: HistoryDay[]; resetsAt: string | null; enabled: boolean; exempt?: boolean }) {
  const shown = items.filter((i) => enabled || i.key === "image_searches" || i.key === "ai_generations");
  const keys: LimitKey[] = LIMIT_KEYS.filter((k) => shown.some((i) => i.key === k));
  return (
    <section className="dashboard-card studio-meters" aria-labelledby="studio-usage">
      <h2 id="studio-usage">Today&apos;s limits</h2>
      <ul className="studio-meter-list">
        {shown.map((i) => {
          const full = !exempt && i.limit > 0 && i.used >= i.limit;
          const warn = !exempt && i.limit > 0 && !full && i.used * 5 >= i.limit * 4;
          return (
            <li key={i.key}>
              <span className="studio-meter-name">{LIMIT_NAMES[i.key] || i.key}</span>
              <span className="studio-meter-track" aria-hidden="true"><span style={{ width: `${i.limit > 0 ? Math.min(100, (i.used / i.limit) * 100) : 0}%` }} className={full ? "full" : warn ? "warn" : undefined} /></span>
              <strong className="studio-meter-figure">{i.used} of {i.limit}{full ? " · used up" : warn ? " · nearly used" : ""}</strong>
            </li>
          );
        })}
      </ul>
      <p className="muted">{STUDIO_TEXT.resets(resetsAt)}</p>
      {history.length ? (
        <>
          <h3>Last 7 days</h3>
          <div className="studio-spark-grid">
            {keys.map((k) => <Columns key={k} name={LIMIT_NAMES[k]} days={history} values={history.map((d) => Number(d[k]) || 0)} />)}
          </div>
          <details className="studio-table">
            <summary>Show as a table</summary>
            <div className="table-scroll">
              <table>
                <thead><tr><th scope="col">Day</th>{keys.map((k) => <th key={k} scope="col">{LIMIT_NAMES[k]}</th>)}</tr></thead>
                <tbody>{history.map((d) => <tr key={d.day}><th scope="row">{dayLong(d.day)}</th>{keys.map((k) => <td key={k}>{Number(d[k]) || 0}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </details>
        </>
      ) : null}
    </section>
  );
}
