'use client';

import { type ReactNode, useRef, useState } from 'react';

import { defaultFilter } from 'cmdk';
import { Check, Plus } from 'lucide-react';

import { cn } from '@/lib/utils';

import { RemovableTag } from '@/components/forms/removable-tag';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** Controlled multi-select: removable tags + a Popover/Command picker. */
export function MultiSelect({
  options,
  value,
  onChange,
  addLabel = 'Add',
  searchPlaceholder = 'Search…',
  emptyText = 'No results.',
  id,
  disabled,
  className,
  'aria-invalid': ariaInvalid,
}: {
  options: { value: string; label: string; icon?: ReactNode }[];
  value: string[];
  onChange: (next: string[]) => void;
  addLabel?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  'aria-invalid'?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  const selected = options.filter((o) => value.includes(o.value));

  return (
    <div data-slot="multi-select" className={cn('flex flex-wrap items-center gap-2', className)}>
      {selected.map((o) => (
        <RemovableTag
          key={o.value}
          label={o.label}
          icon={o.icon}
          disabled={disabled}
          onRemove={() => {
            toggle(o.value);
            // The focused button goes away with its tag, so focus would otherwise leave the form.
            addButton.current?.focus();
          }}
        />
      ))}
      {/* Modal, so the list can still scroll when the picker sits inside a dialog. */}
      <Popover modal open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={addButton}
            id={id}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            aria-invalid={ariaInvalid}
          >
            <Plus aria-hidden={true} />
            {addLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-0" align="start">
          {/* Items are keyed by the unique value since labels can repeat; search matches only the label. */}
          <Command filter={(_, search, keywords = []) => defaultFilter(keywords.join(' '), search)}>
            <CommandInput placeholder={searchPlaceholder} />
            <CommandList>
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {options.map((o) => (
                  <CommandItem key={o.value} value={o.value} keywords={[o.label]} onSelect={() => toggle(o.value)}>
                    <Check className={cn('size-4', value.includes(o.value) ? 'opacity-100' : 'opacity-0')} />
                    {o.icon}
                    {o.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
