import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ManagersPage } from '../ManagersPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mockNavigate,
}));

vi.mock('@/hooks/use-managers', () => ({
  useManagers: vi.fn(),
  useCreateManager: vi.fn(),
  useUpdateManager: vi.fn(),
  useUpdateManagerStatus: vi.fn(),
  useDeleteManager: vi.fn(),
  useResetManagerPassword: vi.fn(),
}));
vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});

import {
  useManagers,
  useCreateManager,
  useUpdateManager,
  useUpdateManagerStatus,
  useDeleteManager,
  useResetManagerPassword,
} from '@/hooks/use-managers';

const MGR_A = { _id: 'm1', name: 'Alice Smith', email: 'alice@co.com', isActive: true };
const MGR_B = { _id: 'm2', name: 'Bob Jones', email: 'bob@co.com', isActive: false };

function makeMutation(overrides = {}) {
  return {
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
    variables: undefined,
    ...overrides,
  };
}

// Edit, Activate/Deactivate and Delete live in each row's actions menu.
async function openMenu(user, name) {
  await user.click(screen.getByRole('button', { name: `Actions for ${name}` }));
}
async function pickMenuItem(user, rowName, itemName) {
  await openMenu(user, rowName);
  await user.click(await screen.findByRole('menuitem', { name: itemName }));
}

function defaultHooks({
  rows = [MGR_A, MGR_B],
  loading = false,
  error = null,
  createMut,
  updateMut,
  statusMut,
  deleteMut,
  resetPwMut,
} = {}) {
  useManagers.mockReturnValue({ data: { data: rows }, isLoading: loading, error, refetch: vi.fn() });
  useCreateManager.mockReturnValue(createMut || makeMutation());
  useUpdateManager.mockReturnValue(updateMut || makeMutation());
  useUpdateManagerStatus.mockReturnValue(statusMut || makeMutation());
  useDeleteManager.mockReturnValue(deleteMut || makeMutation());
  useResetManagerPassword.mockReturnValue(resetPwMut || makeMutation());
}

function setup(opts = {}) {
  defaultHooks(opts);
  const user = userEvent.setup();
  render(<MemoryRouter><ManagersPage /></MemoryRouter>);
  return { user };
}

