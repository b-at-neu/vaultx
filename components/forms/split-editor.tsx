'use client';

import { Check, Equal } from 'lucide-react';

import { Money, isSplitEvenly, splitEvenly } from '@/lib/money';
import type { TransactionInput } from '@/lib/validations';

import { PersonAvatar } from '@/components/features/person-avatar';
import { AmountInput } from '@/components/forms/amount-input';
import { PersonPicker } from '@/components/forms/person-picker';
import { Button } from '@/components/ui/button';

/** Controlled split of a total between people, evenly by default, with an editable amount for each. */
export function SplitEditor({
  value,
  onChange,
  total,
  currency,
  selfId,
  persons,
  othersOweYou = false,
  'aria-invalid': ariaInvalid,
}: {
  value: TransactionInput['splits'];
  onChange: (next: TransactionInput['splits']) => void;
  total: number;
  currency: string;
  selfId: string;
  persons: { id: string; name: string }[];
  othersOweYou?: boolean;
  'aria-invalid'?: boolean;
}) {
  const others = value.filter(({ personId }) => personId !== selfId);
  const people = [{ id: selfId, name: 'You' }, ...persons];
  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? 'Someone';

  const assigned = value.reduce((sum, { amount }) => sum + (amount || 0), 0);
  const complete = assigned === total && value.every(({ amount }) => !Number.isNaN(amount));
  const even = isSplitEvenly(value, total);
  const money = (amount: number) => <Money amount={amount} currency={currency} />;

  const changePeople = (ids: string[]) => {
    const kept = value.filter(({ personId }) => ids.includes(personId));
    const added = ids
      .filter((id) => !value.some(({ personId }) => personId === id))
      .map((personId) => ({ personId, amount: NaN, description: null, categoryIds: [] }));
    const next = [...kept, ...added];

    onChange(even || next.length === 1 ? splitEvenly(next, total) : next);
  };

  return (
    <div className="space-y-3">
      <PersonPicker
        persons={people}
        value={[...new Set(value.map(({ personId }) => personId))]}
        onChange={changePeople}
        aria-invalid={ariaInvalid && !others.length}
      />

      {!others.length ? (
        <p className="text-muted-foreground text-sm">Add the people who share this.</p>
      ) : (
        <>
          {value.map((split, index) => (
            <div key={split.id ?? split.personId} className="flex items-center gap-2">
              <PersonAvatar name={nameOf(split.personId)} className="size-7" />
              <span className="min-w-0 flex-1 truncate text-sm">{nameOf(split.personId)}</span>
              <div className="w-36 shrink-0 [&_span]:text-sm">
                <AmountInput
                  // `AmountInput` holds an empty amount as `null` and would re-render forever on `NaN`.
                  value={Number.isNaN(split.amount) ? null : split.amount}
                  onChange={(amount) =>
                    onChange(value.map((other, i) => (i === index ? { ...other, amount: amount ?? NaN } : other)))
                  }
                  currency={currency}
                  aria-label={`Amount for ${split.personId === selfId ? 'you' : nameOf(split.personId)} in ${currency}`}
                  aria-invalid={ariaInvalid}
                  className="h-9 text-base font-normal md:text-sm"
                />
              </div>
            </div>
          ))}

          {Number.isNaN(total) ? (
            <p className="text-muted-foreground text-sm">Enter an amount to split it.</p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p aria-live="polite">
                {complete ? (
                  <span className="flex items-center gap-1">
                    <Check aria-hidden={true} className="size-4" />
                    {even ? 'Split evenly' : 'All assigned'}
                    {othersOweYou &&
                      (others.length === 1 ? ` (${nameOf(others[0].personId)} owes you)` : ' (they owe you)')}
                  </span>
                ) : (
                  <span className="text-destructive">
                    {money(Math.abs(total - assigned))} {assigned > total ? 'over' : 'left'}
                  </span>
                )}
              </p>

              {value.length > 1 && !even && (
                <Button type="button" variant="outline" size="sm" onClick={() => onChange(splitEvenly(value, total))}>
                  <Equal aria-hidden={true} />
                  Split evenly
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
