export default function AuthSide({ mode }: { mode: 'login' | 'signup' }) {
  const s = mode === 'signup';
  return (
    <aside className="auth-side">
      <div>
        <div className="eyebrow">Give more. Spread happiness.</div>
        <h2>{s ? 'Join Deedee Gifts' : 'Good to see you again'}</h2>
        <ul>
          <li><b>Track every gift</b><span>From order placed to delivered, step by step.</span></li>
          <li><b>Never miss a date</b><span>Save birthdays and anniversaries with a countdown.</span></li>
          <li><b>Send faster</b><span>Keep your recipients' addresses ready for next time.</span></li>
          <li><b>Pay in naira</b><span>Clear prices with delivery included.</span></li>
        </ul>
      </div>
      <img src="/model-2.png" alt="" width={380} height={355} loading="lazy" />
    </aside>
  );
}
