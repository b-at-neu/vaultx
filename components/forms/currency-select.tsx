import currencies from '@/lib/currencies.json';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function CurrencySelect({
  value,
  onChange,
  disabled,
  ...props
}: { value: string; onChange: (currency: string) => void } & Omit<
  React.ComponentProps<typeof SelectTrigger>,
  'value' | 'onChange'
>) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-full" {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {currencies.map(({ code }) => (
          <SelectItem key={code} value={code}>
            {code}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
