import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ManagerAccountsPage } from '../ManagerAccountsPage';

vi.mock('@/hooks/use-drivers', () => ({
  useManagerDrivers: vi.fn(),
  useCreateDriver: vi.fn(),
  useUpdateDriver: vi.fn(),
  useDeleteDriver: vi.fn(),
  useResetDriverPassword: vi.fn(),
  useDriverPassword: vi.fn(),
}));
vi.mock('@/hooks/use-shuttles', () => ({
  useManagerShuttles: vi.fn(() => ({ data: { data: [] }, isLoading: false })),
}));

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigate,
}));

vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});


vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: vi.fn(() => true) }));

import { useManagerShuttles } from '@/hooks/use-shuttles';
import { useIsMobile } from '@/hooks/use-is-mobile';
vi.mock('@/hooks/use-is-mobile', () => ({ useIsMobile: vi.fn(() => false) }));
import { toast } from 'sonner';
import { useOnlineStatus } from '@/hooks/use-online-status';

import {
  useManagerDrivers,
  useCreateDriver,
  useUpdateDriver,
  useDeleteDriver,
  useResetDriverPassword,
  useDriverPassword,
} from '@/hooks/use-drivers';

const DRIVERS = [
  {
    _id: 'driver-1',
    driverCode: 'DRV-4K7P-9XQ2',
    name: 'Kamal Perera',
    email: 'kamal@t.com',
    organization: { _id: 'org-1', name: 'Royal College', serviceType: 'SCHOOL' },
    phoneNumber: '0771234567',
    isActive: true,
    setupComplete: true,
    vehicle: { _id: 'v1', vehicleId: 'BUS-1', numberPlate: 'AB-1234' },
  },
  {
    // A driver created without an email, signing in with the ID alone.
    _id: 'driver-2',
    driverCode: 'DRV-8H2N-5TRW',
    name: 'Sunil Silva',
    email: '',
    organization: null,
    phoneNumber: '',
    isActive: true,
    setupComplete: false,
    vehicle: null,
  },
];

function makeMutation(overrides = {}) {
  return { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false, ...overrides };
}

function defaultHooks({
  drivers = DRIVERS,
  shuttles = [],
  mobile = false,
  online = true,
  createMut,
  updateMut,
  viewPwMut,
} = {}) {
  useIsMobile.mockReturnValue(mobile);
  useManagerShuttles.mockReturnValue({ data: { data: shuttles } });
  useManagerDrivers.mockReturnValue({
    data: { data: drivers }, isLoading: false, error: null, refetch: vi.fn(),
  });
  useOnlineStatus.mockReturnValue(online);
  useCreateDriver.mockReturnValue(createMut || makeMutation());
  useUpdateDriver.mockReturnValue(updateMut || makeMutation());
  useDeleteDriver.mockReturnValue(makeMutation());
  useResetDriverPassword.mockReturnValue(makeMutation());
  useDriverPassword.mockReturnValue(viewPwMut || makeMutation());
}

function setup(opts) {
  defaultHooks(opts);
  const user = userEvent.setup();
  render(<MemoryRouter><ManagerAccountsPage /></MemoryRouter>);
  return { user };
}

const openForm = async (user) => user.click(screen.getByRole('button', { name: /add driver/i }));

