'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const COLORS = ['#ffc928', '#8426dc', '#ff5c8a', '#25d366', '#5b8cff', '#ffffff'];

/** A short celebration burst for a freshly placed order. Skipped for reduced motion. */
export default function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const c = ref.current;
    if (!c || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
    const parts = Array.from({ length: 140 }, (_, i) => {
      const fromLeft = i % 2 === 0, ang = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9, sp = 9 + Math.random() * 9;
      return { x: fromLeft ? -10 : W + 10, y: H * 0.65, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, c: COLORS[i % COLORS.length], round: Math.random() < 0.3 };
    });
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const age = (t - start) / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = Math.max(0, Math.min(1, 3.4 - age));
      for (const p of parts) {
        p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 2);
        ctx.restore();
      }
      if (age < 3.5) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    };
    const go = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, 250);
    return () => { window.clearTimeout(go); cancelAnimationFrame(raf); };
  }, [mounted]);
  // rendered on <body> so page animations never shift it
  if (!mounted) return null;
  return createPortal(<canvas ref={ref} className="confetti" aria-hidden="true" />, document.body);
}
