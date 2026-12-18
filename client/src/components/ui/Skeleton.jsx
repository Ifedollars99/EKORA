import { cn } from '../../utils/cn';

export function Skeleton({ className }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function ProfileCardSkeleton({ className }) {
  return (
    <div className={cn('overflow-hidden rounded-3xl border border-ink/[0.05] bg-white p-2', className)}>
      <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
      <div className="space-y-2 px-2 py-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <div className="flex justify-between gap-2 px-2 pb-1">
        <Skeleton className="h-10 flex-1 rounded-full" />
        <Skeleton className="h-10 flex-1 rounded-full" />
      </div>
    </div>
  );
}

export function ProfileGridSkeleton({ count = 6 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <ProfileCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function DeckSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <div className="relative h-[clamp(420px,64vh,560px)]">
        <div className="absolute inset-0 translate-y-7 scale-90 rounded-[30px] border border-ink/[0.05] bg-white/70" />
        <div className="absolute inset-0 translate-y-3.5 scale-95 rounded-[30px] border border-ink/[0.05] bg-white" />
        <div className="absolute inset-0 overflow-hidden rounded-[30px] border border-ink/[0.06] bg-white shadow-card">
          <Skeleton className="h-full w-full rounded-none" />
          <div className="absolute inset-x-0 bottom-0 space-y-3 p-5">
            <Skeleton className="h-7 w-24 rounded-full bg-white/40" />
            <Skeleton className="h-9 w-2/3 bg-white/40" />
            <Skeleton className="h-3 w-1/2 bg-white/40" />
          </div>
        </div>
      </div>
      <div className="mt-10 flex items-center justify-center gap-5 sm:mt-12 sm:gap-6">
        <Skeleton className="h-14 w-14 rounded-full sm:h-16 sm:w-16" />
        <Skeleton className="h-14 w-14 rounded-full sm:h-16 sm:w-16" />
        <Skeleton className="h-16 w-16 rounded-full sm:h-[70px] sm:w-[70px]" />
      </div>
      <div className="mx-auto mt-4 h-3 w-52">
        <Skeleton className="h-full w-full rounded-full" />
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl border border-ink/[0.05] bg-white p-3">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-ink/[0.05] bg-white p-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-8 w-16" />
        </div>
      ))}
    </div>
  );
}
