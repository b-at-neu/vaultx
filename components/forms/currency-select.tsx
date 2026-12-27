'use client';

import { useState } from 'react';

import { Check, ChevronDown } from 'lucide-react';

import currencies from '@/lib/currencies.json';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const displayNames = new Intl.DisplayNames('en', { type: 'currency' });
const options = currencies.map(({ code }) => ({ code, name: displayNames.of(code)! }));
// Code and name together, so the built-in search matches both.
const searchValue = ({ code, name }: (typeof options)[number]) => `${code} ${name}`;

/** Searchable currency picker that shows only the code while closed. */
export function CurrencySelect({
  value,
  onChange,
  className,
  ...props
}: { value: string; onChange: (currency: string) => void } & Omit<
  React.ComponentProps<typeof Button>,
  'value' | 'onChange'
>) {
  const [open, setOpen] = useState(false);
  const current = options.find(({ code }) => code === value);

  return (
    // Modal, so the list can still scroll when the picker sits inside a dialog.
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          className={cn('w-full justify-between font-normal', className)}
          {...props}
        >
          {value}
          <ChevronDown aria-hidden className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command defaultValue={current && searchValue(current)}>
          <CommandInput placeholder="Search currencies…" />
          <CommandList className="max-h-60">
            <CommandEmpty>No currencies found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.code}
                  value={searchValue(option)}
                  onSelect={() => {
                    setOpen(false);
                    // Callers clear related fields on a change, so picking the same currency again must not reach them.
                    if (option.code !== value) onChange(option.code);
                  }}
                >
                  <Check aria-hidden className={cn('size-4', option.code === value ? 'opacity-100' : 'opacity-0')} />
                  {option.code}
                  <span className="text-muted-foreground min-w-0 truncate">{option.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
