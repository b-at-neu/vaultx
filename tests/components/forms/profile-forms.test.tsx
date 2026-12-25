import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { ProfileEmailForm, ProfileNameForm } from '@/components/forms/profile-forms';

vi.mock('@/prisma/services/user', () => ({ updateName: vi.fn(), updateEmail: vi.fn() }));
vi.mock('@/lib/toast', () => ({ toastResult: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe('ProfileNameForm', () => {
  it('renders the name input with the passed-in default value', () => {
    const html = renderToString(<ProfileNameForm name="Alice" />);
    expect(html).toContain('value="Alice"');
  });

  it('renders the Save button in a disabled state initially', () => {
    const html = renderToString(<ProfileNameForm name="Alice" />);
    expect(html).toContain('disabled=""');
  });
});

describe('ProfileEmailForm', () => {
  it('renders the email input with the passed-in default value', () => {
    const html = renderToString(<ProfileEmailForm email="alice@example.com" />);
    expect(html).toContain('value="alice@example.com"');
  });

  it('renders the Save button in a disabled state initially', () => {
    const html = renderToString(<ProfileEmailForm email="alice@example.com" />);
    expect(html).toContain('disabled=""');
  });
});
