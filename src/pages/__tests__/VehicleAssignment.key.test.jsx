import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { VehicleAssignment } from '../VehicleAssignment';

// The enrollment key's buttons in the shared service dialog (ShuttleKey in
// VehicleAssignment.jsx): Show/Hide, Copy, Replace key and Restore previous
// key. The key query only runs once the manager asks to see the key, so the
// mock returns data only when the hook is called with enabled = true.

const KEY = 'TMD-AAAA-BBBB-CCCC';
const service = { _id: 's1', name: 'Morning', status: 'ACTIVE', assignmentVersion: 1, ready: true,
  currentVehicle: { _id: 'v1', numberPlate: 'ABC-1111' },
  currentDriver: { _id: 'd1', name: 'First driver' }, riderCount: 2, pendingCount: 0 };

const keyState = vi.hoisted(() => ({ canRevert: false, enabledCalls: [] }));
const rotate = vi.hoisted(() => vi.fn());
const revert = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/use-shuttles', () => ({
  useManagerShuttles: () => ({ data: { data: [service], assignmentEnabled: true }, refetch: vi.fn() }),
  useUpdateShuttle: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignShuttle: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useShuttleEnrollmentKey: (shuttleId, enabled) => {
    keyState.enabledCalls.push([shuttleId, enabled]);
    return enabled
      ? { data: { data: { enrollmentKey: KEY, canRevert: keyState.canRevert } }, isError: false }
      : { data: undefined, isError: false };
  },
  useRotateShuttleKey: () => ({ mutateAsync: rotate, isPending: false }),
  useRevertShuttleKey: () => ({ mutateAsync: revert, isPending: false }),
}));
vi.mock('@/hooks/use-vehicles', () => ({
  useManagerVehicles: () => ({ data: { data: [
    { _id: 'v1', vehicleId: 'BUS-1', numberPlate: 'ABC-1111', isActive: true, maintenanceStatus: 'ACTIVE' },
  ] }, refetch: vi.fn() }),
  useManagerAssignableRoutes: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-drivers', () => ({
  useManagerDrivers: () => ({ data: { data: [{ _id: 'd1', name: 'First driver', isActive: true }] }, refetch: vi.fn() }),
  useOrganizations: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/use-tracking', () => ({ useManagerFleetLive: () => ({ data: { data: [] } }) }));
vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});

function renderDialog() {
  render(
    <MemoryRouter initialEntries={['/manager/vehicles?service=s1']}>
      <VehicleAssignment />
    </MemoryRouter>
  );
  return screen.getByRole('dialog', { name: 'ABC-1111' });
}

beforeEach(() => {
  keyState.canRevert = false;
  keyState.enabledCalls = [];
  rotate.mockReset().mockResolvedValue({ success: true });
  revert.mockReset().mockResolvedValue({ success: true });
  vi.mocked(toast).mockClear();
});

describe('VehicleAssignment enrollment key buttons', () => {
  it('keeps the key hidden, and unfetched, until Show key is pressed; Hide key hides it again', async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();

    expect(within(dialog).queryByText(KEY)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Replace key' })).not.toBeInTheDocument();
    expect(keyState.enabledCalls.every(([, enabled]) => enabled === false)).toBe(true);

    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));
    expect(within(dialog).getByText(KEY)).toBeInTheDocument();
    expect(keyState.enabledCalls.at(-1)).toEqual(['s1', true]);

    await user.click(within(dialog).getByRole('button', { name: 'Hide key' }));
    expect(within(dialog).queryByText(KEY)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Show key' })).toBeInTheDocument();
  });

  it('Copy puts the key on the clipboard and says so', async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));
    // userEvent.setup() installs its own clipboard stub; spy on it after setup.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');

    await user.click(within(dialog).getByRole('button', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledWith(KEY);
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Key copied'));
  });

  it('Replace key asks first, and only replaces the key once confirmed', async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));

    await user.click(within(dialog).getByRole('button', { name: 'Replace key' }));
    const confirm = await screen.findByRole('alertdialog', { name: "Replace Morning's enrollment key?" });
    expect(rotate).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'Replace key' }));

    expect(rotate).toHaveBeenCalledWith('s1');
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Key replaced'));
  });

  it('cancelling the Replace key confirmation leaves the key alone', async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));
    await user.click(within(dialog).getByRole('button', { name: 'Replace key' }));
    const confirm = await screen.findByRole('alertdialog');

    await user.click(within(confirm).getByRole('button', { name: /cancel/i }));

    expect(rotate).not.toHaveBeenCalled();
  });

  it('hides Restore previous key when the server says there is no previous key', async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));
    expect(within(dialog).queryByRole('button', { name: 'Restore previous key' })).not.toBeInTheDocument();
  });

  it('Restore previous key restores the old key, and shows the error if it fails', async () => {
    keyState.canRevert = true;
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Show key' }));

    await user.click(within(dialog).getByRole('button', { name: 'Restore previous key' }));
    expect(revert).toHaveBeenCalledWith('s1');
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Previous key restored'));

    revert.mockRejectedValueOnce(new Error('The previous key has expired'));
    await user.click(within(dialog).getByRole('button', { name: 'Restore previous key' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('The previous key has expired'));
  });
});
