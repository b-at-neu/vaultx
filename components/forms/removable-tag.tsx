'use client';

import type { ReactNode } from 'react';

import { X } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function RemovableTag({
  label,
  icon,
  onRemove,
  disabled,
}: {
  label: string;
  icon?: ReactNode;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    // `overflow-visible`, so the badge doesn't cut off the button's focus outline.
    <Badge variant="secondary" className="max-w-full overflow-visible break-all whitespace-normal">
      {icon}
      {label}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${label}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <X aria-hidden />
      </Button>
    </Badge>
  );
}
