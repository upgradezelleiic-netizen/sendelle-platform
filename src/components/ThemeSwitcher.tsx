'use client';
import { useEffect, useRef, useState } from 'react';

const THEMES: [string, string, string][] = [
  ['purple', 'Purple', '#6a14c4'], ['blue', 'Blue', '#1d4ed8'], ['emerald', 'Emerald', '#0f6b4a'], ['wine', 'Wine', '#5e1527'], ['night', 'Night', '#1c1917'],
];

/** A small round palette button in the header; tap it to pick the site colour. */
export default function ThemeSwitcher() {
  const [t, setT] = useState('purple');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setT(document.documentElement.dataset.theme || 'purple'); }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const pick = (id: string) => {
    setT(id); setOpen(false);
    if (id === 'purple') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id;
    try { id === 'purple' ? localStorage.removeItem('sn_theme') : localStorage.setItem('sn_theme', id); } catch {}
  };
  const cur = THEMES.find(([id]) => id === t) ?? THEMES[0];
  return (
    <div className="pal" ref={ref}>
      <button type="button" className="palbtn" aria-label={`Site colour: ${cur[1]}. Change colour`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="paldot" style={{ background: cur[2] }} />
      </button>
      {open && (
        <div className="palpop" role="group" aria-label="Site colour">
          <b>Site colour</b>
          <div>{THEMES.map(([id, label, c]) => (
            <button key={id} type="button" className="sw" style={{ background: c }} aria-label={label} aria-pressed={t === id} title={label} onClick={() => pick(id)} />
          ))}</div>
        </div>
      )}
    </div>
  );
}