describe('ManagerAccountsPage: driver directory', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows driver IDs and distinguishes legacy assignments', () => {
    setup();

    expect(screen.getByText('DRV-4K7P-9XQ2')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /View details for Kamal/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Assign vehicle for Sunil Silva' })).toHaveAttribute('href', '/manager/accounts?driver=driver-2');
    expect(screen.getAllByText('Migration required').length).toBeGreaterThan(0);
  });

  it('keeps the directory to the columns a manager scans, with no stat cards or card heading', () => {
    setup();

    expect(screen.queryByText('Total Drivers')).not.toBeInTheDocument();
    expect(screen.queryByText('Driver directory')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /email/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /^phone/i })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /driver id/i })).toBeInTheDocument();
  });

  it('links the current plate and missing vehicle to their respective services', () => {
    setup({ shuttles: [
      { _id: 's1', currentDriver: DRIVERS[0], currentVehicle: { numberPlate: 'NEW-1234' },
        organization: { name: 'New School' }, serviceType: 'SCHOOL' },
      { _id: 's2', currentDriver: DRIVERS[1], currentVehicle: null, serviceType: 'PUBLIC' },
    ] });
    expect(screen.getByRole('link', { name: 'View details for Kamal Perera' })).toHaveAttribute('href', '/manager/accounts?service=s1');
    expect(screen.getByRole('link', { name: 'View details for Sunil Silva' })).toHaveAttribute('href', '/manager/accounts?service=s2');
    expect(screen.getByText('New School')).toBeInTheDocument();
    expect(screen.getByText('Public')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'NEW-1234' })).toHaveAttribute('href', '/manager/accounts?service=s1');
    expect(screen.getByRole('link', { name: 'Needs vehicle' })).toHaveAttribute('href', '/manager/accounts?service=s2');
  });

  it('labels mobile fields and links the assigned plate', () => {
    setup({ mobile: true, drivers: [DRIVERS[0]], shuttles: [{
      _id: 's1', currentDriver: DRIVERS[0], currentVehicle: DRIVERS[0].vehicle,
      serviceType: 'SCHOOL', organization: DRIVERS[0].organization,
    }] });
    for (const label of ['Driver ID', 'Phone', 'Organization', 'Royal College']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'View details for Kamal Perera' })).toHaveClass('w-full');
    expect(screen.getByRole('link', { name: 'AB-1234' })).toHaveAttribute('href', '/manager/accounts?service=s1');
  });

  it('allows hiding Phone independently of Driver ID', async () => {
    const { user } = setup();
    expect(screen.getByText('0771234567')).toBeInTheDocument();
    for (const name of ['Driver ID', 'Phone']) {
      await user.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('columnheader', { name })).toHaveAttribute('aria-sort', 'ascending');
    }
    await user.click(screen.getByRole('button', { name: 'Columns' }));
    await user.click(screen.getByRole('checkbox', { name: 'Phone' }));
    expect(screen.queryByText('0771234567')).not.toBeInTheDocument();
    expect(screen.getByText('DRV-4K7P-9XQ2')).toBeInTheDocument();
  });

  it('names the empty state rather than leaving a blank cell', () => {
    setup({ drivers: [DRIVERS[1]] });

    expect(screen.getByText('DRV-8H2N-5TRW')).toBeInTheDocument();
    expect(screen.getAllByText(/Unassigned|Migration required/).length).toBeGreaterThan(0);
  });

  it('identifies the vehicle by its plate alone, not its internal ID', () => {
    setup();

    expect(screen.getByText('AB-1234')).toBeInTheDocument();
    expect(screen.queryByText(/BUS-1/)).not.toBeInTheDocument();
  });

  it('falls back to the vehicle ID when a record carries no plate', () => {
    const noPlate = { ...DRIVERS[0], vehicle: { _id: 'v9', vehicleId: 'BUS-9' } };
    setup({ drivers: [noPlate] });

    expect(screen.getByText('BUS-9')).toBeInTheDocument();
  });

  it('names the empty vehicle cell rather than leaving it blank', () => {
    setup({ drivers: [{ ...DRIVERS[0], vehicle: null }] });

    expect(screen.getAllByText('Unassigned')).toHaveLength(2);
  });
});

describe('ManagerAccountsPage: shuttle responsibilities', () => {
  it('keeps key controls and inline passwords out of the directory', () => {
    setup();
    expect(screen.queryByText(/service key|show key|show password/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Service')).not.toBeInTheDocument();
  });
});
describe('ManagerAccountsPage: disable driver confirmation (issue #50)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  const openRowMenu = (user, name = 'Kamal Perera') =>
    user.click(screen.getByRole('button', { name: `Actions for ${name}` }));

  it('warns before disabling instead of disabling on the click itself', async () => {
    const updateMut = makeMutation();
    const { user } = setup({ updateMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /disable driver/i }));

    expect(updateMut.mutateAsync).not.toHaveBeenCalled();
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('disables nothing when the manager backs out', async () => {
    const updateMut = makeMutation();
    const { user } = setup({ updateMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /disable driver/i }));
    await user.click(await screen.findByRole('button', { name: /cancel/i }));

    expect(updateMut.mutateAsync).not.toHaveBeenCalled();
  });

  it('disables once the warning is confirmed', async () => {
    const updateMut = makeMutation();
    const { user } = setup({ updateMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /disable driver/i }));
    await user.click(await screen.findByRole('button', { name: /disable driver/i }));

    expect(updateMut.mutateAsync).toHaveBeenCalledWith({
      driverId: 'driver-1',
      payload: { isActive: false },
    });
  });

  it('enables an already-disabled driver immediately, with no confirmation', async () => {
    const updateMut = makeMutation();
    const disabledDriver = { ...DRIVERS[0], isActive: false };
    const { user } = setup({ drivers: [disabledDriver], updateMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /enable driver/i }));

    expect(updateMut.mutateAsync).toHaveBeenCalledWith({
      driverId: 'driver-1',
      payload: { isActive: true },
    });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('ManagerAccountsPage: unassigned driver onboarding', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('creates a driver without taking a vehicle from anyone', async () => {
    const createMut = makeMutation({ mutateAsync: vi.fn().mockResolvedValue({
      data: { _id: 'new-1', name: 'Nimal', driverCode: 'DRV-1111-2222' },
    }) });
    const { user } = setup({ createMut });
    await openForm(user);
    expect(screen.queryByRole('combobox', { name: /^Vehicle$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /vehicles page/i })).toHaveAttribute('href', '/manager/vehicles');
    await user.type(screen.getByLabelText(/Full name/i), 'Nimal');
    await user.type(screen.getByLabelText(/^Password$/i), 'DriverPass1!');
    await user.click(screen.getByRole('button', { name: /create driver/i }));
    expect(createMut.mutateAsync).toHaveBeenCalledWith({
      name: 'Nimal', password: 'DriverPass1!',
    });
    expect(await screen.findByText('DRV-1111-2222')).toBeInTheDocument();
  });

  it('leaves passenger enrollment policy on the shuttle', async () => {
    const { user } = setup();
    await openForm(user);
    expect(screen.getByText(/set passenger enrollment/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/private driver/i)).not.toBeInTheDocument();
  });

  it('validates the driver name, phone, email and password', async () => {
    const createMut = makeMutation();
    const { user } = setup({ createMut });
    await openForm(user);
    await user.click(screen.getByRole('button', { name: /create driver/i }));
    expect(await screen.findByText(/full name is required/i)).toBeInTheDocument();
    expect(createMut.mutateAsync).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Full name/i), 'Nimal');
    await user.type(screen.getByLabelText(/^Password$/i), 'short');
    await user.type(screen.getByLabelText(/Phone number/i), '07712');
    await user.type(screen.getByLabelText(/Email \(optional\)/i), 'invalid');
    await user.click(screen.getByRole('button', { name: /create driver/i }));
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(createMut.mutateAsync).not.toHaveBeenCalled();
  });

});

