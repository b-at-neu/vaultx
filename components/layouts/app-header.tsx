'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  ArrowLeftRight,
  ChevronDown,
  CircleUser,
  House,
  Landmark,
  Loader2,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  Store,
  Tags,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';

import type { TransactionOptions } from '@/prisma/data/transaction';
import { signOut } from '@/prisma/services/auth-actions';

import { Logo } from '@/components/features/logo';
import { TransactionDialog } from '@/components/features/transaction-dialog';
import { ThemeSubmenu } from '@/components/theme-provider';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const nav = [
  { label: 'Home', href: '/', icon: House },
  { label: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { label: 'People', href: '/people', icon: Users },
  { label: 'Budgets', href: '/budgets', icon: PiggyBank },
  {
    label: 'Money',
    icon: Wallet,
    links: [
      { label: 'Accounts and cards', href: '/accounts', icon: Landmark },
      { label: 'Repeating payments', href: '/repeating', icon: Repeat },
    ],
  },
  {
    label: 'Settings',
    icon: Settings,
    links: [
      { label: 'Categories', href: '/categories', icon: Tags },
      { label: 'Vendors', href: '/vendors', icon: Store },
    ],
  },
] as const;

export function AppHeader({
  user,
  transactionOptions,
}: {
  user: { name: string; email: string };
  transactionOptions: Promise<TransactionOptions>;
}) {
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-6xl px-4">
      <div className="bg-background/80 flex h-14 items-center gap-2 rounded-xl border px-3 shadow-sm backdrop-blur">
        <Link href="/" className="mr-2 flex items-center gap-2">
          <Logo className="size-8" />
          <span className="hidden font-semibold sm:inline">VaultX</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {nav.map(({ label, icon: Icon, ...item }) =>
            'links' in item ? (
              <DropdownMenu key={label} modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-current={item.links.some((l) => isActive(l.href)) || undefined}
                    className="aria-[current]:bg-accent aria-[current]:text-accent-foreground"
                  >
                    <Icon />
                    {label}
                    <ChevronDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {item.links.map(({ href, label, icon: LinkIcon }) => (
                    <DropdownMenuItem key={href} asChild>
                      <Link
                        href={href}
                        aria-current={isActive(href) ? 'page' : undefined}
                        className="aria-[current]:bg-accent aria-[current]:text-accent-foreground"
                      >
                        <LinkIcon />
                        {label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button key={label} asChild variant="ghost" size="sm">
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className="aria-[current]:bg-accent aria-[current]:text-accent-foreground"
                >
                  <Icon />
                  {label}
                </Link>
              </Button>
            ),
          )}
        </nav>

        <div className="flex-1" />

        <TransactionDialog
          options={transactionOptions}
          trigger={
            <Button size="sm" aria-label="New transaction">
              <Plus />
              <span className="hidden sm:inline">New transaction</span>
            </Button>
          }
        />

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="md:hidden">
            {nav.map(({ label, icon: Icon, ...item }) =>
              'links' in item ? (
                <div key={label}>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{label}</DropdownMenuLabel>
                  {item.links.map(({ href, label, icon: LinkIcon }) => (
                    <DropdownMenuItem key={href} asChild>
                      <Link
                        href={href}
                        aria-current={isActive(href) ? 'page' : undefined}
                        className="aria-[current]:bg-accent aria-[current]:text-accent-foreground"
                      >
                        <LinkIcon />
                        {label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              ) : (
                <DropdownMenuItem key={label} asChild>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    className="aria-[current]:bg-accent aria-[current]:text-accent-foreground"
                  >
                    <Icon />
                    {label}
                  </Link>
                </DropdownMenuItem>
              ),
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Account menu">
              <CircleUser className="size-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="font-medium">{user.name}</p>
              <p className="text-muted-foreground truncate text-xs">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <UserRound />
                Profile and sign-in
              </Link>
            </DropdownMenuItem>
            <ThemeSubmenu />
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={pending}
              onSelect={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const result = await signOut();
                  setError(result.error);
                });
              }}
            >
              {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
              {pending ? 'Signing out…' : 'Sign out'}
            </DropdownMenuItem>
            {error ? (
              <p role="alert" className="text-destructive px-2 py-1.5 text-xs">
                {error}
              </p>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
