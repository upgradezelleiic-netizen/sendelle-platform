import { STAGES, type OrderView } from '@/lib/orders';

export default function Tracker({ o }: { o: OrderView }) {
  if (o.status === 'pending_payment') return <p className="note">Waiting for payment. This order has not been placed yet.</p>;
  return (
    <ol className="tl">
      {STAGES.map((s, i) => {
        const ev = o.events.filter((e) => e.stage === i).at(-1);
        return <li key={s} className={i <= o.stage ? (i === o.stage ? 'done cur' : 'done') : ''}>{s}{ev && <span className="note"> · {new Date(ev.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}{ev.note && i > 1 ? ` · ${ev.note}` : ''}</span>}</li>;
      })}
    </ol>
  );
}
