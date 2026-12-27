'use client';

import { useState } from 'react';

import { defaultFilter } from 'cmdk';
import { LoaderCircle, UserPlus, Users } from 'lucide-react';

import type { User } from '@/prisma/generated/client';
import { bypassLogin, createRandomUser } from '@/prisma/services/auth-actions';

import type { ErrorType } from '@/lib/action';
import { toastResult } from '@/lib/toast';

import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** Signs in as an existing or a new random user, without a password. */
export function BypassLogin({ users }: { users: Pick<User, 'id' | 'name' | 'email'>[] }) {
  const [open, setOpen] = useState(false);
  const [pendingLabel, setPendingLabel] = useState<string | null>(null);

  const run = async (label: string, action: () => Promise<ErrorType>) => {
    setOpen(false);
    setPendingLabel(label);
    try {
      const result = await action();
      if (result) toastResult(result);
    } finally {
      setPendingLabel(null);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={!!pendingLabel}
          aria-busy={!!pendingLabel || undefined}
        >
          {pendingLabel ? <LoaderCircle className="animate-spin" aria-hidden /> : <Users aria-hidden />}
          {pendingLabel ?? 'Bypass Login'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
        {/* Items are keyed by id; search matches name and email. */}
        <Command filter={(_, search, keywords = []) => defaultFilter(keywords.join(' '), search)}>
          <CommandInput placeholder="Search users…" />
          <CommandList>
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandGroup>
              {users.map((user) => (
                <CommandItem
                  key={user.id}
                  value={user.id}
                  keywords={[user.name, user.email]}
                  onSelect={() => run('Signing in…', () => bypassLogin(user.id))}
                >
                  <div className="min-w-0">
                    <p className="truncate">{user.name}</p>
                    <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {/* Outside Command, so the search never hides it and Enter is not taken over by the list. */}
        <div className="border-t p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => run('Creating user…', createRandomUser)}
          >
            <UserPlus aria-hidden />
            Create random user
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
