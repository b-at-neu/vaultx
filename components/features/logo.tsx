import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'bg-primary inline-flex size-10 shrink-0 items-center justify-center rounded-lg',
        className,
      )}
    >
      <svg
        viewBox="0 0 324 250"
        role="img"
        aria-label="VaultX"
        className="fill-primary-foreground w-3/5"
      >
        <path d="M0 0h56l122 250h-56zM244 0h56l-122 250h-56zM122 0h56l122 250h-56z" />
      </svg>
    </span>
  );
}
