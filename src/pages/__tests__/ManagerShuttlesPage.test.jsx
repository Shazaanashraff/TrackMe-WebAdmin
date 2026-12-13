import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ManagerShuttlesPage } from '../ManagerShuttlesPage';

const assign = vi.hoisted(() => vi.fn().mockResolvedValue({ success: true }));
const first = { _id: 's1', name: 'Morning', status: 'ACTIVE', assignmentVersion: 4,
  currentVehicle: { _id: 'v1', numberPlate: 'ABC-1111' },
  currentDriver: { _id: 'd1', name: 'First driver' }, ready: true, riderCount: 2 };
const second = { _id: 's2', name: 'Afternoon', status: 'ACTIVE', assignmentVersion: 7,
  currentVehicle: { _id: 'v2', numberPlate: 'ABC-2222' },
  currentDriver: { _id: 'd2', name: 'Second driver' }, ready: true, riderCount: 1 };
let enabled = true;
let fleet = [];

vi.mock('@/hooks/use-shuttles', () => ({
  useManagerShuttles: () => ({ data: { data: [first, second], assignmentEnabled: enabled }, isLoading: false, refetch: vi.fn() }),
  useCreateShuttle: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateShuttle: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignShuttle: () => ({ mutateAsync: assign, isPending: false }),
  useShuttleEnrollmentKey: () => ({ data: undefined, isError: false }),
  useRotateShuttleKey: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevertShuttleKey: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/use-vehicles', () => ({
  useManagerVehicles: () => ({ data: { data: [
    { _id: 'v1', vehicleId: 'BUS-1', numberPlate: 'ABC-1111', isActive: true, maintenanceStatus: 'ACTIVE' },
    { _id: 'v2', vehicleId: 'BUS-2', numberPlate: 'ABC-2222', isActive: true, maintenanceStatus: 'ACTIVE' },
  ] }, refetch: vi.fn() }),
  useManagerAssignableRoutes: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-drivers', () => ({
  useManagerDrivers: () => ({ data: { data: [
    { _id: 'd1', name: 'First driver', isActive: true },
    { _id: 'd2', name: 'Second driver', isActive: true },
  ] }, refetch: vi.fn() }),
  useOrganizations: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/use-tracking', () => ({ useManagerFleetLive: () => ({ data: { data: fleet } }) }));
vi.mock('sonner', () => ({ toast: vi.fn() }));

describe('ManagerShuttlesPage', () => {
  it('shows the affected shuttle and sends both assignment versions for an occupied move', async () => {
    enabled = true;
    assign.mockClear();
    const user = userEvent.setup();
    render(<MemoryRouter><ManagerShuttlesPage /></MemoryRouter>);
    await user.click(screen.getAllByRole('button', { name: 'Change assignment' })[0]);
    await user.selectOptions(screen.getByLabelText('Driver'), 'd2');
    expect(screen.getByText(/also unassigns Afternoon/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review change' }));
    await user.click(screen.getByRole('button', { name: 'Apply change' }));
    expect(assign).toHaveBeenCalledWith({ shuttleId: 's1', payload: {
      vehicleId: 'v1', driverId: 'd2', expectedVersions: { s1: 4, s2: 7 },
      reason: 'Manager assignment change',
    } });
  });

  it('keeps assignment actions disabled until the production feature gate opens', () => {
    enabled = false;
    render(<MemoryRouter><ManagerShuttlesPage /></MemoryRouter>);
    expect(screen.getAllByRole('button', { name: 'Change assignment' })[0]).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add shuttle' })).toBeDisabled();
  });

  it('opens the current service from an assigned vehicle link and blocks a live change', () => {
    enabled = true;
    fleet = [{ vehicleId: 'BUS-1', live: true }];
    render(<MemoryRouter initialEntries={['/manager/shuttles?vehicle=v1']}><ManagerShuttlesPage /></MemoryRouter>);
    expect(screen.getByRole('dialog', { name: 'Change assignment' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Change Morning' })).toBeInTheDocument();
    expect(screen.getByText(/End the journey before changing its assignment/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review change' })).toBeDisabled();
    fleet = [];
  });
});
