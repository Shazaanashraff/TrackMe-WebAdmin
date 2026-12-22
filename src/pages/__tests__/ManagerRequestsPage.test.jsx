import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ManagerRequestsPage } from '../ManagerRequestsPage';

vi.mock('@/hooks/use-enrollment-requests', () => ({
  useEnrollmentRequests: vi.fn(),
  useApproveEnrollmentRequest: vi.fn(),
  useRejectEnrollmentRequest: vi.fn(),
  useRemoveEnrollment: vi.fn(),
}));
vi.mock('@/hooks/use-shuttles', () => ({
  useManagerShuttles: vi.fn(() => ({ data: { data: [] }, isLoading: false, error: null })),
}));

vi.mock('@/hooks/use-drivers', () => ({
  useManagerDrivers: vi.fn(),
}));

vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});

import {
  useEnrollmentRequests,
  useApproveEnrollmentRequest,
  useRejectEnrollmentRequest,
  useRemoveEnrollment,
} from '@/hooks/use-enrollment-requests';
import { useManagerDrivers } from '@/hooks/use-drivers';

const REQUESTS = [
  {
    _id: 'req-1',
    status: 'PENDING',
    requestedAt: '2026-08-07T09:00:00.000Z',
    organization: { _id: 'org-1', name: 'Ananda College', serviceType: 'SCHOOL' },
    passenger: {
      _id: 'u1',
      name: 'Nimal Fernando',
      email: 'nimal@t.com',
      contactPhone: '0771111111',
      organizationValues: { grade: '4' },
      organizationDetails: [{ key: 'grade', label: 'Grade', value: '4' }],
    },
    driver: { _id: 'd1', name: 'Kamal Perera', driverCode: 'DRV-4K7P-9XQ2' },
  },
  {
    _id: 'req-2',
    status: 'PENDING',
    requestedAt: '2026-08-07T10:00:00.000Z',
    organization: { _id: 'org-1', name: 'Ananda College', serviceType: 'SCHOOL' },
    passenger: { _id: 'u2', name: 'Sithara Jay', email: '' },
    driver: { _id: 'd1', name: 'Kamal Perera', driverCode: 'DRV-4K7P-9XQ2' },
  },
];

// Already riding. A rider of a NON-private driver lands here without ever having
// been pending, which is the whole reason the Enrolled tab exists.
const ENROLLED = [
  {
    _id: 'enr-1',
    status: 'ACTIVE',
    requestedAt: '2026-08-05T08:00:00.000Z',
    decidedAt: '2026-08-06T08:00:00.000Z',
    passenger: { _id: 'u9', name: 'Tharindu Silva', email: 'tharindu@t.com', riderCode: 'RID-77' },
    driver: { _id: 'd1', name: 'Kamal Perera', driverCode: 'DRV-4K7P-9XQ2' },
  },
];

// A managed profile (a child, an employee the account holder added) has no
// email or phone of its own — the manager still needs to know whose account it
// is, and someone to call about the request.
const MANAGED_REQUEST = {
  _id: 'req-3',
  status: 'PENDING',
  requestedAt: '2026-08-07T11:00:00.000Z',
  organization: { _id: 'org-1', name: 'Ananda College', serviceType: 'SCHOOL' },
  passenger: {
    _id: 'u3',
    name: 'Amaya Perera',
    riderCode: 'TMR-KH6L-Y9TP',
    email: '',
    relation: 'Daughter',
    isManagedProfile: true,
    organizationDetails: [{ key: 'grade', label: 'Grade', value: '4' }],
    account: { name: 'Shazaan Ashraff', email: 'shazaan@t.com', phoneNumber: '0771234567' },
  },
  driver: { _id: 'd1', name: 'Kamal Perera', driverCode: 'DRV-4K7P-9XQ2' },
};

function makeMutation(overrides = {}) {
  return { mutate: vi.fn(), isPending: false, ...overrides };
}

const DRIVERS = [
  { _id: 'd1', name: 'Kamal Perera', driverCode: 'DRV-4K7P-9XQ2', vehicle: { _id: 'v1', vehicleId: 'VEH-001', numberPlate: 'NB-1234' } },
  { _id: 'd2', name: 'Nimali Fernando', driverCode: 'DRV-8M2Q-1TZ5', vehicle: null },
];

