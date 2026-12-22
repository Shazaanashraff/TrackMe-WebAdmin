import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Trash2 } from 'lucide-react';
import { decodePolyline } from '../lib/polyline';
import { ROUTE_POLYLINE_COLOR, ROUTE_POLYLINE_CASING_COLOR, RIDE_POLYLINE_COLOR } from '../lib/map-tokens';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

// Numbered stop pins drawn in the page, so they match the "1, 2, 3" stop list
// below the map and need no image from an outside server.
function stopIcon(number) {
  return L.divIcon({
    className: '',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${ROUTE_POLYLINE_COLOR};color:#fff;font:600 12px/1 Inter,system-ui,sans-serif;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${number}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

// react-leaflet only reads `center`/`bounds` on first mount, and the dialog's
// zoom-in animation makes Leaflet measure a scaled-down box. Re-measure once the
// dialog has settled, then fit the route.
function FitRoute({ points }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
      if (points.length > 1) map.fitBounds(points, { padding: [24, 24] });
      else if (points.length === 1) map.setView(points[0], 15);
    }, 220);
    return () => clearTimeout(timer);
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

const DEFAULT_CENTER = [7.8731, 80.7718];
const EXTRA_RIDE_CHOICES = [1, 2, 3];

// Review a custom route that has been built from the driver's recording rides, then
// confirm it (name, endpoints, fare, stops) or ask the driver for more rides.
// The thick line with a darker outline is how the finished route is drawn; the thin
// lines behind it (optional) are the individual rides, so the manager can judge how
// closely they agreed.
export function CustomRoutePreviewModal({
  open, route, loading, saving, error, onClose, onConfirm, onRecordMore,
}) {
  const [form, setForm] = useState({ routeName: '', source: '', destination: '', fare: '' });
  const [stops, setStops] = useState([]);
  const [showRides, setShowRides] = useState(false);
  const [askingMore, setAskingMore] = useState(false);

  // Start from what the route holds each time a different route is opened.
  useEffect(() => {
    if (!route) return;
    const placeholder = (value) => (value && value !== 'Recording…' ? value : '');
    setForm({
      routeName: placeholder(route.routeName),
      source: placeholder(route.source),
      destination: placeholder(route.destination),
      fare: route.fare ? String(route.fare) : '',
    });
    setStops((route.stops || []).map((s) => ({ ...s })));
    setShowRides(false);
    setAskingMore(false);
  }, [route?.routeId, route?.builtAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const pathPoints = useMemo(() => decodePolyline(route?.pathPolyline), [route?.pathPolyline]);
  const ridePaths = useMemo(
    () => (route?.runs || []).map((run) => ({ runNumber: run.runNumber, points: decodePolyline(run.pathPolyline) })),
    [route?.runs],
  );

  const allPoints = pathPoints.length ? pathPoints : stops.map((s) => [s.lat, s.lng]);
  const bounds = allPoints.length > 1 ? allPoints : null;
  const center = allPoints[0] || DEFAULT_CENTER;

  const fareInvalid = form.fare !== '' && !(Number(form.fare) >= 0);
  const canConfirm = Boolean(form.routeName.trim()) && !fareInvalid && !saving && !loading;
  const disagree = route?.warning === 'RUNS_DISAGREE';

  const handleClose = () => {
    if (saving) return;
    onClose?.();
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm?.({
      routeId: route.routeId,
      routeName: form.routeName.trim(),
      source: form.source.trim(),
      destination: form.destination.trim(),
      ...(form.fare !== '' ? { fare: Number(form.fare) } : {}),
      stops: stops.map((s, i) => ({ stopName: s.stopName, lat: s.lat, lng: s.lng, order: i + 1 })),
    });
  };

  const setField = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));
  const renameStop = (index, value) =>
    setStops((prev) => prev.map((s, i) => (i === index ? { ...s, stopName: value } : s)));
  const removeStop = (index) => setStops((prev) => prev.filter((_, i) => i !== index));

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {route?.isReRecording ? 'Review new route line' : 'Review recorded route'}
            {route?.journey ? ` · ${route.journey}` : ''}
          </DialogTitle>
          <DialogDescription>
            Built from {route?.acceptedRuns ?? 0} rides your driver recorded. Check it follows the right roads, then confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {error ? (
            <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
          ) : null}

          {disagree ? (
            <Alert data-testid="runs-disagree-warning">
              <AlertDescription>
                The rides did not follow the same roads closely. Switch on &ldquo;Show all rides&rdquo; to compare them,
                or ask the driver to record more rides.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex gap-2 flex-wrap">
            <Badge variant="secondary">{route?.distance ?? 0} km</Badge>
            <Badge variant="secondary">{stops.length} stops</Badge>
            {route?.estimatedTime ? <Badge variant="secondary">~{route.estimatedTime} min</Badge> : null}
            {route?.confidence != null ? (
              <Badge variant={disagree ? 'outline' : 'default'}>
                {Math.round(route.confidence * 100)}% rides agree
              </Badge>
            ) : null}
          </div>

          <div className="h-[340px] rounded-xl overflow-hidden bg-surface-muted" data-testid="route-preview-map">
            {!route ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Loading the route…
              </div>
            ) : (
            <MapContainer
              key={route.routeId}
              center={center}
              zoom={13}
              bounds={bounds || undefined}
              boundsOptions={{ padding: [24, 24] }}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {showRides
                ? ridePaths.map((ride) => (
                  ride.points.length > 1
                    ? <Polyline key={ride.runNumber} positions={ride.points} color={RIDE_POLYLINE_COLOR} weight={2} opacity={0.7} />
                    : null
                ))
                : null}
              {pathPoints.length > 1 ? (
                <>
                  <Polyline positions={pathPoints} color={ROUTE_POLYLINE_CASING_COLOR} weight={9} />
                  <Polyline positions={pathPoints} color={ROUTE_POLYLINE_COLOR} weight={5} />
                </>
              ) : null}
              {stops.map((stop, i) => (
                <Marker key={`${stop.lat}-${stop.lng}-${i}`} position={[stop.lat, stop.lng]} icon={stopIcon(i + 1)} />
              ))}
              <FitRoute points={allPoints} />
            </MapContainer>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Switch id="show-rides" checked={showRides} onCheckedChange={setShowRides} />
            <Label htmlFor="show-rides" className="font-normal">Show all rides</Label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="route-name-field">Route name</Label>
              <Input
                id="route-name-field"
                data-testid="route-name-input"
                value={form.routeName}
                onChange={setField('routeName')}
                placeholder="e.g. Morning School Run"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="route-source-field">From</Label>
              <Input id="route-source-field" value={form.source} onChange={setField('source')} placeholder="Where it starts" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="route-destination-field">To</Label>
              <Input id="route-destination-field" value={form.destination} onChange={setField('destination')} placeholder="Where it ends" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="route-fare-field">Fare (optional)</Label>
              <Input
                id="route-fare-field"
                inputMode="decimal"
                value={form.fare}
                onChange={setField('fare')}
                aria-invalid={fareInvalid}
                placeholder="0"
              />
              {fareInvalid ? <p className="text-xs text-destructive">Enter a number, 0 or more.</p> : null}
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Stops</Label>
            {stops.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No stops were agreed on by enough rides. You can confirm without stops.
              </p>
            ) : (
              <ul className="grid gap-2" data-testid="stop-list">
                {stops.map((stop, i) => (
                  <li key={`${stop.lat}-${stop.lng}-${i}`} className="flex items-center gap-2">
                    <span className="w-6 text-xs text-muted-foreground text-right">{i + 1}</span>
                    <Input
                      aria-label={`Stop ${i + 1} name`}
                      value={stop.stopName}
                      onChange={(e) => renameStop(i, e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove stop ${i + 1}`}
                      onClick={() => removeStop(i)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {askingMore ? (
            <div className="rounded-lg border p-3 grid gap-2" data-testid="more-rides-panel">
              <p className="text-sm">How many more rides should the driver record?</p>
              <div className="flex gap-2">
                {EXTRA_RIDE_CHOICES.map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => onRecordMore?.({ routeId: route.routeId, extraRuns: n })}
                  >
                    +{n} {n === 1 ? 'ride' : 'rides'}
                  </Button>
                ))}
                <Button type="button" variant="ghost" size="sm" onClick={() => setAskingMore(false)}>Back</Button>
              </div>
            </div>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={handleClose} disabled={saving}>Cancel</Button>
          {!askingMore ? (
            <Button variant="outline" onClick={() => setAskingMore(true)} disabled={saving || loading}>
              Record more rides
            </Button>
          ) : null}
          <Button onClick={handleConfirm} disabled={!canConfirm}>
            {saving ? 'Saving...' : 'Confirm route'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
