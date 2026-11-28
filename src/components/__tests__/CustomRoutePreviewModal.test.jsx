import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent, act } from '@testing-library/react';

// A stand-in Leaflet map, so a test can see whether the modal re-fits the view.
const fakeMap = vi.hoisted(() => ({ invalidateSize: vi.fn(), fitBounds: vi.fn() }));

// Each Polyline renders a marker element carrying its weight and colour, so a test
// can see what is on the map right now (not what was drawn on earlier renders).
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="map-container">{children}</div>,
  TileLayer: () => null,
  Polyline: (props) => <div data-testid="polyline" data-weight={props.weight} data-color={props.color} />,
  Marker: () => <div data-testid="marker" />,
  useMap: () => fakeMap,
}));

vi.mock('leaflet', () => ({
  default: { Icon: class Icon {} },
  Icon: class Icon {},
}));

import { CustomRoutePreviewModal } from '../CustomRoutePreviewModal';

// `_p~iF~ps|U_ulLnnqC` is the standard encoded-polyline example (two points).
const LINE = '_p~iF~ps|U_ulLnnqC';

const ROUTE = {
  routeId: 'CUST-AB12-0F3C9D',
  routeName: 'Recording…',
  source: 'Recording…',
  destination: 'Recording…',
  fare: 0,
  distance: 4.2,
  estimatedTime: 26,
  confidence: 0.97,
  warning: '',
  acceptedRuns: 5,
  status: 'PENDING_REVIEW',
  pathPolyline: LINE,
  stops: [
    { stopName: 'School gate', order: 1, lat: 6.9271, lng: 79.8612 },
    { stopName: 'Stop 2', order: 2, lat: 6.93, lng: 79.87 },
  ],
  runs: [
    { runNumber: 1, pathPolyline: LINE },
    { runNumber: 2, pathPolyline: LINE },
  ],
};

function setup(props = {}) {
  const defaults = {
    open: true,
    route: ROUTE,
    saving: false,
    loading: false,
    error: '',
    onClose: vi.fn(),
    onConfirm: vi.fn(),
    onRecordMore: vi.fn(),
  };
  const merged = { ...defaults, ...props };
  render(<CustomRoutePreviewModal {...merged} />);
  return merged;
}

const dialog = () => screen.getByRole('dialog');

