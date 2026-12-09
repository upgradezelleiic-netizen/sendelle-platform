'use client';
import { useEffect, useState } from 'react';

const THEMES: [string, string, string][] = [
  ['wine', 'Wine', '#5e1527'], ['blue', 'Blue', '#1d4ed8'], ['emerald', 'Emerald', '#0f6b4a'], ['violet', 'Violet', '#5b34b8'], ['night', 'Night', '#1c1917'],
];

export default function ThemeSwitcher() {
  const [t, setT] = useState('wine');
  useEffect(() => { setT(document.documentElement.dataset.theme || 'wine'); }, []);
  const pick = (id: string) => {
    setT(id);
    if (id === 'wine') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id;
    try { id === 'wine' ? localStorage.removeItem('sn_theme') : localStorage.setItem('sn_theme', id); } catch {}
  };
  return (
    <div className="themes" role="group" aria-label="Site colour">
      <b>COLOUR</b>
      {THEMES.map(([id, label, c]) => <button key={id} type="button" className="sw" style={{ background: c }} aria-label={label} aria-pressed={t === id} title={label} onClick={() => pick(id)} />)}
    </div>
  );
}
