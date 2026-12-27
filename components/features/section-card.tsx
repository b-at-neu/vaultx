import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** A card for one section of a page, with its title as a heading and an optional link or action beside it. */
export function SectionCard({
  title,
  description,
  link,
  action,
  children,
}: {
  title: string;
  description?: string;
  link?: { href: string; label: string };
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold wrap-anywhere">{title}</h2>
          {description && <p className="text-muted-foreground text-sm">{description}</p>}
        </div>
        {link && (
          <Button asChild variant="link" size="sm" className="h-auto p-0 has-[>svg]:px-0">
            <Link href={link.href}>
              {link.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        )}
        {action}
      </div>
      {children}
    </Card>
  );
}
