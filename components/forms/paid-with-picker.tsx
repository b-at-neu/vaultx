'use client';

import type { ComponentProps } from 'react';

import { Banknote, CreditCard, Landmark, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/** Controlled picker for how a transaction was paid: a card, an account or cash. */
export function PaidWithPicker({
  cards,
  accounts,
  value,
  onChange,
  className,
  disabled,
  placeholder = 'Choose how you paid',
  cash = true,
  ...props
}: {
  cards: { id: string; name: string; currency: string; accountId: string | null }[];
  accounts: { id: string; name: string; currency: string }[];
  value: { cardId: string | null; accountId: string | null } | null;
  onChange: (next: { cardId: string | null; accountId: string | null }) => void;
  placeholder?: string;
  cash?: boolean;
} & Pick<ComponentProps<typeof SelectTrigger>, 'id' | 'disabled' | 'className' | 'aria-invalid' | 'aria-describedby'>) {
  const groups = [
    { label: 'Cards', Icon: CreditCard, options: cards },
    { label: 'Accounts', Icon: Landmark, options: accounts },
  ].filter(({ options }) => options.length > 0);

  const row = (Icon: LucideIcon, name: string, currency?: string) => (
    <>
      <Icon aria-hidden={true} />
      <span className="truncate">{name}</span>
      {currency && <span className="text-muted-foreground text-xs">{currency}</span>}
    </>
  );

  const key = value ? (value.cardId ?? value.accountId ?? 'cash') : '';
  let selected = cash && key === 'cash' ? row(Banknote, 'Cash') : null;
  for (const { Icon, options } of groups) {
    const match = options.find(({ id }) => id === key);
    if (match) selected = row(Icon, match.name, match.currency);
  }

  return (
    <Select
      value={selected ? key : ''}
      disabled={disabled}
      onValueChange={(next) => {
        const card = cards.find(({ id }) => id === next);
        if (card) return onChange({ cardId: card.id, accountId: card.accountId });
        if (next === 'cash' || accounts.some(({ id }) => id === next))
          onChange({ cardId: null, accountId: next === 'cash' ? null : next });
      }}
    >
      <SelectTrigger {...props} className={cn('w-full min-w-0', className)}>
        <SelectValue placeholder={placeholder}>{selected}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" className="max-w-(--radix-select-trigger-width)">
        {groups.map(({ label, Icon, options }) => (
          <SelectGroup key={label}>
            <SelectLabel>{label}</SelectLabel>
            {options.map(({ id, name, currency }) => (
              <SelectItem key={id} value={id} textValue={name} className="*:[span]:last:min-w-0">
                {row(Icon, name, currency)}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
        {cash && groups.length > 0 && <SelectSeparator />}
        {cash && <SelectItem value="cash">{row(Banknote, 'Cash')}</SelectItem>}
      </SelectContent>
    </Select>
  );
}
