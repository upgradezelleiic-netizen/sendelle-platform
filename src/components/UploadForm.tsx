'use client';
import { useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/app/store-actions';

/** Shrinks a photo in the browser (longest side `max` px, JPEG) so uploads stay small and fast on mobile data. */
export async function shrink(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    if (!blob || (blob.size >= file.size && /^image\/(jpeg|png|webp)$/.test(file.type))) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; }
}

/**
 * A form that sends to a server action, shrinking any <input type=file data-resize="1600"> photos first.
 * Shows the action's error or success message, and follows `redirect` when the action returns one.
 */
export default function UploadForm({ action, children, className, resetOnSuccess, submitLabel, busyLabel, submitClass = 'btn' }: {
  action: (f: FormData) => Promise<ActionResult>; children: ReactNode; className?: string; resetOnSuccess?: boolean;
  submitLabel: string; busyLabel?: string; submitClass?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [prepping, setPrepping] = useState(false);
  const [pending, start] = useTransition();
  const busy = prepping || pending;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setMsg(null); setPrepping(true);
    const fd = new FormData(form);
    try {
      for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('input[type=file][data-resize]'))) {
        fd.delete(input.name);
        for (const file of Array.from(input.files ?? [])) fd.append(input.name, await shrink(file, Number(input.dataset.resize) || 1600));
      }
    } finally { setPrepping(false); }
    start(async () => {
      try {
        const r = await action(fd);
        if (r?.redirect) { router.push(r.redirect); return; }
        if (r?.error) { setMsg({ bad: true, text: r.error }); return; }
        if (resetOnSuccess) form.reset();
        setMsg(r?.ok ? { bad: false, text: r.ok } : null);
        router.refresh();
      } catch {
        setMsg({ bad: true, text: 'Upload failed. Check your connection and try again.' });
      }
    });
  }

  return (
    <form ref={ref} className={className} onSubmit={onSubmit}>
      <fieldset disabled={busy} className="bare">{children}</fieldset>
      {msg && <p className={msg.bad ? 'aerr' : 'aok'} role={msg.bad ? 'alert' : 'status'}>{msg.text}</p>}
      <button className={submitClass} disabled={busy}>{busy ? (busyLabel ?? 'Please wait...') : submitLabel}</button>
    </form>
  );
}
