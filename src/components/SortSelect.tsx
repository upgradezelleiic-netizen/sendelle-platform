'use client';
import { useRouter } from 'next/navigation';

/** Changes ?sort= and keeps the other filters. */
export default function SortSelect({ base, params, value }: { base: string; params: Record<string, string>; value: string }) {
  const router = useRouter();
  return (
    <label className="sortsel">
      <span className="sr">Sort gifts</span>
      <select value={value} onChange={(e) => {
        const p = new URLSearchParams({ ...params, sort: e.target.value });
        if (e.target.value === 'featured') p.delete('sort');
        const qs = p.toString(); router.push(`${base}${qs ? `?${qs}` : ''}#gifts`, { scroll: false });
      }}>
        <option value="featured">Featured</option>
        <option value="low">Price: low to high</option>
        <option value="high">Price: high to low</option>
        <option value="new">Newest</option>
      </select>
    </label>
  );
}
