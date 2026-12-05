import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

function pageItems(page, pages) {
  if (pages <= 5) return Array.from({ length: pages }, (_, index) => index + 1);
  const items = new Set([1, pages, page - 1, page, page + 1]);
  const sorted = [...items].filter((value) => value >= 1 && value <= pages).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) result.push(`gap-${value}`);
    result.push(value);
  });
  return result;
}

export default function AdminPagination({ meta, onPageChange, loading = false, className, noun = 'records' }) {
  if (!meta) return null;
  const { page = 1, pages = 1, total = 0, limit = 20 } = meta;
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  const items = pageItems(page, pages);

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <p className="text-[11px] font-semibold text-ink/40">
        Showing <span className="text-ink/70">{start}</span>–<span className="text-ink/70">{end}</span> of{' '}
        <span className="text-ink/70">{total}</span> {noun}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1 || loading}
          className="icon-btn h-8 w-8 disabled:opacity-30"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        {items.map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              disabled={loading}
              aria-current={item === page ? 'page' : undefined}
              className={cn(
                'grid h-8 min-w-8 place-items-center rounded-full px-2 text-[11px] font-bold transition',
                item === page ? 'bg-ink text-white' : 'text-ink/45 hover:bg-ink/[0.06] hover:text-ink'
              )}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="px-1 text-[11px] font-bold text-ink/25">
              …
            </span>
          )
        )}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages || loading}
          className="icon-btn h-8 w-8 disabled:opacity-30"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
