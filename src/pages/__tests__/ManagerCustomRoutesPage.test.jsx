import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ManagerCustomRoutesPage, routeStateLabel } from '../ManagerCustomRoutesPage';

vi.mock('@/hooks/use-custom-routes', () => ({
  useCustomRoutes: vi.fn(),
  useCustomRoute: vi.fn(),
  useConfirmCustomRoute: vi.fn(),
  useRecordMoreRides: vi.fn(),
  useReRecordCustomRoute: vi.fn(),
}));

// The modal has its own tests; here it only needs to show what the page hands it.
vi.mock('@/components/CustomRoutePreviewModal', () => ({
  CustomRoutePreviewModal: ({ open, route, onConfirm, onRecordMore }) => (open ? (
    <div role="dialog" data-testid="review-modal">
      <span>{route?.routeId}</span>
      <span data-testid="review-journey">{route?.journey || ''}</span>
      <button type="button" onClick={() => onConfirm({ routeId: route.routeId, routeName: 'Run' })}>do-confirm</button>
      <button type="button" onClick={() => onRecordMore({ routeId: route.routeId, extraRuns: 2 })}>do-more</button>
    </div>
  ) : null),
}));

vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: () => true }));
vi.mock('sonner', () => {
  // toast.success / toast.error land on the same spy, so tests can assert the message.
  const toast = vi.fn();
  toast.success = (...args) => toast(...args);
  toast.error = (...args) => toast(...args);
  return { toast };
});

import {
  useCustomRoutes, useCustomRoute, useConfirmCustomRoute, useRecordMoreRides, useReRecordCustomRoute,
} from '@/hooks/use-custom-routes';

const ROUTES = [
  {
    routeId: 'CUST-1', routeName: 'Recording…', status: 'RECORDING', acceptedRuns: 2, requiredRuns: 5,
    distance: 0, vehicle: { vehicleName: 'Shuttle A' }, driver: { name: 'Kamal' },
  },
  {
    routeId: 'CUST-2', routeName: 'Recording…', status: 'PENDING_REVIEW', acceptedRuns: 5, requiredRuns: 5,
    distance: 4.2, warning: 'RUNS_DISAGREE', vehicle: { vehicleName: 'Shuttle B' }, driver: { name: 'Nimal' },
  },
  {
    routeId: 'CUST-3', routeName: 'Greenfield School Run', status: 'ACTIVE', acceptedRuns: 5, requiredRuns: 5,
    distance: 3.1, vehicle: { vehicleName: 'Shuttle C' }, driver: null,
  },
];

const mutation = (extra = {}) => ({ mutate: vi.fn(), isPending: false, ...extra });
let confirm; let recordMore; let reRecord;

function setup({ routes = ROUTES, isLoading = false, error = null } = {}) {
  useCustomRoutes.mockReturnValue({ data: { data: routes }, isLoading, error, refetch: vi.fn() });
  useCustomRoute.mockReturnValue({ data: { data: { routeId: 'CUST-2' } }, isLoading: false, error: null });
  confirm = mutation();
  recordMore = mutation();
  reRecord = mutation();
  useConfirmCustomRoute.mockReturnValue(confirm);
  useRecordMoreRides.mockReturnValue(recordMore);
  useReRecordCustomRoute.mockReturnValue(reRecord);
  return render(<ManagerCustomRoutesPage />);
}

describe('routeStateLabel', () => {
  it('counts the ride the driver is on, never past the total', () => {
    expect(routeStateLabel({ status: 'RECORDING', acceptedRuns: 0, requiredRuns: 5 })).toBe('Recording · ride 1 of 5');
    expect(routeStateLabel({ status: 'RECORDING', acceptedRuns: 2, requiredRuns: 5 })).toBe('Recording · ride 3 of 5');
    expect(routeStateLabel({ status: 'RECORDING', acceptedRuns: 5, requiredRuns: 5 })).toBe('Recording · ride 5 of 5');
  });

  it('keeps a live route that is being re-recorded marked as live', () => {
    expect(routeStateLabel({
      status: 'RECORDING', acceptedRuns: 1, requiredRuns: 5, hasLiveLine: true, routeName: 'Morning run',
    })).toBe('Live · re-recording ride 2 of 5');
  });

  it('names the other two states', () => {
    expect(routeStateLabel({ status: 'PENDING_REVIEW' })).toBe('Ready to review');
    expect(routeStateLabel({ status: 'ACTIVE' })).toBe('Live');
  });
});

