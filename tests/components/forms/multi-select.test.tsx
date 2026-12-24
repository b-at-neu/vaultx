import { renderToString } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { MultiSelect } from '@/components/forms/multi-select';

const options = [
  { value: 'groceries', label: 'Groceries' },
  { value: 'dining', label: 'Dining' },
  { value: 'transport', label: 'Transport' },
];

describe('MultiSelect', () => {
  it('shows the addLabel and no option labels when empty', () => {
    const html = renderToString(<MultiSelect options={options} value={[]} onChange={() => {}} />);
    expect(html).toContain('Add');
    expect(html).not.toContain('Groceries');
    expect(html).not.toContain('Dining');
  });

  it('shows chips for selected values', () => {
    const html = renderToString(<MultiSelect options={options} value={['groceries', 'dining']} onChange={() => {}} />);
    expect(html).toContain('Groceries');
    expect(html).toContain('Dining');
    expect(html).not.toContain('Transport');
  });

  it('renders Remove aria-labels for each selected chip', () => {
    const html = renderToString(<MultiSelect options={options} value={['groceries', 'dining']} onChange={() => {}} />);
    expect(html).toContain('Remove Groceries');
    expect(html).toContain('Remove Dining');
  });

  it('ignores value entries not present in options', () => {
    const html = renderToString(<MultiSelect options={options} value={['unknown']} onChange={() => {}} />);
    expect(html).not.toContain('Remove');
  });

  it('reflects custom addLabel and emptyText', () => {
    const html = renderToString(
      <MultiSelect options={options} value={[]} onChange={() => {}} addLabel="Add category" emptyText="None found." />,
    );
    expect(html).toContain('Add category');
    expect(html).toContain('None found.');
  });
});
