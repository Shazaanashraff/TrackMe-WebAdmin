import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrganizationPicker } from '../organization-picker';
import { organizationError, serviceTypeForCategory } from '@/lib/organization-choice';

const SCHOOLS = [{ _id: 'org-1', name: 'Royal College', serviceType: 'SCHOOL' }];

// The picker is controlled; this holds its value the way a page form does.
function Harness({ initial = { organizationCategory: '', organizationId: '' }, onCreate, spy = vi.fn() }) {
  const [value, setValue] = useState(initial);
  return (
    <OrganizationPicker
      idPrefix="t"
      category={value.organizationCategory}
      organizationId={value.organizationId}
      organizations={value.organizationCategory === 'SCHOOL' ? SCHOOLS : []}
      onChange={(next) => { spy(next); setValue(next); }}
      onCreate={onCreate}
    />
  );
}

async function choose(user, trigger, option) {
  await user.click(screen.getByRole('combobox', { name: trigger }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('OrganizationPicker', () => {
  it('starts on None, with the organization list closed and a public service type', () => {
    render(<Harness />);

    expect(screen.getByRole('combobox', { name: /^organization category$/i })).toHaveTextContent(/none/i);
    expect(screen.getByRole('combobox', { name: /^organization$/i })).toBeDisabled();
    expect(screen.getByText(/service type: public/i)).toBeInTheDocument();
  });

  it('clears the organization whenever the category changes', async () => {
    const spy = vi.fn();
    const user = userEvent.setup();
    render(<Harness spy={spy} />);

    await choose(user, /^organization category$/i, /^school$/i);
    await choose(user, /^organization$/i, 'Royal College');
    expect(spy).toHaveBeenLastCalledWith({ organizationCategory: 'SCHOOL', organizationId: 'org-1' });

    await choose(user, /^organization category$/i, /^office$/i);
    expect(spy).toHaveBeenLastCalledWith({ organizationCategory: 'OFFICE', organizationId: '' });
    expect(screen.getByText(/service type: office/i)).toBeInTheDocument();
  });

  it('offers no Create new when the page gives no way to create', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await choose(user, /^organization category$/i, /^school$/i);
    await user.click(screen.getByRole('combobox', { name: /^organization$/i }));
    expect(await screen.findByRole('option', { name: 'Royal College' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /create new/i })).toBeNull();
  });

  it('asks for a name before adding, and shows why an add failed', async () => {
    const onCreate = vi.fn().mockRejectedValue(new Error('An organization with this name already exists'));
    const user = userEvent.setup();
    render(<Harness onCreate={onCreate} />);

    await choose(user, /^organization category$/i, /^school$/i);
    await choose(user, /^organization$/i, /create new/i);
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByText('Enter the organization name.')).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/new school/i), 'Royal College');
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(await screen.findByText('An organization with this name already exists')).toBeInTheDocument();
  });

  it('goes back to the list on Cancel without adding', async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<Harness onCreate={onCreate} />);

    await choose(user, /^organization category$/i, /^school$/i);
    await choose(user, /^organization$/i, /create new/i);
    await user.click(screen.getByRole('button', { name: /^cancel$/i }));

    await waitFor(() => expect(screen.getByRole('combobox', { name: /^organization$/i })).toBeInTheDocument());
    expect(onCreate).not.toHaveBeenCalled();
  });
});

describe('organization-choice helpers', () => {
  it('treats no category as public service', () => {
    expect(serviceTypeForCategory('')).toBe('PUBLIC');
    expect(serviceTypeForCategory('SCHOOL')).toBe('SCHOOL');
  });

  it('asks for an organization only once a category is picked', () => {
    expect(organizationError({ organizationCategory: '', organizationId: '' })).toBeNull();
    expect(organizationError({ organizationCategory: 'SCHOOL', organizationId: '' })).toMatch(/choose an organization/i);
    expect(organizationError({ organizationCategory: 'SCHOOL', organizationId: 'org-1' })).toBeNull();
  });
});