describe('CustomRoutePreviewModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const lines = () => within(dialog()).queryAllByTestId('polyline').map((el) => ({
    weight: Number(el.dataset.weight),
    color: el.dataset.color,
  }));

  it('shows the title and the route facts', () => {
    setup();
    expect(within(dialog()).getByText('Review recorded route')).toBeTruthy();
    expect(within(dialog()).getByText('4.2 km')).toBeTruthy();
    expect(within(dialog()).getByText('2 stops')).toBeTruthy();
    expect(within(dialog()).getByText('~26 min')).toBeTruthy();
    expect(within(dialog()).getByText('97% rides agree')).toBeTruthy();
  });

  it('says it is a new line when a live route is being re-recorded', () => {
    setup({ route: { ...ROUTE, isReRecording: true } });
    expect(within(dialog()).getByText('Review new route line')).toBeTruthy();
  });

  it('draws the route as a thick line over a darker outline', () => {
    setup();
    const drawn = lines();
    expect(drawn.map((p) => p.weight).sort((x, y) => x - y)).toEqual([5, 9]);
    expect(drawn.find((p) => p.weight === 9).color).not.toBe(drawn.find((p) => p.weight === 5).color);
  });

  it('draws one marker per stop', () => {
    setup();
    expect(within(dialog()).getAllByTestId('marker')).toHaveLength(2);
  });

  it('hides the individual rides until asked, then draws each as a thin line', () => {
    setup();
    expect(lines().filter((p) => p.weight === 2)).toHaveLength(0);
    fireEvent.click(within(dialog()).getByRole('switch', { name: /show all rides/i }));
    expect(lines().filter((p) => p.weight === 2)).toHaveLength(2);
    fireEvent.click(within(dialog()).getByRole('switch', { name: /show all rides/i }));
    expect(lines().filter((p) => p.weight === 2)).toHaveLength(0);
  });

  it('warns when the rides did not agree', () => {
    setup({ route: { ...ROUTE, warning: 'RUNS_DISAGREE', confidence: 0.6 } });
    expect(within(dialog()).getByTestId('runs-disagree-warning')).toBeTruthy();
  });

  it('shows no warning when the rides agreed', () => {
    setup();
    expect(within(dialog()).queryByTestId('runs-disagree-warning')).toBeNull();
  });

  it('starts the name and endpoints empty rather than showing the placeholder text', () => {
    setup();
    expect(within(dialog()).getByTestId('route-name-input')).toHaveValue('');
    expect(within(dialog()).getByLabelText('From')).toHaveValue('');
  });

  it('disables Confirm until the route has a name', () => {
    setup();
    const btn = within(dialog()).getByRole('button', { name: /confirm route/i });
    expect(btn).toBeDisabled();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: '  ' } });
    expect(btn).toBeDisabled();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Morning School Run' } });
    expect(btn).not.toBeDisabled();
  });

  it('blocks Confirm on an invalid fare', () => {
    setup();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Run' } });
    fireEvent.change(within(dialog()).getByLabelText('Fare (optional)'), { target: { value: '-5' } });
    expect(within(dialog()).getByRole('button', { name: /confirm route/i })).toBeDisabled();
    expect(within(dialog()).getByText(/enter a number/i)).toBeTruthy();
  });

  it('confirms with the name, endpoints, fare and the stops as edited', () => {
    const { onConfirm } = setup();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Morning School Run' } });
    fireEvent.change(within(dialog()).getByLabelText('From'), { target: { value: 'Home' } });
    fireEvent.change(within(dialog()).getByLabelText('To'), { target: { value: 'School' } });
    fireEvent.change(within(dialog()).getByLabelText('Fare (optional)'), { target: { value: '120' } });
    fireEvent.change(within(dialog()).getByLabelText('Stop 2 name'), { target: { value: 'Library' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: /confirm route/i }));

    expect(onConfirm).toHaveBeenCalledWith({
      routeId: 'CUST-AB12-0F3C9D',
      routeName: 'Morning School Run',
      source: 'Home',
      destination: 'School',
      fare: 120,
      stops: [
        { stopName: 'School gate', lat: 6.9271, lng: 79.8612, order: 1 },
        { stopName: 'Library', lat: 6.93, lng: 79.87, order: 2 },
      ],
    });
  });

  it('leaves the fare out when none was entered', () => {
    const { onConfirm } = setup();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Run' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: /confirm route/i }));
    expect(onConfirm.mock.calls[0][0]).not.toHaveProperty('fare');
  });

  it('lets a stop be removed before confirming', () => {
    const { onConfirm } = setup();
    fireEvent.click(within(dialog()).getByRole('button', { name: /remove stop 1/i }));
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Run' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: /confirm route/i }));
    const { stops } = onConfirm.mock.calls[0][0];
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatchObject({ stopName: 'Stop 2', order: 1 });
  });

  it('says so when no stops were agreed on, and still allows confirming', () => {
    const { onConfirm } = setup({ route: { ...ROUTE, stops: [] } });
    expect(within(dialog()).getByText(/no stops were agreed on/i)).toBeTruthy();
    fireEvent.change(within(dialog()).getByTestId('route-name-input'), { target: { value: 'Run' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: /confirm route/i }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('asks how many more rides, then reports the choice', () => {
    const { onRecordMore } = setup();
    fireEvent.click(within(dialog()).getByRole('button', { name: /record more rides/i }));
    expect(within(dialog()).getByTestId('more-rides-panel')).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: '+2 rides' }));
    expect(onRecordMore).toHaveBeenCalledWith({ routeId: 'CUST-AB12-0F3C9D', extraRuns: 2 });
  });

  it('calls onClose from Cancel', () => {
    const { onClose } = setup();
    fireEvent.click(within(dialog()).getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows an error from the server', () => {
    setup({ error: 'This route is already confirmed' });
    expect(within(dialog()).getByText('This route is already confirmed')).toBeTruthy();
  });

  it('disables the actions while saving', () => {
    setup({ saving: true });
    expect(within(dialog()).getByRole('button', { name: /cancel/i })).toBeDisabled();
    expect(within(dialog()).getByRole('button', { name: /saving/i })).toBeDisabled();
    expect(within(dialog()).getByRole('button', { name: /record more rides/i })).toBeDisabled();
  });

  it('renders nothing when closed', () => {
    setup({ open: false });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // MapContainer reads center/bounds only when it mounts, and the dialog mounts it before the route
  // has loaded - the map used to stay on the island-wide default and the line was never in frame.
  describe('framing the map', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      fakeMap.invalidateSize.mockClear();
      fakeMap.fitBounds.mockClear();
    });
    afterEach(() => vi.useRealTimers());

    it('fits the map to the route line once the dialog has its size', () => {
      setup();
      expect(fakeMap.fitBounds).not.toHaveBeenCalled();
      act(() => { vi.advanceTimersByTime(300); });
      expect(fakeMap.invalidateSize).toHaveBeenCalled();
      const [points] = fakeMap.fitBounds.mock.calls.at(-1);
      expect(points.length).toBeGreaterThan(1);
      // the standard example line: (38.5, -120.2) -> (40.7, -120.95)
      expect(points[0][0]).toBeCloseTo(38.5, 1);
    });

    it('fits again when the route arrives after the dialog opened', () => {
      const { rerender } = render(
        <CustomRoutePreviewModal open route={null} loading onClose={vi.fn()} onConfirm={vi.fn()} onRecordMore={vi.fn()} />,
      );
      act(() => { vi.advanceTimersByTime(300); });
      expect(fakeMap.fitBounds).not.toHaveBeenCalled();

      rerender(<CustomRoutePreviewModal open route={ROUTE} loading={false} onClose={vi.fn()} onConfirm={vi.fn()} onRecordMore={vi.fn()} />);
      act(() => { vi.advanceTimersByTime(300); });
      expect(fakeMap.fitBounds).toHaveBeenCalledTimes(1);
    });

    it('falls back to the stops when there is no line yet', () => {
      setup({ route: { ...ROUTE, pathPolyline: '' } });
      act(() => { vi.advanceTimersByTime(300); });
      const [points] = fakeMap.fitBounds.mock.calls.at(-1);
      expect(points).toEqual([[6.9271, 79.8612], [6.93, 79.87]]);
    });
  });
});
