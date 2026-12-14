import { Skeleton } from '@/components/ui/skeleton';

export function PortalLoading() {
  return (
    <div role="status" aria-label="Cargando sección" className="space-y-5">
      <div className="flex items-center gap-3" aria-hidden="true">
        <Skeleton className="h-9 w-9 shrink-0 motion-reduce:animate-none" />
        <Skeleton className="h-6 w-40 max-w-full motion-reduce:animate-none sm:w-56" />
      </div>
      <div className="flex gap-3" aria-hidden="true">
        <Skeleton className="h-9 w-32 max-w-[45%] motion-reduce:animate-none" />
        <Skeleton className="h-9 w-32 max-w-[45%] motion-reduce:animate-none" />
      </div>
      <div className="space-y-3 border-y py-4" aria-hidden="true">
        {[1, 2, 3].map(row => <Skeleton key={row} className="h-9 w-full motion-reduce:animate-none" />)}
      </div>
    </div>
  );
}
