'use client';

import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';

/** Controlled choice of exactly one option, shown as buttons. */
export function ToggleGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'default',
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'default' | 'sm';
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={label}
      value={value}
      // Radix sends '' when the chosen option is clicked again, which is ignored so one is always chosen.
      onValueChange={(next) => next && onChange(next as T)}
      className={cn('flex flex-wrap gap-1', className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item key={option.value} value={option.value} asChild>
          <Button
            type="button"
            size={size}
            variant={option.value === value ? 'default' : 'outline'}
            className={cn('h-auto whitespace-normal', size === 'sm' ? 'min-h-8' : 'min-h-9')}
          >
            {option.label}
          </Button>
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
