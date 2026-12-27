'use client';

import type { ComponentProps } from 'react';

import { InitialsAvatar } from '@/components/features/initials-avatar';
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
      options={persons.map(({ id, name }) => ({
        value: id,
        label: name,
        icon: <InitialsAvatar name={name} className="size-5 text-[10px]" />,
      }))}
    />
  );
}
