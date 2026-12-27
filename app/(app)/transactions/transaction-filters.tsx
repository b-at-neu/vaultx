'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';

import { FormattedDate } from '@/components/features/formatted-date';
import { MonthSwitcher } from '@/components/features/month-switcher';
import { ToggleGroup } from '@/components/forms/toggle-group';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

function MonthPicker({
  month,
  currentMonth,
  onPick,
}: {
  month: string;
  currentMonth: string;
  onPick: (month: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(0);
  const pick = (value: string) => {
    onPick(value);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(open) => {
        setOpen(open);
        if (open) setYear(Number((month === 'all' ? currentMonth : month).slice(0, 4)));
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full font-semibold">
          <CalendarDays aria-hidden />
          {month === 'all' ? 'All time' : <FormattedDate date={month} variant="long-month" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <div className="mb-2 flex items-center justify-between">
          <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => setYear(year - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="text-sm font-medium">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => setYear(year + 1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={month === value ? 'default' : 'ghost'}
              aria-pressed={month === value}
              onClick={() => pick(value)}
            >
              <FormattedDate date={value} variant="month" />
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant={month === 'all' ? 'default' : 'outline'}
          aria-pressed={month === 'all'}
          className="mt-2 w-full"
          onClick={() => pick('all')}
        >
          All time
        </Button>
      </PopoverContent>
    </Popover>
  );
}

export function TransactionFilters({
  filters,
  currentMonth,
  cards,
  accounts,
}: {
  filters: { q?: string; type?: string; month?: string; account?: string };
  currentMonth: string;
  cards: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  // Optimistic, so that a second change made while the first is still loading keeps the first.
  const [query, setQuery] = useOptimistic(
    new URLSearchParams(Object.entries(filters).flatMap(([key, value]) => (value ? [[key, value]] : []))).toString(),
  );
  const params = new URLSearchParams(query);
  const q = params.get('q') ?? '';
  const month = params.get('month') ?? currentMonth;

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => {
      setQuery(next.toString());
      router.replace(`${pathname}?${next}`, { scroll: false });
    });
  };

  const [search, setSearch] = useState(q);
  const [sent, setSent] = useState(q);
  const [previousQ, setPreviousQ] = useState(q);
  if (q !== previousQ) {
    setPreviousQ(q);
    if (q !== sent) {
      setSearch(q);
      setSent(q);
    }
  }
  useEffect(() => {
    if (search === sent) return;
    const timeout = setTimeout(() => {
      setSent(search);
      update('q', search);
    }, 300);
    return () => clearTimeout(timeout);
  });

  return (
    <Card className="mb-4 py-4">
      <CardContent className="flex flex-wrap items-center gap-3 px-4">
        <div className="relative min-w-60 flex-1">
          {isPending ? (
            <Loader2 aria-hidden className="text-muted-foreground absolute top-2.5 left-3 size-4 animate-spin" />
          ) : (
            <Search aria-hidden className="text-muted-foreground absolute top-2.5 left-3 size-4" />
          )}
          <Input
            type="search"
            aria-label="Search"
            placeholder="Search description, vendor, note"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <ToggleGroup
          label="Type"
          size="sm"
          options={[
            { value: 'all', label: 'All' },
            { value: 'spending', label: 'Spending' },
            { value: 'income', label: 'Income' },
            { value: 'transfers', label: 'Transfers' },
            { value: 'shared', label: 'Shared' },
          ]}
          value={params.get('type') ?? 'all'}
          onChange={(value) => update('type', value === 'all' ? '' : value)}
        />

        <MonthSwitcher month={month} onChange={(month) => update('month', month)}>
          <MonthPicker month={month} currentMonth={currentMonth} onPick={(month) => update('month', month)} />
        </MonthSwitcher>

        <Select
          value={params.get('account') ?? 'all'}
          onValueChange={(value) => update('account', value === 'all' ? '' : value)}
        >
          <SelectTrigger aria-label="Card or account">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cards and accounts</SelectItem>
            {[
              { label: 'Cards', options: cards },
              { label: 'Accounts', options: accounts },
            ]
              .filter(({ options }) => options.length > 0)
              .map(({ label, options }) => (
                <SelectGroup key={label}>
                  <SelectLabel>{label}</SelectLabel>
                  {options.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}
