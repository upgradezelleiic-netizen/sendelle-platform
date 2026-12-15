export default function AuthSide({ mode }: { mode: 'login' | 'signup' }) {
  const s = mode === 'signup';
  return (
    <aside className="auth-side">
      <span className="spark s1" aria-hidden="true">✦</span><span className="spark s2" aria-hidden="true">✦</span><span className="spark s3" aria-hidden="true">♥</span>
      <div className="auth-copy">
        <div className="eyebrow">Give more. Spread happiness.</div>
        <h2>{s ? <>Join <em className="shimmer">Deedee Gifts</em></> : <>Good to see you <em className="shimmer">again</em></>}</h2>
        <ul>
          <li><b>Track every gift</b><span>From order placed to delivered, step by step.</span></li>
          <li><b>All your orders in one place</b><span>See every gift you have sent and its status.</span></li>
          <li><b>Never miss a date</b><span>Save birthdays and anniversaries with a countdown.</span></li>
          <li><b>Pay in naira</b><span>Simple bank transfer, confirmed by our team.</span></li>
        </ul>
      </div>
      <img src="/model-2.png" alt="" width={380} height={355} />
    </aside>
  );
}
