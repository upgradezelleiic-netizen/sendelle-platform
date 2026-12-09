import { naira } from '@/lib/format';

export function AreaChart({ data, labels }: { data: number[]; labels: string[] }) {
  const W = 640, H = 170, P = 8, max = Math.max(...data, 1);
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(data.length - 1, 1), y = (v: number) => H - 22 - (v / max) * (H - 40);
  const line = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${H - 22} L${x(0)},${H - 22} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue per day for the last 30 days" style={{ width: '100%', height: 'auto' }}>
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand)" stopOpacity=".35" /><stop offset="1" stopColor="var(--brand)" stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map((t) => <line key={t} x1={P} x2={W - P} y1={y(max * t)} y2={y(max * t)} stroke="var(--line)" strokeDasharray="3 4" />)}
      <path d={area} fill="url(#ag)" /><path d={line} fill="none" stroke="var(--brand)" strokeWidth="2.4" strokeLinejoin="round" />
      {data.map((v, i) => v > 0 && <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="var(--brand)"><title>{labels[i]}: {naira(v)}</title></circle>)}
      <text x={P} y={H - 5} fontSize="11" fill="var(--muted)">{labels[0]}</text><text x={W - P} y={H - 5} fontSize="11" fill="var(--muted)" textAnchor="end">{labels[labels.length - 1]}</text>
      <text x={W - P} y={12} fontSize="11" fill="var(--muted)" textAnchor="end">Peak {naira(max)}</text>
    </svg>
  );
}

export function Spark({ data }: { data: number[] }) {
  const W = 90, H = 28, max = Math.max(...data, 1);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${((i * W) / Math.max(data.length - 1, 1)).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`).join(' ');
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true"><path d={d} fill="none" stroke="var(--brand)" strokeWidth="1.8" /></svg>;
}

export function HBars({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return <div className="hbars">{rows.map((r) => <div key={r.label} className="hb"><span>{r.label}</span><div className="trk"><i style={{ width: `${Math.max((r.value / max) * 100, 3)}%` }} /></div><b>{r.text}</b></div>)}</div>;
}

export function Delta({ cur, prev, days = 30 }: { cur: number; prev: number; days?: number }) {
  if (!prev) return <span className="dl flat">{cur ? 'New' : 'No data yet'}</span>;
  const p = ((cur - prev) / prev) * 100;
  return <span className={'dl ' + (p >= 0 ? 'up' : 'down')}>{p >= 0 ? '▲' : '▼'} {Math.abs(p).toFixed(0)}% vs previous {days} days</span>;
}
