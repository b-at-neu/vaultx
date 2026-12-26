'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';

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

const formatMonth = (month: string, style: 'long' | 'short') =>
  new Intl.DateTimeFormat('en-US', {
    month: style,
    year: style === 'long' ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(`${month}-01`));

export function TransactionFilters({
  currentMonth,
  cards,
  accounts,
}: {
  currentMonth: string;
  cards: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  // Optimistic, so that a second change made while the first is still loading keeps the first.
  const [query, setQuery] = useOptimistic(searchParams.toString());
  const params = new URLSearchParams(query);
  const q = params.get('q') ?? '';
  const type = params.get('type') ?? '';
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

  const [monthOpen, setMonthOpen] = useState(false);
  const [year, setYear] = useState(0);
  const pickMonth = (value: string) => {
    update('month', value);
    setMonthOpen(false);
  };

  const SearchIcon = isPending ? Loader2 : Search;

  return (
    <Card className="mb-4 py-4">
      <CardContent className="flex flex-wrap items-center gap-3 px-4">
        <div className="relative min-w-60 flex-1">
          <SearchIcon
            aria-hidden
            className={`text-muted-foreground absolute top-2.5 left-3 size-4 ${isPending ? 'animate-spin' : ''}`}
          />
          <Input
            type="search"
            aria-label="Search"
            placeholder="Search description, vendor, note"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div role="group" aria-label="Type" className="flex flex-wrap gap-1">
          {[
            ['', 'All'],
            ['spending', 'Spending'],
            ['income', 'Income'],
            ['transfers', 'Transfers'],
            ['shared', 'Shared'],
          ].map(([value, label]) => (
            <Button
              key={label}
              size="sm"
              variant={type === value ? 'default' : 'outline'}
              aria-pressed={type === value}
              onClick={() => update('type', value)}
            >
              {label}
            </Button>
          ))}
        </div>

        <Popover
          open={monthOpen}
          onOpenChange={(open) => {
            setMonthOpen(open);
            if (open) setYear(Number((month === 'all' ? currentMonth : month).slice(0, 4)));
          }}
        >
          <PopoverTrigger asChild>
            <Button variant="outline">
              <CalendarDays aria-hidden />
              {month === 'all' ? 'All time' : formatMonth(month, 'long')}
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
              {Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`).map(
                (value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={month === value ? 'default' : 'ghost'}
                    aria-pressed={month === value}
                    onClick={() => pickMonth(value)}
                  >
                    {formatMonth(value, 'short')}
                  </Button>
                ),
              )}
            </div>
            <Button
              size="sm"
              variant={month === 'all' ? 'default' : 'outline'}
              aria-pressed={month === 'all'}
              className="mt-2 w-full"
              onClick={() => pickMonth('all')}
            >
              All time
            </Button>
          </PopoverContent>
        </Popover>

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
