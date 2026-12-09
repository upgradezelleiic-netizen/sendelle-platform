'use client';
import { useRouter } from 'next/navigation';
import { COUNTRIES } from '@/lib/countries';

const FLAG: Record<string, string> = { NG: '🇳🇬', GB: '🇬🇧', US: '🇺🇸', CA: '🇨🇦', AE: '🇦🇪' };

export default function DestinationChips({ country, city }: { country: string; city: string }) {
  const router = useRouter();
  const set = (c: string, ct: string) => { document.cookie = `dest=${encodeURIComponent(`${c}|${ct}`)};path=/;max-age=31536000;samesite=lax`; router.refresh(); };
  return (
    <div className="dest-hero">
      <small>Where are you sending a gift?</small>
      <div className="dchips" role="group" aria-label="Destination country">
        {Object.entries(COUNTRIES).map(([k, c]) => <button key={k} type="button" className="dchip" aria-pressed={k === country} onClick={() => set(k, k === country ? city : c.cities[0])}><span aria-hidden="true">{FLAG[k]}</span>{c.name}</button>)}
      </div>
      <div className="dchips cities" role="group" aria-label="Destination city" style={{ marginTop: 8 }}>
        {COUNTRIES[country].cities.map((c) => <button key={c} type="button" className="dchip" aria-pressed={c === city} onClick={() => set(country, c)}>{c}</button>)}
      </div>
    </div>
  );
}
