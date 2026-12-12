'use client';
import { useRouter } from 'next/navigation';
import { COUNTRIES, POPULAR, flag } from '@/lib/countries';

export default function DestinationChips({ country, city }: { country: string; city: string }) {
  const router = useRouter();
  const set = (c: string, ct: string) => { document.cookie = `dest=${encodeURIComponent(`${c}|${ct}`)};path=/;max-age=31536000;samesite=lax`; router.refresh(); };
  return (
    <div className="dest-hero">
      <small>Where are you sending a gift?</small>
      <div className="dchips" role="group" aria-label="Destination country">
        {POPULAR.map((k) => [k, COUNTRIES[k]] as const).map(([k, c]) => <button key={k} type="button" className="dchip" aria-pressed={k === country} onClick={() => set(k, k === country ? city : c.cities[0])}><span aria-hidden="true">{flag(k)}</span>{c.name}</button>)}
      </div>
      <select className="sel more" aria-label="All countries" value={POPULAR.includes(country) ? '' : country} onChange={(e) => e.target.value && set(e.target.value, COUNTRIES[e.target.value].cities[0])}>
        <option value="">🌍 More countries ({Object.keys(COUNTRIES).length - POPULAR.length}+)</option>
        {Object.entries(COUNTRIES).filter(([k]) => !POPULAR.includes(k)).map(([k, c]) => <option key={k} value={k}>{flag(k)} {c.name}</option>)}
      </select>
      <div className="dchips cities" role="group" aria-label="Destination city" style={{ marginTop: 8 }}>
        {COUNTRIES[country].cities.map((c) => <button key={c} type="button" className="dchip" aria-pressed={c === city} onClick={() => set(country, c)}>{c}</button>)}
      </div>
    </div>
  );
}
