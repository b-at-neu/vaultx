'use client';

import type { ComponentProps } from 'react';

import { MultiSelect } from '@/components/forms/multi-select';

/** Controlled picker for one or more Persons, shown with their initials. */
export function PersonPicker({
  persons,
  ...props
}: { persons: { id: string; name: string }[] } & Pick<
  ComponentProps<typeof MultiSelect>,
  'value' | 'onChange' | 'id' | 'disabled' | 'className' | 'aria-invalid'
>) {
  return (
    <MultiSelect
      {...props}
      addLabel="Person"
      searchPlaceholder="Search people…"
      emptyText="No people found."
      options={persons.map(({ id, name }) => {
        const words = name.trim().split(/\s+/);
        const letters =
          words.length > 1 ? [[...words[0]][0], [...words[words.length - 1]][0]] : [...words[0]].slice(0, 2);

        return {
          value: id,
          label: name,
          icon: (
            <span
              aria-hidden={true}
              className="bg-primary/20 text-secondary-foreground flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
            >
              {letters.join('').toUpperCase()}
            </span>
          ),
        };
      })}
    />
  );
}
