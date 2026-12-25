import { renderToString } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { PersonPicker } from '@/components/forms/person-picker';

const persons = [
  { id: 'alex', name: 'Alex' },
  { id: 'sam', name: 'Sam' },
  { id: 'benedikt', name: 'Benedikt Winkler' },
];

describe('PersonPicker', () => {
  it('shows only the Person button when nothing is selected', () => {
    const html = renderToString(<PersonPicker persons={persons} value={[]} onChange={() => {}} />);
    expect(html).toContain('Person');
    for (const { name } of persons) expect(html).not.toContain(name);
  });

  it('shows a chip with initials for each selected person only', () => {
    const html = renderToString(<PersonPicker persons={persons} value={['alex']} onChange={() => {}} />);
    expect(html).toContain('Alex');
    expect(html).toContain('AL');
    expect(html).toContain('Remove Alex');
    expect(html).not.toContain('Sam');
    expect(html).not.toContain('Benedikt Winkler');
  });

  it('uses the first and last initials for a full name', () => {
    const html = renderToString(<PersonPicker persons={persons} value={['benedikt']} onChange={() => {}} />);
    expect(html).toContain('BW');
  });
});