describe('ManagersPage', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders page heading and Add Manager button', () => {
    setup();
    expect(screen.getByRole('heading', { name: /managers/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add manager/i })).toBeInTheDocument();
  });

  it('shows no stat cards or page description above the table', () => {
    setup();
    expect(screen.queryByText('Total Managers')).not.toBeInTheDocument();
    expect(screen.queryByText('Active Managers')).not.toBeInTheDocument();
    expect(screen.queryByText('Inactive Managers')).not.toBeInTheDocument();
    expect(screen.queryByText(/maintain manager accounts/i)).not.toBeInTheDocument();
  });

  it('renders manager rows in the table', () => {
    setup();
    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.getByText('alice@co.com')).toBeInTheDocument();
    expect(screen.getByText('Bob Jones')).toBeInTheDocument();
  });

  it('shows active/suspended badges in the table', () => {
    setup();
    // "Active" badge for Alice (active=true), "Suspended" for Bob (active=false)
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Suspended')).toBeInTheDocument();
  });

  it('shows loading skeletons when fetching', () => {
    setup({ loading: true, rows: [] });
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  });

  it('shows error state when query fails', () => {
    setup({ error: new Error('Network error'), rows: [] });
    expect(screen.getByText(/failed to load/i)).toBeInTheDocument();
  });

  it('opens Add Manager dialog on button click', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    expect(await screen.findByRole('heading', { name: /add manager/i })).toBeInTheDocument();
  });

  it('validates empty name on submit', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });
    await user.click(screen.getByRole('button', { name: /create manager/i }));
    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
  });

  it('calls createManager mutation with the password the super admin set', async () => {
    const createMut = makeMutation();
    const { user } = setup({ createMut });
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    await user.type(screen.getByLabelText(/manager name/i), 'Carol');
    await user.type(screen.getByLabelText(/email/i), 'carol@co.com');
    await user.type(screen.getByLabelText(/^password$/i), 'CarolPass1!');
    await user.type(screen.getByLabelText(/confirm password/i), 'CarolPass1!');
    await user.click(screen.getByRole('button', { name: /create manager/i }));

    expect(createMut.mutateAsync).toHaveBeenCalledWith({
      name: 'Carol',
      email: 'carol@co.com',
      password: 'CarolPass1!',
    });
  });

  it('rejects mismatched passwords', async () => {
    const createMut = makeMutation();
    const { user } = setup({ createMut });
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    await user.type(screen.getByLabelText(/manager name/i), 'Carol');
    await user.type(screen.getByLabelText(/email/i), 'carol@co.com');
    await user.type(screen.getByLabelText(/^password$/i), 'CarolPass1!');
    await user.type(screen.getByLabelText(/confirm password/i), 'CarolPass2!');
    await user.click(screen.getByRole('button', { name: /create manager/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(createMut.mutateAsync).not.toHaveBeenCalled();
  });

  // Issue #26: a 409 (duplicate email) should read as a specific, actionable
  // conflict, not fold into the generic error surface a network/5xx failure
  // would show.
  it('shows a clear "already exists" message on a 409 duplicate-email conflict', async () => {
    const conflict = Object.assign(new Error('A manager with this email already exists'), { status: 409 });
    const createMut = makeMutation({ mutateAsync: vi.fn().mockRejectedValue(conflict) });
    const { user } = setup({ createMut });
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    await user.type(screen.getByLabelText(/manager name/i), 'Carol');
    await user.type(screen.getByLabelText(/email/i), 'carol@co.com');
    await user.type(screen.getByLabelText(/^password$/i), 'CarolPass1!');
    await user.type(screen.getByLabelText(/confirm password/i), 'CarolPass1!');
    await user.click(screen.getByRole('button', { name: /create manager/i }));

    expect(await screen.findByText('A manager with this email already exists')).toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    const passwordField = screen.getByLabelText(/^password$/i);
    expect(passwordField).toHaveAttribute('type', 'password');

    // Each field has its own toggle; the first belongs to the password field.
    await user.click(screen.getAllByRole('button', { name: /show password/i })[0]);
    expect(passwordField).toHaveAttribute('type', 'text');

    await user.click(screen.getAllByRole('button', { name: /hide password/i })[0]);
    expect(passwordField).toHaveAttribute('type', 'password');
  });

  it('requires a password when creating a manager', async () => {
    const createMut = makeMutation();
    const { user } = setup({ createMut });
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    await user.type(screen.getByLabelText(/manager name/i), 'Carol');
    await user.type(screen.getByLabelText(/email/i), 'carol@co.com');
    await user.click(screen.getByRole('button', { name: /create manager/i }));

    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(createMut.mutateAsync).not.toHaveBeenCalled();
  });

  it('rejects a weak password before sending the request', async () => {
    const createMut = makeMutation();
    const { user } = setup({ createMut });
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    await user.type(screen.getByLabelText(/manager name/i), 'Carol');
    await user.type(screen.getByLabelText(/email/i), 'carol@co.com');
    await user.type(screen.getByLabelText(/^password$/i), 'alllowercase');
    await user.type(screen.getByLabelText(/confirm password/i), 'alllowercase');
    await user.click(screen.getByRole('button', { name: /create manager/i }));

    expect(
      screen.getByText(/password must contain an uppercase letter/i),
    ).toBeInTheDocument();
    expect(createMut.mutateAsync).not.toHaveBeenCalled();
  });

  it('marks Name, Email, Password, and Confirm Password as required when creating', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /add manager/i }));
    await screen.findByRole('heading', { name: /add manager/i });

    expect(screen.getByLabelText(/manager name/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^email$/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/confirm password/i)).toHaveAttribute('aria-required', 'true');
    const marker = screen.getByText('Manager Name').nextSibling;
    expect(marker).toHaveTextContent('*');
  });

  it('does not mark the edit dialog password fields as required (they are optional resets)', async () => {
    const { user } = setup();
    await pickMenuItem(user, 'Alice Smith', 'Edit');
    await screen.findByRole('dialog');

    expect(screen.getByLabelText(/manager name/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^email$/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^new password$/i)).not.toHaveAttribute('aria-required');
    expect(screen.getByLabelText(/confirm new password/i)).not.toHaveAttribute('aria-required');
  });

  it('opens edit dialog pre-filled with manager data', async () => {
    const { user } = setup();
    await pickMenuItem(user, 'Alice Smith', 'Edit');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByDisplayValue('Alice Smith')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('alice@co.com')).toBeInTheDocument();
  });

  it('calls updateManager mutation on edit save', async () => {
    const updateMut = makeMutation();
    const { user } = setup({ updateMut });

    await pickMenuItem(user, 'Alice Smith', 'Edit');
    await screen.findByRole('dialog');

    const nameInput = screen.getByDisplayValue('Alice Smith');
    await user.clear(nameInput);
    await user.type(nameInput, 'Alice Updated');
    await user.click(screen.getByRole('button', { name: /update manager/i }));

    expect(updateMut.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ payload: expect.objectContaining({ name: 'Alice Updated' }) }),
    );
  });

  it('sets a new password directly from the edit dialog', async () => {
    const resetPwMut = makeMutation({ mutateAsync: vi.fn().mockResolvedValue({}) });
    const { user } = setup({ resetPwMut });

    await pickMenuItem(user, 'Alice Smith', 'Edit');
    await screen.findByRole('dialog');

    await user.type(screen.getByLabelText(/^new password$/i), 'BrandNew1!');
    await user.type(screen.getByLabelText(/confirm new password/i), 'BrandNew1!');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(resetPwMut.mutateAsync).toHaveBeenCalledWith({
      managerId: 'm1',
      payload: { password: 'BrandNew1!' },
    });
  });

  it('cannot submit an empty password from the edit dialog', async () => {
    const resetPwMut = makeMutation();
    const { user } = setup({ resetPwMut });

    await pickMenuItem(user, 'Alice Smith', 'Edit');
    await screen.findByRole('dialog');

    // Password is optional on edit, so the action stays disabled until one is typed.
    expect(screen.getByRole('button', { name: /update password/i })).toBeDisabled();
    expect(resetPwMut.mutateAsync).not.toHaveBeenCalled();
  });

  it('calls updateManagerStatus when Deactivate is clicked', async () => {
    const statusMut = makeMutation();
    const { user } = setup({ statusMut });

    await pickMenuItem(user, 'Alice Smith', 'Deactivate');

    expect(statusMut.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ managerId: 'm1', payload: { isActive: false } }),
    );
  });

  it('shows a persistent, row-scoped error when a status toggle fails (issue #43)', async () => {
    const statusMut = makeMutation({
      mutateAsync: vi.fn().mockRejectedValue(new Error('Manager has an active bus assignment')),
    });
    const { user } = setup({ statusMut });

    await pickMenuItem(user, 'Alice Smith', 'Deactivate');

    expect(await screen.findByText('Manager has an active bus assignment')).toBeInTheDocument();
  });

  it('keeps a failed toggle error visible until dismissed, independent of other rows', async () => {
    const statusMut = makeMutation({
      mutateAsync: vi.fn().mockRejectedValue(new Error('Network error')),
    });
    const { user } = setup({ statusMut });

    await pickMenuItem(user, 'Alice Smith', 'Deactivate');
    await screen.findByText('Network error');

    await user.click(screen.getByRole('button', { name: /dismiss error/i }));
    expect(screen.queryByText('Network error')).not.toBeInTheDocument();
  });

  it('clears a row\'s toggle error once that row is retried', async () => {
    const statusMut = makeMutation({
      mutateAsync: vi.fn()
        .mockRejectedValueOnce(new Error('Server unavailable'))
        .mockResolvedValueOnce({}),
    });
    const { user } = setup({ statusMut });

    await pickMenuItem(user, 'Alice Smith', 'Deactivate');
    await screen.findByText('Server unavailable');

    await pickMenuItem(user, 'Alice Smith', 'Deactivate');
    expect(screen.queryByText('Server unavailable')).not.toBeInTheDocument();
  });

  // Deleting is irreversible, so the button only unlocks once a manager has been
  // deactivated — MGR_A is active, MGR_B is not.
  describe('Delete manager', () => {
    const openDeleteMenu = async (user, name) => {
      await openMenu(user, name);
      return screen.findByRole('menuitem', { name: 'Delete' });
    };

    it('disables Delete for an active manager and enables it for a deactivated one', async () => {
      const { user } = setup();
      expect(await openDeleteMenu(user, 'Alice Smith')).toHaveAttribute('aria-disabled', 'true');
      await user.keyboard('{Escape}');
      expect(await openDeleteMenu(user, 'Bob Jones')).not.toHaveAttribute('aria-disabled', 'true');
    });

    it('explains why Delete is unavailable while the manager is active', async () => {
      const { user } = setup();
      expect(await openDeleteMenu(user, 'Alice Smith')).toHaveAttribute(
        'title',
        expect.stringMatching(/deactivate/i),
      );
    });

    it('does not delete immediately, it asks for confirmation first', async () => {
      const deleteMut = makeMutation();
      const { user } = setup({ deleteMut });

      await pickMenuItem(user, 'Bob Jones', 'Delete');

      expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
      expect(deleteMut.mutateAsync).not.toHaveBeenCalled();
    });

    it('deletes the manager once the confirmation is accepted', async () => {
      const deleteMut = makeMutation();
      const { user } = setup({ deleteMut });

      await pickMenuItem(user, 'Bob Jones', 'Delete');
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: /delete manager/i }));

      expect(deleteMut.mutateAsync).toHaveBeenCalledWith({ managerId: 'm2' });
    });

    it('does not delete when the confirmation is cancelled', async () => {
      const deleteMut = makeMutation();
      const { user } = setup({ deleteMut });

      await pickMenuItem(user, 'Bob Jones', 'Delete');
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: /cancel/i }));

      expect(deleteMut.mutateAsync).not.toHaveBeenCalled();
    });

    it('warns that the deletion cannot be undone', async () => {
      const { user } = setup();

      await pickMenuItem(user, 'Bob Jones', 'Delete');
      const dialog = await screen.findByRole('alertdialog');

      expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();
      // The vehicles must be described as surviving, not deleted alongside.
      expect(within(dialog).getByText(/unassigned/i)).toBeInTheDocument();
    });

    it('keeps the confirm dialog open and shows the error inline when delete fails (issue #43)', async () => {
      const deleteMut = makeMutation({
        mutateAsync: vi.fn().mockRejectedValue(new Error('Manager still owns a vehicle')),
      });
      const { user } = setup({ deleteMut });

      await pickMenuItem(user, 'Bob Jones', 'Delete');
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: /delete manager/i }));

      await screen.findByText('Manager still owns a vehicle');
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });
  });

  it('shows empty state when no managers exist', () => {
    setup({ rows: [] });
    expect(screen.getByText('No managers yet')).toBeInTheDocument();
  });

  it('navigates to that manager\'s Operations detail when View is clicked', async () => {
    const { user } = setup();
    const viewBtns = screen.getAllByRole('button', { name: /view/i });
    await user.click(viewBtns[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/operations?managerId=m1');
  });

  describe('offline (Offline & Caching Audit §7)', () => {
    function setOnline(value) {
      Object.defineProperty(navigator, 'onLine', { value, writable: true, configurable: true });
    }
    afterEach(() => setOnline(true));

    it('disables Add and every row action while offline, leaving View usable', async () => {
      setOnline(false);
      const { user } = setup();
      expect(screen.getByRole('button', { name: /add manager/i })).toBeDisabled();
      expect(screen.getAllByRole('button', { name: /view/i })[0]).not.toBeDisabled();

      await openMenu(user, 'Bob Jones');
      for (const name of ['Edit', 'Activate', 'Delete']) {
        expect(await screen.findByRole('menuitem', { name })).toHaveAttribute('aria-disabled', 'true');
      }
    });

    it('keeps the actions enabled when online', async () => {
      const { user } = setup();
      expect(screen.getByRole('button', { name: /add manager/i })).not.toBeDisabled();
      await openMenu(user, 'Alice Smith');
      expect(await screen.findByRole('menuitem', { name: 'Edit' })).not.toHaveAttribute('aria-disabled', 'true');
    });
  });
});
