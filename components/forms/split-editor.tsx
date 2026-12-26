'use client';

import { useState } from 'react';

import { Check, Equal, Users } from 'lucide-react';

import { Money, isSplitEvenly, splitEvenly } from '@/lib/money';
import type { TransactionInput } from '@/lib/validations';

import { PersonAvatar } from '@/components/features/person-avatar';
import { AmountInput } from '@/components/forms/amount-input';
import { PersonPicker } from '@/components/forms/person-picker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

/** Controlled "Split with others" card, with exact amounts per person in advanced mode. */
export function SplitEditor({
  value,
  onChange,
  total,
  currency,
  selfId,
  persons,
  advanced = false,
  othersOweYou = false,
  'aria-invalid': ariaInvalid,
}: {
  value: TransactionInput['splits'];
  onChange: (next: TransactionInput['splits']) => void;
  total: number;
  currency: string;
  selfId: string;
  persons: { id: string; name: string }[];
  advanced?: boolean;
  othersOweYou?: boolean;
  'aria-invalid'?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const others = value.filter(({ personId }) => personId !== selfId);
  const checked = open || others.length > 0;
  const people = [{ id: selfId, name: 'You' }, ...persons];
  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? 'Someone';

  const assigned = value.reduce((sum, { amount }) => sum + (amount || 0), 0);
  const complete = assigned === total && value.every(({ amount }) => !Number.isNaN(amount));
  const even = isSplitEvenly(value, total);
  const money = (amount: number) => (Number.isNaN(amount) ? '—' : <Money amount={amount} currency={currency} />);
  const blankSplit = { description: null, categoryIds: [] };

  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) return;

    const own = value.find(({ personId }) => personId === selfId);
    onChange([{ ...(own ?? { ...blankSplit, personId: selfId }), amount: total }]);
  };

  const changePeople = (ids: string[]) => {
    const kept = value.filter(({ personId }) => ids.includes(personId));
    const added = ids
      .filter((id) => !value.some(({ personId }) => personId === id))
      .map((personId) => ({ ...blankSplit, personId, amount: NaN }));
    const next = [...kept, ...added];

    setOpen(true);
    onChange(even || next.length === 1 ? splitEvenly(next, total) : next);
  };

  const summary = () => {
    if (!others.length && (!advanced || !value.length))
      return <p className="text-muted-foreground text-sm">Add the people who share this.</p>;
    if (Number.isNaN(total)) return <p className="text-muted-foreground text-sm">Enter an amount to split it.</p>;

    return (
      <>
        {!advanced && (
          <p className="text-muted-foreground text-sm">
            {even ? 'Split evenly: ' : 'Split: '}
            {value.map((split, index) => (
              <span key={split.id ?? split.personId}>
                {index > 0 && ' · '}
                {split.personId === selfId ? 'you' : nameOf(split.personId)} {money(split.amount)}
              </span>
            ))}
            {othersOweYou &&
              complete &&
              (others.length === 1 ? ` (${nameOf(others[0].personId)} owes you)` : ' (they owe you)')}
          </p>
        )}

        {(advanced || !complete) && (
          <p aria-live="polite" className="flex flex-wrap justify-between gap-2 text-sm">
            <span>
              Assigned {money(assigned)} of {money(total)}
            </span>
            {complete ? (
              <span className="flex items-center gap-1">
                <Check aria-hidden={true} className="size-4" />
                All assigned
              </span>
            ) : (
              <span className="text-destructive">
                {money(Math.abs(total - assigned))} {assigned > total ? 'over' : 'left'}
              </span>
            )}
          </p>
        )}
      </>
    );
  };

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <Label>
        <Users aria-hidden={true} className="size-4" />
        Split with others
        <Checkbox className="ml-auto" checked={checked} onCheckedChange={(next) => toggle(next === true)} />
      </Label>

      {checked && (
        <>
          <PersonPicker
            persons={advanced ? people : persons}
            value={[...new Set(value.map(({ personId }) => personId))]}
            onChange={changePeople}
            aria-invalid={!advanced && ariaInvalid}
          />

          {advanced &&
            value.map((split, index) => (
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

          {summary()}

          {value.length > 1 && !Number.isNaN(total) && !even && (
            <Button type="button" variant="outline" size="sm" onClick={() => onChange(splitEvenly(value, total))}>
              <Equal aria-hidden={true} />
              Split evenly
            </Button>
          )}
        </>
      )}
    </div>
  );
}
