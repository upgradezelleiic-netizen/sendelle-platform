'use client';
import { useEffect } from 'react';

/** Things that rise into view as you scroll. Admin pages are left still so work stays fast. */
const REVEAL = '.pcard,.step,.why>div,details.faq,.shero-l>*,.shero-r,.osec,.placed,.tdetail,.ordernum,.tsteps li,.ginfo>*,.gallery,.olist,.shop-h,.sec>h2,.gright,.tform,.wa-btn,.tstatus,.authform>*,.auth-copy li,.shopempty,.tstrip>div,.cats .cat,.occ a,.rvcard,.happyinvite,.hband';

/**
 * Site-wide motion: scroll reveals with a staggered cascade, the frosted header once you scroll,
 * and a light that follows the pointer on cards and buttons. Everything is skipped when the
 * visitor's device asks for reduced motion, and content is never hidden if this script does not run.
 */
export default function Effects() {
  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => window.removeEventListener('scroll', onScroll);

    root.classList.add('fx');
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        const delay = Math.min(n++, 7) * 70;
        el.style.setProperty('--d', `${delay}ms`);
        el.classList.add('in');
        io.unobserve(el);
        // hand the element back to its normal hover effects once it has arrived
        window.setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--d'); }, 750 + delay);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

    let queued = false;
    const scan = () => {
      queued = false;
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.dataset.rv || el.closest('.adm')) return;
        el.dataset.rv = '1';
        el.classList.add('rv');
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(scan); } });
    mo.observe(document.body, { childList: true, subtree: true });

    const move = (e: PointerEvent) => {
      const t = (e.target as Element | null)?.closest?.('.pcard,.btn,.pbtn,.gcall') as HTMLElement | null;
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${e.clientX - r.left}px`);
      t.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll); window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move);
      io.disconnect(); mo.disconnect(); root.classList.remove('fx');
    };
  }, []);
  return null;
}