describe('ManagerCustomRoutesPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists each custom route with its status and ride count', () => {
    setup();
    expect(screen.getByText('Recording · ride 3 of 5')).toBeTruthy();
    expect(screen.getByText('Ready to review')).toBeTruthy();
    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('2 of 5')).toBeTruthy();
    expect(screen.getByText('Greenfield School Run')).toBeTruthy();
    expect(screen.getByText('Shuttle A')).toBeTruthy();
  });

  it('does not show a placeholder name as if it were a real one', () => {
    setup();
    expect(screen.queryByText('Recording…')).toBeNull();
    expect(screen.getAllByText('Not named yet')).toHaveLength(2);
  });

  it('flags a route whose rides differed', () => {
    setup();
    expect(screen.getByText('Rides differ')).toBeTruthy();
  });

  it('offers Review only on a route that is ready, and Re-record only on a live one', () => {
    setup();
    expect(screen.getAllByRole('button', { name: 'Review' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Re-record' })).toHaveLength(1);
  });

  it('shows the empty state when there are none', () => {
    setup({ routes: [] });
    expect(screen.getByText('No custom routes yet')).toBeTruthy();
  });

  it('opens the review for the chosen route and confirms through the hook', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByTestId('review-modal')).toBeTruthy();
    await user.click(screen.getByText('do-confirm'));
    expect(confirm.mutate).toHaveBeenCalledTimes(1);
    expect(confirm.mutate.mock.calls[0][0]).toEqual({ routeId: 'CUST-2', routeName: 'Run' });
  });

  it('closes the review after a successful confirm', async () => {
    const user = userEvent.setup();
    setup();
    confirm.mutate.mockImplementation((_payload, opts) => opts.onSuccess());
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(screen.getByText('do-confirm'));
    expect(screen.queryByTestId('review-modal')).toBeNull();
  });

  it('keeps the review open and shows nothing lost when the confirm fails', async () => {
    const user = userEvent.setup();
    setup();
    confirm.mutate.mockImplementation((_payload, opts) => opts.onError(new Error('already confirmed')));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(screen.getByText('do-confirm'));
    expect(screen.getByTestId('review-modal')).toBeTruthy();
  });

  it('asks for more rides through the hook', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(screen.getByText('do-more'));
    expect(recordMore.mutate.mock.calls[0][0]).toEqual({ routeId: 'CUST-2', extraRuns: 2 });
  });

  it('confirms before re-recording, and says the live route stays up', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Re-record' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText(/stays live for riders/i)).toBeTruthy();
    expect(reRecord.mutate).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: /start re-recording/i }));
    expect(reRecord.mutate.mock.calls[0][0]).toBe('CUST-3');
  });
});

describe('ManagerCustomRoutesPage, pickup and drop', () => {
  beforeEach(() => vi.clearAllMocks());

  const PAIRED = [
    { ...ROUTES[2], routeId: 'CUST-P', direction: 'PICKUP', pairedRouteId: 'CUST-D', routeName: 'Morning run' },
    { ...ROUTES[2], routeId: 'CUST-D', direction: 'DROP', pairedRouteId: 'CUST-P', routeName: 'Afternoon run' },
  ];

  it('labels both journeys of a shuttle', () => {
    setup({ routes: PAIRED });
    const labels = screen.getAllByTestId('route-journey').map((el) => el.textContent);
    expect(labels).toContain('Pickup');
    expect(labels).toContain('Drop');
  });

  it('adds no label for a vehicle with a single route', () => {
    setup({ routes: [{ ...ROUTES[2], direction: 'PICKUP', pairedRouteId: '' }] });
    expect(screen.queryByTestId('route-journey')).toBeNull();
  });

  it('tells the review dialog which journey the manager is confirming', async () => {
    const user = userEvent.setup();
    setup({ routes: [{ ...ROUTES[1], routeId: 'CUST-2', direction: 'DROP', pairedRouteId: 'CUST-1' }] });
    await user.click(screen.getAllByRole('button', { name: 'Review' })[0]);
    expect(screen.getByTestId('review-journey').textContent).toBe('Drop');
  });
});
