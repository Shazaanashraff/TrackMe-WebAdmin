import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { APIProvider, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { AlertTriangle, Bus as VehicleIcon, MapPin, WifiOff } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { LiveIndicator } from '@/components/shared/live-indicator';
import { RelativeTime } from '@/components/shared/relative-time';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { CardSkeleton } from '@/components/shared/card-skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { getGoogleMapsApiKey } from '@/lib/googleMaps';
import { headingOf, vehicleIconUrl } from '@/lib/vehicle-icon';
import { trackingState, useManagerFleetTracking } from '@/hooks/use-tracking';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { glideMarker } from '@/lib/marker-glide';
import { LeafletFleetMap } from '@/components/tracking/LeafletFleetMap';

const DEFAULT_CENTER = { lat: 7.8731, lng: 80.7718 };
const SRI_LANKA_BOUNDS = { north: 10, south: 5.7, west: 79.4, east: 82.1 };

function toPoint(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function MapViewport({ selectedVehicleId, selectedPoint, fleetPoints }) {
  const map = useMap();
  // LatLngBounds is in the core library, not maps: asking for the wrong one
  // hands back an object missing the constructor, which only fails at the
  // point of use — see FleetMarkers below.
  const core = useMapsLibrary('core');
  // Frame a vehicle (or the fleet) once, then leave the camera to the manager.
  // This used to re-zoom to 15 on every GPS fix, so nobody could zoom out.
  const framedRef = useRef('');
  const followRef = useRef(true);

  useEffect(() => {
    if (!map) return undefined;
    const stopFollowing = () => { followRef.current = false; };
    const listener = map.addListener('dragstart', stopFollowing);
    return () => listener.remove();
  }, [map]);

  useEffect(() => {
    if (!map || !core) return;
    const frameKey = selectedPoint ? `v:${selectedVehicleId}` : `fleet:${fleetPoints.length > 0}`;
    if (framedRef.current !== frameKey) {
      if (selectedPoint) {
        map.panTo(selectedPoint);
        map.setZoom(15);
      } else if (fleetPoints.length > 1) {
        const bounds = new core.LatLngBounds();
        fleetPoints.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds, 40);
      } else if (fleetPoints.length === 1) {
        map.setCenter(fleetPoints[0]);
        map.setZoom(13);
      } else {
        return;
      }
      framedRef.current = frameKey;
      followRef.current = true;
      return;
    }
    // Keep the followed van on screen, without overriding the manager's zoom.
    const bounds = map.getBounds();
    if (selectedPoint && followRef.current && bounds && !bounds.contains(selectedPoint)) {
      map.panTo(selectedPoint);
    }
  }, [core, fleetPoints, map, selectedPoint, selectedVehicleId]);

  return null;
}

const ICON_PX = 40;
const SELECTED_ICON_PX = 52;

function markerColor(state) {
  const styles = getComputedStyle(document.documentElement);
  return state === 'live'
    ? styles.getPropertyValue('--status-settled').trim()
    : state === 'stale'
      ? styles.getPropertyValue('--status-warning').trim()
      : styles.getPropertyValue('--muted-foreground').trim();
}

// Icon for a plotted vehicle: a white van turned to its heading, outlined in
// its live / stale / offline colour. Shared by the Google and the Leaflet map.
function useVehicleIcon() {
  // The direction each vehicle last faced. The driver app sends no heading while
  // parked, so a vehicle keeps its last direction instead of snapping north.
  const lastHeadingRef = useRef({});
  return useCallback((record, selected) => {
    const heading = headingOf(record.location) ?? lastHeadingRef.current[record.vehicleId] ?? 0;
    lastHeadingRef.current[record.vehicleId] = heading;
    return {
      url: vehicleIconUrl({ heading, accent: markerColor(trackingState(record)) }),
      size: selected ? SELECTED_ICON_PX : ICON_PX,
    };
  }, []);
}

function FleetMarkers({ plotted, selectedVehicleId, onSelect, iconFor }) {
  const map = useMap();
  // Marker comes from the marker library; Size and Point come from core. These
  // used to be read off the maps library, which loads fine and simply has none
  // of them, so every plotted vehicle threw and took the page down with it. The
  // names are only resolved at use, so the wrong library is invisible until a
  // marker is actually drawn.
  const core = useMapsLibrary('core');
  const markerLib = useMapsLibrary('marker');
  // vehicleId -> { marker, listener, cancel }. Markers live across renders, so
  // a GPS fix glides the existing van instead of redrawing the whole fleet
  // (which made every marker blink and jump).
  const markersRef = useRef(new globalThis.Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!map || !core || !markerLib) return;
    const live = markersRef.current;
    const seen = new Set();
    plotted.forEach(({ record, point }) => {
      seen.add(record.vehicleId);
      const selected = record.vehicleId === selectedVehicleId;
      const { url, size } = iconFor(record, selected);
      const icon = {
        url,
        scaledSize: new core.Size(size, size),
        anchor: new core.Point(size / 2, size / 2),
      };
      const existing = live.get(record.vehicleId);
      if (!existing) {
        const marker = new markerLib.Marker({
          map,
          position: point,
          title: record.vehicle?.vehicleName || record.vehicleId,
          zIndex: selected ? 2 : 1,
          icon,
        });
        const listener = marker.addListener('click', () => onSelectRef.current(record.vehicleId));
        live.set(record.vehicleId, { marker, listener, cancel: () => {} });
        return;
      }
      existing.marker.setIcon(icon);
      existing.marker.setZIndex(selected ? 2 : 1);
      existing.cancel();
      existing.cancel = glideMarker({
        getPosition: () => {
          const position = existing.marker.getPosition();
          return position ? { lat: position.lat(), lng: position.lng() } : null;
        },
        setPosition: (p) => existing.marker.setPosition(p),
        to: point,
      });
    });
    live.forEach((entry, id) => {
      if (seen.has(id)) return;
      entry.cancel();
      entry.listener?.remove();
      entry.marker.setMap(null);
      live.delete(id);
    });
  }, [core, iconFor, map, markerLib, plotted, selectedVehicleId]);

  useEffect(() => () => {
    markersRef.current.forEach((entry) => {
      entry.cancel();
      entry.listener?.remove();
      entry.marker.setMap(null);
    });
    markersRef.current.clear();
  }, []);

  return null;
}