function setup({
  requests = REQUESTS,
  approveMut,
  rejectMut,
  removeMut,
  isLoading = false,
  route = '/manager/requests',
  drivers = DRIVERS,
  driversLoading = false,
  driversError = null,
} = {}) {
  useEnrollmentRequests.mockReturnValue({
    data: { data: requests }, isLoading, error: null, refetch: vi.fn(), dataUpdatedAt: Date.now(),
  });
  useManagerDrivers.mockReturnValue({
    data: drivers ? { data: drivers } : undefined,
    isLoading: driversLoading,
    error: driversError,
    refetch: vi.fn(),
  });
  const approve = approveMut || makeMutation();
  const reject = rejectMut || makeMutation();
  const remove = removeMut || makeMutation();
  useApproveEnrollmentRequest.mockReturnValue(approve);
  useRejectEnrollmentRequest.mockReturnValue(reject);
  useRemoveEnrollment.mockReturnValue(remove);

  render(
    <MemoryRouter initialEntries={[route]}>
      <ManagerRequestsPage />
    </MemoryRouter>
  );
  return { approve, reject, remove };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ManagerRequestsPage', () => {
  it('lists each pending request with its passenger and driver', () => {
    setup();
    expect(screen.getByText('Nimal Fernando')).toBeInTheDocument();
    expect(screen.getByText('Sithara Jay')).toBeInTheDocument();
    expect(screen.getAllByText('Kamal Perera')).toHaveLength(2);
  });

  it('shows the passenger\'s own email under the passenger name', () => {
    setup();
    expect(screen.getByText('nimal@t.com')).toBeInTheDocument();
  });

  it('shows one Driver column and no separate Account or Driver ID columns', () => {
    setup();
    expect(screen.getByRole('columnheader', { name: /^driver$/i })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /driver id/i })).not.toBeInTheDocument();
  });

  it('labels each organization field instead of showing the raw key', () => {
    setup();
    expect(screen.getByText(/Grade:/)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    // The raw field key never reaches the manager.
    expect(screen.queryByText(/grade:/)).not.toBeInTheDocument();
  });

  it('falls back to the raw answers when a payload carries no labelled details', () => {
    setup({
      requests: [{
        ...REQUESTS[0],
        passenger: { ...REQUESTS[0].passenger, organizationDetails: undefined },
      }],
    });
    expect(screen.getByText(/grade:/)).toBeInTheDocument();
  });

  it('tells the manager what the queue is for when it is empty', () => {
    setup({ requests: [] });
    expect(screen.getByText('No pending requests')).toBeInTheDocument();
  });

  it('approves only after the decision is confirmed', async () => {
    const user = userEvent.setup();
    const { approve } = setup();

    await user.click(screen.getAllByRole('button', { name: /approve/i })[0]);
    // The dialog is a second chance, so nothing should have fired yet.
    expect(approve.mutate).not.toHaveBeenCalled();

    expect(screen.getByText(/Approve Nimal Fernando\?/)).toBeInTheDocument();

    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: /^approve$/i }));
    expect(approve.mutate).toHaveBeenCalledWith('req-1', expect.anything());
  });

  it('declines through the same confirmation, worded as a decline', async () => {
    const user = userEvent.setup();
    const { reject } = setup();

    await user.click(screen.getAllByRole('button', { name: /decline/i })[0]);
    expect(screen.getByText(/Decline Nimal Fernando\?/)).toBeInTheDocument();
    expect(screen.getByText(/can ask again later/i)).toBeInTheDocument();

    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: /^decline$/i }));
    expect(reject.mutate).toHaveBeenCalledWith('req-1', expect.anything());
  });

  it('disables the row actions while a decision is in flight', () => {
    setup({ approveMut: makeMutation({ isPending: true }) });
    screen.getAllByRole('button', { name: /approve/i }).forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  describe('a managed profile passenger', () => {
    it('identifies the rider profile by name and rider code', () => {
      setup({ requests: [MANAGED_REQUEST] });
      expect(screen.getByText('Amaya Perera')).toBeInTheDocument();
      expect(screen.getByText('TMR-KH6L-Y9TP')).toBeInTheDocument();
    });

    it('falls back to the owning account\'s email and phone under the passenger name', () => {
      setup({ requests: [MANAGED_REQUEST] });
      expect(screen.getByText('shazaan@t.com')).toBeInTheDocument();
      expect(screen.getByText('0771234567')).toBeInTheDocument();
    });

    it('names the account holder in the confirm dialog, not just the profile', async () => {
      const user = userEvent.setup();
      setup({ requests: [MANAGED_REQUEST] });

      await user.click(screen.getByRole('button', { name: /approve/i }));
      expect(screen.getByText(/Approve Amaya Perera \(account: shazaan@t\.com\)\?/)).toBeInTheDocument();
    });
  });

  // jsdom does no layout, so this only guards the classes. The measured check
  // is e2e/enrollment-tabs.spec.ts (issue #144).
  it('lets the tab row wrap and grow instead of scrolling', () => {
    setup();
    const tabList = screen.getByRole('tablist');
    expect(tabList).toHaveClass('flex-wrap', 'h-auto');
    expect(tabList.className).not.toMatch(/overflow-/);
  });

  describe('the enrolled roster', () => {
    it('defaults to the pending queue', () => {
      setup();
      expect(useEnrollmentRequests).toHaveBeenCalledWith('PENDING', '', '');
    });

    it('asks for the enrolled riders when the URL says so', () => {
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE' });
      expect(useEnrollmentRequests).toHaveBeenCalledWith('ACTIVE', '', '');
      expect(screen.getByText('Tharindu Silva')).toBeInTheDocument();
    });

    it('switches to the enrolled riders when the tab is clicked', async () => {
      const user = userEvent.setup();
      setup();

      await user.click(screen.getByRole('tab', { name: 'Enrolled' }));
      expect(useEnrollmentRequests).toHaveBeenLastCalledWith('ACTIVE', '', '');
    });

    it('narrows to one driver from the URL, and shows that in the picker', () => {
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE&driver=d1' });
      expect(useEnrollmentRequests).toHaveBeenCalledWith('ACTIVE', 'd1', '');
      // The picker states what is filtered, which is why the old
      // "Showing one driver" caption and "Show all drivers" button are gone.
      const picker = screen.getByRole('combobox', { name: /filter by driver or vehicle/i });
      expect(picker).toHaveTextContent('Kamal Perera');
      expect(picker).toHaveTextContent('NB-1234');
      expect(screen.queryByRole('button', { name: /show all drivers/i })).toBeNull();
    });

    it('lists each driver with their vehicle plate, and one without', async () => {
      const user = userEvent.setup();
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE' });

      await user.click(screen.getByRole('combobox', { name: /filter by driver or vehicle/i }));

      // A vehicle has exactly one driver, so a plate and a driver name select
      // the same roster. Both are on the option so it is findable either way.
      expect(await screen.findByRole('option', { name: /Kamal Perera · NB-1234/ })).toBeInTheDocument();
      // A driver with no vehicle still has students, so they stay selectable.
      expect(screen.getByRole('option', { name: /Nimali Fernando · No vehicle/ })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'All drivers' })).toBeInTheDocument();
    });

    it('refetches for the chosen driver and puts it in the URL', async () => {
      const user = userEvent.setup();
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE' });

      await user.click(screen.getByRole('combobox', { name: /filter by driver or vehicle/i }));
      await user.click(await screen.findByRole('option', { name: /Kamal Perera · NB-1234/ }));

      expect(useEnrollmentRequests).toHaveBeenLastCalledWith('ACTIVE', 'd1', '');
    });

    it('clears the filter when All drivers is chosen', async () => {
      const user = userEvent.setup();
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE&driver=d1' });

      await user.click(screen.getByRole('combobox', { name: /filter by driver or vehicle/i }));
      await user.click(await screen.findByRole('option', { name: 'All drivers' }));

      expect(useEnrollmentRequests).toHaveBeenLastCalledWith('ACTIVE', '', '');
    });

    it('disables the picker when the driver list fails, without losing the roster', () => {
      setup({
        requests: ENROLLED,
        route: '/manager/requests?status=ACTIVE',
        drivers: null,
        driversError: new Error('offline'),
      });

      expect(screen.getByRole('combobox', { name: /filter by driver or vehicle/i })).toBeDisabled();
      // The roster it was filtering is still readable.
      expect(screen.getByText('Tharindu Silva')).toBeInTheDocument();
    });

    it('offers no approve or decline on someone already enrolled', () => {
      setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE' });
      expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /decline/i })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /remove/i })).toBeInTheDocument();
    });

    it('removes a rider only after the removal is confirmed', async () => {
      const user = userEvent.setup();
      const { remove } = setup({ requests: ENROLLED, route: '/manager/requests?status=ACTIVE' });

      await user.click(screen.getByRole('button', { name: /remove/i }));
      expect(remove.mutate).not.toHaveBeenCalled();
      expect(screen.getByText(/Remove Tharindu Silva\?/)).toBeInTheDocument();

      const dialog = screen.getByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: /^remove$/i }));
      expect(remove.mutate).toHaveBeenCalledWith('enr-1', expect.anything());
    });

    it('says nobody is enrolled rather than reusing the pending empty state', () => {
      setup({ requests: [], route: '/manager/requests?status=ACTIVE' });
      expect(screen.getByText('Nobody is enrolled yet')).toBeInTheDocument();
    });

    it('falls back to a sane tab when the URL asks for a status that does not exist', () => {
      setup({ route: '/manager/requests?status=NONSENSE' });
      expect(useEnrollmentRequests).toHaveBeenCalledWith('PENDING', '', '');
    });
  });

  describe('offline', () => {
    function setOnline(value) {
      Object.defineProperty(navigator, 'onLine', { value, writable: true, configurable: true });
    }
    afterEach(() => setOnline(true));

    it('disables Approve and Decline while offline and never queues a decision', async () => {
      setOnline(false);
      const user = userEvent.setup();
      const { approve, reject } = setup();

      const approveBtn = screen.getAllByRole('button', { name: /approve/i })[0];
      const declineBtn = screen.getAllByRole('button', { name: /decline/i })[0];
      expect(approveBtn).toBeDisabled();
      expect(declineBtn).toBeDisabled();

      await user.click(approveBtn);
      expect(approve.mutate).not.toHaveBeenCalled();
      expect(reject.mutate).not.toHaveBeenCalled();
    });

    it('flags the pending queue as possibly out of date while offline', () => {
      setOnline(false);
      setup();
      expect(screen.getByText(/queue as of/i)).toBeInTheDocument();
    });

    it('leaves the actions enabled when online', () => {
      setup();
      expect(screen.getAllByRole('button', { name: /approve/i })[0]).not.toBeDisabled();
      expect(screen.queryByText(/queue as of/i)).toBeNull();
    });
  });
});
