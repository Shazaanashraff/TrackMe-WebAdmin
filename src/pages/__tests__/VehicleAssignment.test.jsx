import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { VehicleAssignment } from '../VehicleAssignment';

const assign = vi.hoisted(() => vi.fn().mockResolvedValue({ success: true }));
const first = { _id: 's1', name: 'Morning', status: 'ACTIVE', assignmentVersion: 4,
  currentVehicle: { _id: 'v1', numberPlate: 'ABC-1111' },
  currentDriver: { _id: 'd1', name: 'First driver' }, ready: true, riderCount: 2 };
const second = { _id: 's2', name: 'Afternoon', status: 'ACTIVE', assignmentVersion: 7,
  currentVehicle: { _id: 'v2', numberPlate: 'ABC-2222' },
  currentDriver: { _id: 'd2', name: 'Second driver' }, ready: true, riderCount: 0, pendingCount: 0 };
let enabled = true;
let fleet = [];

vi.mock('@/hooks/use-shuttles', () => ({
  useManagerShuttles: () => ({ data: { data: [first, second], assignmentEnabled: enabled }, isLoading: false, refetch: vi.fn() }),
  useUpdateShuttle: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignShuttle: () => ({ mutateAsync: assign, isPending: false }),
  useShuttleEnrollmentKey: () => ({ data: undefined, isError: false }),
  useRotateShuttleKey: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevertShuttleKey: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/use-vehicles', () => ({
  useManagerVehicles: () => ({ data: { data: [
    { _id: 'spare', numberPlate: 'ABC-3333', maintenanceStatus: 'ACTIVE' },
    { _id: 'legacy', numberPlate: 'TST-0004', driverId: { _id: 'old' }, maintenanceStatus: 'ACTIVE' },
    { _id: 'v1', vehicleId: 'BUS-1', numberPlate: 'ABC-1111', isActive: true, maintenanceStatus: 'ACTIVE' },
    { _id: 'v2', vehicleId: 'BUS-2', numberPlate: 'ABC-2222', isActive: true, maintenanceStatus: 'ACTIVE' },
  ] }, refetch: vi.fn() }),
  useManagerAssignableRoutes: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-drivers', () => ({
  useManagerDrivers: () => ({ data: { data: [
    { _id: 'free', name: 'Available driver', isActive: true },
    { _id: 'old', name: 'Legacy driver', isActive: true },
    { _id: 'd1', name: 'First driver', isActive: true },
    { _id: 'd2', name: 'Second driver', isActive: true },
  ] }, refetch: vi.fn() }),
  useOrganizations: () => ({ data: { data: [] } }),
}));
vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/use-tracking', () => ({ useManagerFleetLive: () => ({ data: { data: fleet } }) }));
vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});

describe('VehicleAssignment', () => {
  it('keeps both filtered passenger links visible even for empty services', () => {
    render(<MemoryRouter initialEntries={['/manager/vehicles?service=s2']}><VehicleAssignment /></MemoryRouter>);
    expect(screen.getByRole('dialog', { name: 'ABC-2222' })).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /View passengers/ })).toHaveAttribute('href', '/manager/requests?status=ACTIVE&shuttle=s2');
    expect(screen.getByRole('link', { name: /Review requests/ })).toHaveAttribute('href', '/manager/requests?status=PENDING&shuttle=s2');
  });

  it('shows the affected shuttle and sends both assignment versions for an occupied move', async () => {
    enabled = true;
    assign.mockClear();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/manager/vehicles?vehicle=v1']}><VehicleAssignment /></MemoryRouter>);
    await user.click(screen.getAllByRole('button', { name: 'Change assignment' })[0]);
    await user.selectOptions(screen.getByLabelText('Driver'), 'd2');
    expect(screen.getByText(/Swap with Afternoon/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review change' }));
    await user.click(screen.getByRole('button', { name: 'Confirm swap' }));
    expect(assign).toHaveBeenCalledWith({ shuttleId: 's1', payload: {
      vehicleId: 'v1', driverId: 'd2', expectedVersions: { s1: 4, s2: 7 },
      reason: 'Manager swap', swap: true,
    } });
  });

  it('keeps assignment actions disabled until the production feature gate opens', () => {
    enabled = false;
    render(<MemoryRouter initialEntries={['/manager/vehicles?vehicle=v1']}><VehicleAssignment /></MemoryRouter>);
    expect(screen.getAllByRole('button', { name: 'Change assignment' })[0]).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Show key' })).not.toBeInTheDocument();
  });

  it('opens the current service from an assigned vehicle link and blocks a live change', async () => {
    enabled = true;
    fleet = [{ vehicleId: 'BUS-1', live: true }];
    render(<MemoryRouter initialEntries={['/manager/vehicles?vehicle=v1']}><VehicleAssignment /></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Change assignment' }));
    expect(screen.getByRole('heading', { name: 'Change Morning' })).toBeInTheDocument();
    expect(screen.getByText(/End the journey before changing its assignment/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review change' })).toBeDisabled();
    fleet = [];
  });
});

it('blocks both sides of a legacy pairing even with existing shuttles', async () => {
  enabled = true;
  fleet = [];
  render(<MemoryRouter initialEntries={['/manager/vehicles?vehicle=legacy']}><VehicleAssignment /></MemoryRouter>);
  expect(screen.getByRole('option', { name: /TST-0004.*Migration required/ })).toBeDisabled();
  expect(screen.getByRole('option', { name: /Legacy driver.*Migration required/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Review change' })).toBeDisabled();
});

it('pairs a spare vehicle with a driver and sets the enrollment policy', async () => {
  enabled = true;
  const user = userEvent.setup();
  assign.mockClear();
  render(<MemoryRouter initialEntries={['/manager/vehicles?vehicle=spare']}><VehicleAssignment /></MemoryRouter>);
  await user.selectOptions(screen.getByLabelText('Driver'), 'free');
  await user.selectOptions(screen.getByLabelText('Passenger enrollment'), 'APPROVAL');
  await user.click(screen.getByRole('button', { name: 'Review change' }));
  await user.click(screen.getByRole('button', { name: 'Apply change' }));
  expect(assign).toHaveBeenCalledWith({ shuttleId: undefined, payload: {
    vehicleId: 'spare', driverId: 'free', expectedVersions: {}, enrollmentMode: 'APPROVAL',
    reason: 'Manager assignment change',
  } });
});