describe('ManagerAccountsPage: viewing a driver password', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  const openRowMenu = (user, name = 'Kamal Perera') =>
    user.click(screen.getByRole('button', { name: `Actions for ${name}` }));

  const viewing = (password = 'DriverPass1!') => makeMutation({
    mutateAsync: vi.fn().mockResolvedValue({ data: { password } }),
  });

  const openDialog = async (viewPwMut) => {
    const { user } = setup({ viewPwMut });
    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /view password/i }));
    return user;
  };

  it('fetches only when asked, never with the directory', async () => {
    const viewPwMut = viewing();
    const { user } = setup({ viewPwMut });

    // Rendering the list must not pull credentials for every row.
    expect(viewPwMut.mutateAsync).not.toHaveBeenCalled();

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /view password/i }));

    expect(viewPwMut.mutateAsync).toHaveBeenCalledWith({ driverId: 'driver-1' });
  });

  it('shows the password with the sign-in ID it goes with', async () => {
    await openDialog(viewing('Secret123!'));

    expect(await screen.findByTestId('driver-password-value')).toHaveTextContent('Secret123!');
    // The ID is the half managers otherwise mistake for the enrollment key.
    // Scoped to the dialog: it also appears in the row behind it.
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('DRV-4K7P-9XQ2')).toBeInTheDocument();
  });

  it('tells the manager the view was recorded', async () => {
    await openDialog(viewing());

    expect(await screen.findByText(/recorded against your account/i)).toBeInTheDocument();
  });

  it('explains a driver with nothing stored instead of showing a blank', async () => {
    const viewPwMut = makeMutation({
      mutateAsync: vi.fn().mockRejectedValue({ code: 'PASSWORD_NOT_RECOVERABLE' }),
    });
    const { user } = setup({ viewPwMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /view password/i }));

    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/reset it to set a new one/i));
    expect(screen.queryByTestId('driver-password-value')).not.toBeInTheDocument();
  });

  it('says so when the server has the feature switched off', async () => {
    const viewPwMut = makeMutation({
      mutateAsync: vi.fn().mockRejectedValue({ code: 'PASSWORD_RECOVERY_DISABLED' }),
    });
    const { user } = setup({ viewPwMut });

    await openRowMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: /view password/i }));

    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/switched off/i));
  });

  it('drops the password from state once the dialog closes', async () => {
    const user = await openDialog(viewing('Secret123!'));
    expect(await screen.findByTestId('driver-password-value')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /done/i }));

    expect(screen.queryByTestId('driver-password-value')).not.toBeInTheDocument();
  });
});

describe('ManagerAccountsPage: editing a driver', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows the organization read-only, from the vehicle, and never sends one', async () => {
    const updateMut = makeMutation();
    const { user } = setup({ updateMut });

    await user.click(screen.getByRole('button', { name: 'Actions for Kamal Perera' }));
    await user.click(await screen.findByRole('menuitem', { name: /edit driver/i }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByRole('combobox', { name: /organization/i })).toBeNull();
    expect(within(dialog).getByText(/Royal College \(School\)/)).toBeInTheDocument();
    expect(within(dialog).getByText(/changed on the Vehicles page/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /save driver/i }));
    expect(updateMut.mutateAsync).toHaveBeenCalledTimes(1);
    expect(updateMut.mutateAsync.mock.calls[0][0].payload).not.toHaveProperty('organizationId');
  });
});
