import { cn } from '@/lib/utils';

/** A circle with a Person's initials, or a square with the first letter of a vendor or transaction. */
export function InitialsAvatar({ name, square, className }: { name: string; square?: boolean; className?: string }) {
  const words = name.trim().split(/\s+/);
  const letters = square
    ? [...words[0]].slice(0, 1)
    : words.length > 1
      ? [[...words[0]][0], [...words[words.length - 1]][0]]
      : [...words[0]].slice(0, 2);

  return (
    <span
      aria-hidden={true}
      className={cn(
        'bg-primary/20 text-secondary-foreground flex size-9 shrink-0 items-center justify-center font-semibold',
        square ? 'rounded-md text-sm' : 'rounded-full text-xs',
        className,
      )}
    >
      {letters.join('').toUpperCase()}
    </span>
  );
}
