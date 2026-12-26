import { cn } from '@/lib/utils';

/** A circle with a Person's initials. */
export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [[...words[0]][0], [...words[words.length - 1]][0]] : [...words[0]].slice(0, 2);

  return (
    <span
      aria-hidden={true}
      className={cn(
        'bg-primary/20 text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        className,
      )}
    >
      {letters.join('').toUpperCase()}
    </span>
  );
}