function formatSpeed(speed) {
  // A missing speed is "Not reported", never 0 km/h: Number(null) is 0, which
  // used to show a moving van as stopped.
  if (speed === null || speed === undefined || speed === '') return 'Not reported';
  const metersPerSecond = Number(speed);
  if (!Number.isFinite(metersPerSecond)) return 'Not reported';
  return `${Math.round(metersPerSecond * 3.6)} km/h`;
}

function formatHeading(heading) {
  const degrees = Number(heading);
  if (!Number.isFinite(degrees)) return 'Not reported';
  const normalized = ((degrees % 360) + 360) % 360;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return `${Math.round(normalized)}° ${directions[Math.round(normalized / 45) % 8]}`;
}

function VehicleListItem({ record, selected, onSelect }) {
  const state = trackingState(record);
  return (
    <button
      type="button"
      onClick={() => onSelect(record.vehicleId)}
      aria-pressed={selected}
      className={cn(
        'w-full border-b border-border px-4 py-3 text-left transition-colors last:border-b-0',
        'hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected && 'bg-primary/10',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {record.vehicle?.vehicleName || record.vehicleId}
          </p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {record.vehicle?.numberPlate || record.vehicleId}
          </p>
        </div>
        <LiveIndicator state={state} />
      </div>
      <p className="mt-2 truncate text-xs text-muted-foreground">
        {record.driver?.name || 'No driver assigned'}
      </p>
    </button>
  );
}

function SelectedVehicleDetails({ record }) {
  if (!record) {
    return (
      <EmptyState
        icon={MapPin}
        title="Select a vehicle"
        description="Choose a fleet vehicle to follow its live position."
      />
    );
  }

  const state = trackingState(record);
  const location = record.location;
  const lastUpdate = location?.receivedAt || location?.recordedAt;

  return (
    <div key={record.vehicleId} className="space-y-4 p-4 animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-foreground">
            {record.vehicle?.vehicleName || record.vehicleId}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {record.vehicle?.numberPlate || record.vehicleId}
          </p>
        </div>
        <LiveIndicator state={state} />
      </div>

      {record.live && !location ? (
        <Alert variant="info">
          <AlertDescription>
            The driver is live. Waiting for the first GPS fix.
          </AlertDescription>
        </Alert>
      ) : null}

      {state === 'stale' ? (
        <Alert variant="warning">
          <AlertTriangle aria-hidden />
          <AlertDescription>
            This GPS position is older than 90 seconds.
          </AlertDescription>
        </Alert>
      ) : null}

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border bg-surface-muted px-3 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Speed</dt>
          <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground">
            {formatSpeed(location?.speed)}
          </dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-muted px-3 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Heading</dt>
          <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground">
            {formatHeading(location?.heading)}
          </dd>
        </div>
      </dl>

      <dl className="space-y-3 border-t border-border pt-4 text-sm">
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted-foreground">Driver</dt>
          <dd className="text-right font-medium text-foreground">{record.driver?.name || 'Unassigned'}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted-foreground">Route</dt>
          <dd
            className={cn('max-w-[60%] truncate text-right text-foreground', !record.vehicle?.routeName && 'font-mono text-xs')}
            title={record.vehicle?.routeId || undefined}
          >
            {record.vehicle?.routeName || record.vehicle?.routeId || 'No route yet'}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted-foreground">Last position</dt>
          <dd title={location ? `${Number(location.lat).toFixed(5)}, ${Number(location.lng).toFixed(5)}` : undefined}>{lastUpdate ? <RelativeTime date={lastUpdate} /> : <span className="text-muted-foreground">Never</span>}</dd>
        </div>
      </dl>
    </div>
  );
}

export function ManagerTrackingPage() {
  // ?vehicle= is how the drivers directory hands a specific vehicle over.
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    () => searchParams.get('vehicle') || '',
  );
  const isOnline = useOnlineStatus();
  const tracking = useManagerFleetTracking(selectedVehicleId);
  const fleet = useMemo(() => tracking.fleet || [], [tracking.fleet]);

  useEffect(() => {
    if (!fleet.length) {
      // An empty fleet while the first snapshot is still in flight is not a
      // reason to drop a vehicle that was deep-linked in.
      if (!tracking.isLoading) setSelectedVehicleId('');
      return;
    }
    if (fleet.some((record) => record.vehicleId === selectedVehicleId)) return;
    const firstWithPosition = fleet.find((record) => toPoint(record.location));
    setSelectedVehicleId((firstWithPosition || fleet[0]).vehicleId);
  }, [fleet, selectedVehicleId, tracking.isLoading]);

  // Keep the URL on whichever vehicle is actually being followed, so a reload
  // or a copied link reopens the same one rather than the deep-linked one.
  useEffect(() => {
    if (!selectedVehicleId || searchParams.get('vehicle') === selectedVehicleId) return;
    const next = new URLSearchParams(searchParams);
    next.set('vehicle', selectedVehicleId);
    setSearchParams(next, { replace: true });
  }, [searchParams, selectedVehicleId, setSearchParams]);

  const selected = fleet.find((record) => record.vehicleId === selectedVehicleId) || null;
  // Only vehicles that are actually broadcasting get plotted. A day-old
  // last-known position is not worth a billable Google "Dynamic Maps" load, so
  // an all-offline fleet falls through to the idle panel instead of a map.
  const plotted = useMemo(
    () => fleet
      .filter((record) => trackingState(record) !== 'offline')
      .map((record) => ({ record, point: toPoint(record.location) }))
      .filter(({ point }) => point),
    [fleet],
  );
  const fleetPoints = useMemo(() => plotted.map(({ point }) => point), [plotted]);
  const selectedPoint = useMemo(() => {
    if (!selected || trackingState(selected) === 'offline') return null;
    return toPoint(selected.location);
  }, [selected]);
  // Never centre on a vehicle that has no marker on the map.
  const liveCount = plotted.length;
  const pageDescription = tracking.isLoading
    ? 'Loading current fleet positions…'
    : !isOnline
      ? "Fleet positions are unavailable while you're offline."
      : tracking.error
        ? 'Monitor current positions across your fleet.'
        : `${liveCount} of ${fleet.length} fleet vehicles broadcasting now.`;
  const googleMapsApiKey = getGoogleMapsApiKey();
  const iconFor = useVehicleIcon();
  // Without a Google key, or when Google refuses it (bad key, billing off),
  // the map falls back to OpenStreetMap instead of an empty "Map unavailable".
  const [googleFailed, setGoogleFailed] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const previous = window.gm_authFailure;
    window.gm_authFailure = () => {
      setGoogleFailed(true);
      if (typeof previous === 'function') previous();
    };
    return () => { window.gm_authFailure = previous; };
  }, []);
  const useGoogle = Boolean(googleMapsApiKey) && !googleFailed;
  const hasLiveUnplotted = fleet.some((record) => trackingState(record) === 'live' && !toPoint(record.location));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live tracking"
        description={pageDescription}
      />

      {tracking.socketError ? (
        <Alert variant="warning">
          <WifiOff aria-hidden />
          <AlertDescription>{tracking.socketError}</AlertDescription>
        </Alert>
      ) : null}

      {tracking.isLoading ? <CardSkeleton lines={8} /> : null}

      {/* Offline is why the live query fails, and it's the one page where showing
          less is correct: no map load, no last-known markers, just an honest
          state. It takes precedence over the error branch. */}
      {!tracking.isLoading && !isOnline ? (
        <Card>
          <div
            data-testid="fleet-map-offline"
            className="flex min-h-[260px] sm:min-h-[420px] flex-col items-center justify-center gap-2 bg-surface-muted px-6 text-center"
          >
            <WifiOff aria-hidden className="size-8 text-status-warning" />
            <p className="font-semibold text-foreground">Live tracking unavailable — you&rsquo;re offline</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              The map returns with a fresh timestamp the moment you reconnect. A saved
              bus position is never shown.
            </p>
            {fleet.length > 0 ? (
              <p className="text-xs text-muted-foreground">Fleet: {fleet.length} vehicle{fleet.length === 1 ? '' : 's'}.</p>
            ) : null}
          </div>
        </Card>
      ) : null}

      {!tracking.isLoading && isOnline && tracking.error ? (
        <Card>
          <ErrorState error={tracking.error} onRetry={tracking.refetch} />
        </Card>
      ) : null}

      {!tracking.isLoading && isOnline && !tracking.error && fleet.length === 0 ? (
        <Card>
          <EmptyState
            icon={VehicleIcon}
            title="No vehicles in your fleet"
            description="Add a vehicle before opening live tracking."
          />
        </Card>
      ) : null}

      {!tracking.isLoading && isOnline && !tracking.error && fleet.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-1 lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_320px]">
            <div
              role="region"
              aria-label="Fleet location map"
              className="relative min-h-[260px] sm:min-h-[420px] overflow-hidden border-b border-border lg:border-b-0 lg:border-r"
            >
              {plotted.length === 0 ? (
                <div
                  data-testid="fleet-map-idle"
                  className="flex h-full min-h-[260px] sm:min-h-[420px] flex-col items-center justify-center gap-2 bg-surface-muted px-6 text-center"
                >
                  <VehicleIcon aria-hidden className="size-8 text-muted-foreground" />
                  <p className="font-semibold text-foreground">
                    {hasLiveUnplotted ? 'Waiting for coordinates…' : 'No vehicle is broadcasting'}
                  </p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {hasLiveUnplotted
                      ? 'Vehicles are starting shifts. Positions will appear on the map as soon as GPS fixes arrive.'
                      : 'The map opens as soon as a driver starts a journey. Positions appear here in real time.'}
                  </p>
                </div>
              ) : useGoogle ? (
                <APIProvider apiKey={googleMapsApiKey} onError={() => setGoogleFailed(true)}>
                  <Map
                    defaultCenter={selectedPoint || DEFAULT_CENTER}
                    defaultZoom={selectedPoint ? 15 : 8}
                    minZoom={6}
                    restriction={{ latLngBounds: SRI_LANKA_BOUNDS, strictBounds: true }}
                    gestureHandling="greedy"
                    disableDefaultUI
                    clickableIcons={false}
                    className="h-full min-h-[260px] sm:min-h-[420px] w-full"
                  >
                    <MapViewport
                      selectedVehicleId={selectedVehicleId}
                      selectedPoint={selectedPoint}
                      fleetPoints={fleetPoints}
                    />
                    <FleetMarkers
                      plotted={plotted}
                      selectedVehicleId={selectedVehicleId}
                      onSelect={setSelectedVehicleId}
                      iconFor={iconFor}
                    />
                  </Map>
                </APIProvider>
              ) : (
                <div data-testid="fallback-fleet-map" className="h-full">
                  <LeafletFleetMap
                    plotted={plotted}
                    fleetPoints={fleetPoints}
                    selectedVehicleId={selectedVehicleId}
                    selectedPoint={selectedPoint}
                    onSelect={setSelectedVehicleId}
                    iconFor={iconFor}
                  />
                </div>
              )}

            </div>

            <aside aria-label="Fleet vehicles" className="flex min-h-0 flex-col bg-surface">
              <div className="border-b border-border px-4 py-3">
                <p className="text-sm font-semibold text-foreground">Vehicles</p>
              </div>
              <div className="max-h-64 overflow-y-auto lg:max-h-none lg:flex-1">
                {fleet.map((record) => (
                  <VehicleListItem
                    key={record.vehicleId}
                    record={record}
                    selected={record.vehicleId === selectedVehicleId}
                    onSelect={setSelectedVehicleId}
                  />
                ))}
              </div>
              <div className="border-t border-border">
                <SelectedVehicleDetails record={selected} />
              </div>
            </aside>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
