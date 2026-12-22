import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Clock, Users } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useManagerVehicles, useManagerAssignableRoutes } from '@/hooks/use-vehicles';
import { useManagerFleetLive } from '@/hooks/use-tracking';
import { useManagerDrivers, useOrganizations } from '@/hooks/use-drivers';
import {
  useManagerShuttles, useUpdateShuttle, useAssignShuttle, useShuttleEnrollmentKey,
  useRotateShuttleKey, useRevertShuttleKey,
} from '@/hooks/use-shuttles';

const objectId = (value) => String(value?._id || value || '');
const control = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';

function ShuttleKey({ shuttle }) {
  const [shown, setShown] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const keyQ = useShuttleEnrollmentKey(shuttle._id, shown && shuttle.ready);
  const rotate = useRotateShuttleKey();
  const revert = useRevertShuttleKey();
  const key = keyQ.data?.data?.enrollmentKey;
  if (!shuttle.ready) return <span className="text-sm text-muted-foreground">Key available when ready</span>;
  return <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
    {!shown && <span aria-hidden>{'\u2022'.repeat(8)}</span>}
    {shown && key ? <code className="rounded bg-surface-muted px-2 py-1">{key}</code> : null}
    <Button size="sm" variant="outline" onClick={() => setShown(!shown)}>
      {shown ? 'Hide key' : 'Show key'}
    </Button>
    {shown && key ? <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(key).then(() => toast.success('Key copied'))}>Copy</Button> : null}
    {shown && key ? <Button size="sm" variant="ghost" onClick={() => setRotateOpen(true)}>Replace key</Button> : null}
    {shown && keyQ.data?.data?.canRevert ? <Button size="sm" variant="ghost" onClick={async () => {
      try { await revert.mutateAsync(shuttle._id); toast.success('Previous key restored'); }
      catch (error) { toast.error(error.message); }
    }}>Restore previous key</Button> : null}
    {keyQ.isError ? <span className="text-destructive">{keyQ.error.message}</span> : null}
    <ConfirmDialog open={rotateOpen} onOpenChange={setRotateOpen}
      title={`Replace ${shuttle.name}'s enrollment key?`}
      description="The current enrollment key will stop working. Earlier driver keys still work. Passengers stay enrolled."
      confirmLabel="Replace key" destructive pending={rotate.isPending}
      onConfirm={async () => {
        try { await rotate.mutateAsync(shuttle._id); setRotateOpen(false); toast.success('Key replaced'); }
        catch (error) { toast.error(error.message); }
      }} />
  </div>;
}

function ServiceDetails({ service, vehicles, drivers, routes, assignmentEnabled }) {
  const vehicle = vehicles.find(v => v._id === objectId(service.currentVehicle)) || service.currentVehicle;
  const driver = drivers.find(d => d._id === objectId(service.currentDriver)) || service.currentDriver;
  const routeLabel = id => {
    if (!id) return 'Not assigned';
    const route = routes.find(r => r.routeId === id);
    return route?.routeName || route?.name || (vehicle?.routeId === id && vehicle.routeName) || id;
  };
  const fields = [
    ['Registration', vehicle?.numberPlate || 'Unassigned'],
    ['Driver', driver?.name || 'Unassigned'],
    ['Seat capacity', vehicle?.seatCapacity ?? 'Not set'],
    ['Driver ID', driver?.driverCode || 'Not assigned'],
    ['Phone', driver?.phoneNumber || 'Not set'],
    ...(vehicle?.vehicleName && vehicle.vehicleName !== vehicle.numberPlate ? [['Vehicle name', vehicle.vehicleName]] : []),
  ];
  return <>
    <section className="space-y-2">
      <h3 className="font-semibold">Passengers</h3>
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
        {[
          ['ACTIVE', service.riderCount, 'Enrolled passengers', 'View passengers', Users],
          ['PENDING', service.pendingCount, 'Pending requests', 'Review requests', Clock],
        ].map(([status, count, title, action, Icon]) => (
          <Link key={status} to={`/manager/requests?status=${status}&shuttle=${encodeURIComponent(service._id)}`}
            className="flex flex-col gap-1 rounded-xl border bg-primary/5 p-3 sm:p-4 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
            <span className="flex items-center justify-between text-2xl font-semibold tabular-nums">
              {count ?? 'Unavailable'}<Icon aria-hidden className="size-5 text-primary" />
            </span>
            <span className="mb-2 text-sm">{title}</span>
            <span className="mt-auto flex items-center gap-1 text-sm font-medium text-primary">{action}<ArrowRight aria-hidden className="size-4 shrink-0" /></span>
          </Link>
        ))}
      </div>
    </section>
    {[
      ['Vehicle & driver', fields],
      ['Routes', [['Pickup', routeLabel(service.routeId)], ['Drop', routeLabel(service.dropRouteId)]]],
    ].map(([title, rows]) => <section key={title} className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">{title}</h3>
      <dl className="grid gap-3 min-[360px]:grid-cols-2">
        {rows.map(([label, value]) => <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-sm font-medium">{value}</dd>
        </div>)}
      </dl>
    </section>)}
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">Passenger enrollment</h3>
      <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-muted-foreground">Approval mode</span>
        {service.enrollmentMode === 'APPROVAL' ? 'Manager approval' : 'Automatic'}</div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Enrollment key</span>
        {assignmentEnabled ? <ShuttleKey shuttle={service} /> : 'Unavailable'}
      </div>
    </section>
  </>;
}

export function VehicleAssignment() {
  const online = useOnlineStatus();
  const [opener] = useState(() => document.activeElement);
  const [params, setParams] = useSearchParams();
  const shuttlesQ = useManagerShuttles();
  const vehiclesQ = useManagerVehicles();
  const driversQ = useManagerDrivers();
  const fleetQ = useManagerFleetLive();
  const routesQ = useManagerAssignableRoutes();
  const update = useUpdateShuttle();
  const assign = useAssignShuttle();
  const [enrollmentMode, setEnrollmentMode] = useState('AUTOMATIC');
  const [settings, setSettings] = useState(null);
  const settingsOrganizationsQ = useOrganizations(settings?.category === 'PUBLIC' ? '' : settings?.category);
  const [editing, setEditing] = useState(null);
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);

  const shuttles = useMemo(() => shuttlesQ.data?.data || [], [shuttlesQ.data]);
  const assignmentEnabled = shuttlesQ.data?.assignmentEnabled !== false;
  const vehicles = vehiclesQ.data?.data || [];
  const drivers = driversQ.data?.data || [];

  const liveVehicleNumbers = new Set((fleetQ.data?.data || []).filter((record) => record.live).map((record) => record.vehicleId));
  const owners = (field) => new Map(shuttles.filter((s) => s[field]).map((s) => [objectId(s[field]), s]));
  const vehicleOwners = owners('currentVehicle');
  const driverOwners = owners('currentDriver');
  const legacyVehicles = vehicles.filter((v) => v.driverId && !vehicleOwners.has(v._id));
  const legacyDrivers = new Set(legacyVehicles.map((v) => objectId(v.driverId)));
  const loading = !vehiclesQ.data || !driversQ.data || !shuttlesQ.data;
  const availability = (asset, isDriver) => {
    if (!asset) return { blocked: true, label: 'Unavailable' };
    const owner = (isDriver ? driverOwners : vehicleOwners).get(asset._id);
    const legacy = isDriver ? legacyDrivers.has(asset._id) || (asset.vehicle && !owner)
      : asset.driverId && !owner;
    if (legacy) return { blocked: true, label: 'Migration required' };
    if (asset.isActive === false) return { blocked: true, label: 'Disabled' };
    if (!isDriver && asset.maintenanceStatus !== 'ACTIVE') return { blocked: true, label: 'In maintenance' };
    if (!isDriver && editing && asset.seatCapacity && asset.seatCapacity < editing.riderCount) {
      return { blocked: true, label: 'Too few seats' };
    }
    const vehicle = isDriver ? vehicles.find((v) => v._id === objectId(owner?.currentVehicle)) : asset;
    if (vehicle && liveVehicleNumbers.has(vehicle.vehicleId)) return { blocked: true, label: 'On live journey' };
    return { blocked: false, label: owner?.name || 'Available' };
  };
  const blocked = loading || (vehicleId && availability(vehicles.find((v) => v._id === vehicleId), false).blocked)
    || (driverId && availability(drivers.find((d) => d._id === driverId), true).blocked);
  const option = (asset, isDriver) => {
    const { blocked: disabled, label } = availability(asset, isDriver);
    const occupied = (isDriver ? driverOwners : vehicleOwners).has(asset._id);
    return <option key={asset._id} value={asset._id} disabled={disabled || (initial && occupied)}>
      {isDriver ? asset.name : asset.numberPlate} - {label}
    </option>;
  };
  const selectedVehicle = params.get('vehicle');
  const selectedDriver = params.get('driver');
  const service = shuttles.find((row) => row._id === params.get('service')
    || objectId(row.currentVehicle) === selectedVehicle || objectId(row.currentDriver) === selectedDriver);
  const initial = !service;

  const selected = vehicles.find((v) => v._id === selectedVehicle);
  const person = drivers.find((d) => d._id === selectedDriver);
  const affected = useMemo(() => {
    if (!editing) return [];
    return [editing, ...shuttles.filter((s) => s._id !== editing._id && (
      (vehicleId && objectId(s.currentVehicle) === vehicleId) ||
      (driverId && objectId(s.currentDriver) === driverId)
    ))];
  }, [editing, shuttles, vehicleId, driverId]);
  const affectedLive = affected.some((shuttle) => shuttle.currentVehicle
    && liveVehicleNumbers.has(vehicles.find((asset) => asset._id === objectId(shuttle.currentVehicle))?.vehicleId));

  const exchanging = affected.length > 1;
  const invalidSwap = exchanging && (initial || affected.length !== 2 || !editing?.currentDriver
    || !editing?.currentVehicle || !affected[1]?.currentDriver || !affected[1]?.currentVehicle
    || !vehicleId || !driverId || (vehicleId !== objectId(editing.currentVehicle)
      && driverId !== objectId(editing.currentDriver)));
  const cannotSave = !online || !assignmentEnabled || blocked || affectedLive || invalidSwap
    || (initial && (!vehicleId || !driverId)) || (editing && !initial
      && vehicleId === objectId(editing.currentVehicle) && driverId === objectId(editing.currentDriver));
  const openAssignment = () => {
    setEditing(service || { name: selected?.numberPlate || person?.name });
    setVehicleId(selectedVehicle || objectId(service?.currentVehicle));
    setDriverId(selectedDriver || objectId(service?.currentDriver));
    setError('');
    setConfirm(false);
  };
  useEffect(() => {
    if (!loading && assignmentEnabled && !service && (selected || person)) openAssignment();
    // Open a first assignment only when the fleet has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, assignmentEnabled]);
  const saveAssignment = async () => {
    if (cannotSave) { setConfirm(false); return; }
    const expectedVersions = initial ? {} : Object.fromEntries(affected.map((s) => [s._id, s.assignmentVersion]));
    try {
      await assign.mutateAsync({ shuttleId: editing._id, payload: {
        vehicleId: vehicleId || null, driverId: driverId || null, expectedVersions,
        reason: exchanging ? 'Manager swap' : 'Manager assignment change',
        ...(exchanging ? { swap: true } : {}),
        ...(initial ? { enrollmentMode } : {}),
      } });
      setEditing(null); setConfirm(false);
      setParams(vehicleId ? { vehicle: vehicleId } : { service: editing._id }, { replace: true });
      toast.success('Assignment updated');
    } catch (err) {
      setError(err.message || 'Could not update assignment');
      setConfirm(false);
      shuttlesQ.refetch(); vehiclesQ.refetch(); driversQ.refetch();
    }
  };
  const saveSettings = async (event) => {
    event.preventDefault();
    try {
      await update.mutateAsync({ shuttleId: settings.shuttleId, payload: {
        name: settings.name.trim(), organizationCategory: settings.category,
        organizationId: settings.organizationId || null, routeId: settings.routeId,
        enrollmentMode: settings.enrollmentMode, status: settings.status,
        expectedVersion: settings.expectedVersion,
      } });
      setSettings(null); toast.success('Service settings updated');
    } catch (err) { toast.error(err.message || 'Could not update service'); shuttlesQ.refetch(); }
  };

  const close = () => {
    const next = new URLSearchParams(params);
    for (const key of ['driver', 'vehicle', 'service']) next.delete(key);
    setParams(next, { replace: true });
  };
  const cancel = () => { setEditing(null); if (initial) close(); };
  const failed = shuttlesQ.isError || vehiclesQ.isError || driversQ.isError;
  const plate = service?.currentVehicle?.numberPlate;
  const title = settings ? 'Edit service' : editing ? `${initial ? 'Assign' : 'Change'} ${editing.name}`
    : plate || service?.name || 'Service details';
  const status = service?.status === 'PAUSED' ? 'Paused' : service?.ready ? 'Ready'
    : !service?.currentVehicle ? 'Needs vehicle' : !service.currentDriver ? 'Needs driver' : 'Unavailable';
  const overview = service && !editing && !settings && !failed && !loading;
  const dismiss = () => {
    if (settings) setSettings(null);
    else if (editing) cancel();
    else close();
  };
  return <Dialog open onOpenChange={open => { if (!open) dismiss(); }}>
    <DialogContent aria-describedby={undefined}
      onCloseAutoFocus={event => {
        // Switching between table and mobile cards replaces the original link.
        const target = opener?.isConnected ? opener
          : opener?.href && Array.from(document.links).find(link => link.href === opener.href);
        if (target && target !== document.body) {
          event.preventDefault();
          target.focus({ preventScroll: true });
        }
      }}
      className="[&>button]:min-w-11 [&>button]:-m-3 [&>button]:top-[max(1rem,env(safe-area-inset-top))] flex h-[100dvh] max-h-[100dvh] max-w-[720px] flex-col gap-0 overflow-hidden p-0 [overflow-wrap:anywhere] sm:h-auto sm:max-h-[90dvh] [&_button]:min-h-11 [&_select]:min-h-11">
      <header className="shrink-0 border-b pb-4 pt-[max(1rem,env(safe-area-inset-top))] pl-4 pr-14 sm:pl-6">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="line-clamp-2 text-xl">{title}</DialogTitle>
          {overview && <Badge variant={service.ready ? 'default' : 'secondary'}>{status}</Badge>}
        </div>
        {overview && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
          {[service.name !== title && service.name, service.organization?.name,
            { PUBLIC: 'Public transport', SCHOOL: 'School transport', UNIVERSITY: 'University transport', OFFICE: 'Office transport' }[service.serviceType]
          ].filter(Boolean).join(' \u00b7 ')}
        </p>}
      </header>
      <div key={settings ? 'settings' : editing ? 'assignment' : 'details'}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:flex-auto sm:p-6">
        {failed ? <p role="alert">Could not load assignments. Refresh the fleet.</p>
          : loading ? <p role="status">Checking assignments...</p>
          : initial && !editing ? <p>Assignment unavailable. Choose an available vehicle or driver.</p> : null}
        {!assignmentEnabled && <p role="note" className="rounded-md border border-border bg-surface-muted p-3 text-sm">
          Changing driver assignments is switched off on the server for now. Drivers already paired keep working.
        </p>}
        {overview && <ServiceDetails service={service} vehicles={vehicles} drivers={drivers}
          routes={routesQ.data?.data || []} assignmentEnabled={assignmentEnabled} />}
        {settings && (
      <form className="space-y-4" onSubmit={saveSettings}>
        <div><Label htmlFor="settings-name">Name</Label><Input id="settings-name" required value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></div>
        <div><Label htmlFor="settings-category">Service</Label><select id="settings-category" className={control} value={settings.category} onChange={(e) => setSettings({ ...settings, category: e.target.value, organizationId: '', routeId: '' })}>
          <option value="PUBLIC">Public</option><option value="SCHOOL">School</option><option value="UNIVERSITY">University</option><option value="OFFICE">Office</option>
        </select></div>
        {settings.category !== 'PUBLIC' && <div><Label htmlFor="settings-org">Organization</Label><select id="settings-org" className={control} required value={settings.organizationId} onChange={(e) => setSettings({ ...settings, organizationId: e.target.value })}>
          <option value="">Choose organization</option>{(settingsOrganizationsQ.data?.data || []).map((org) => <option key={org._id} value={org._id}>{org.name}</option>)}
        </select></div>}
        <div><Label htmlFor="settings-route">Route</Label><select id="settings-route" className={control} value={settings.routeId} onChange={(e) => setSettings({ ...settings, routeId: e.target.value })}>
          <option value="">Choose later</option>{(routesQ.data?.data || []).filter((route) => (route.serviceType || 'PUBLIC') === settings.category).map((route) => <option key={route.routeId} value={route.routeId}>{route.routeName || route.name || route.routeId}</option>)}
        </select></div>
        <div><Label htmlFor="settings-policy">Enrollment</Label><select id="settings-policy" className={control} value={settings.enrollmentMode} onChange={(e) => setSettings({ ...settings, enrollmentMode: e.target.value })}>
          <option value="AUTOMATIC">Automatic</option><option value="APPROVAL">Manager approval</option>
        </select></div>
        <div><Label htmlFor="settings-status">Service status</Label><select id="settings-status" className={control} value={settings.status} onChange={(e) => setSettings({ ...settings, status: e.target.value })}>
          <option value="ACTIVE">Active</option><option value="PAUSED">Paused</option>
        </select></div>
        <p className="text-sm text-muted-foreground">Changing the organization requires all current rider enrollments to be closed first. End a live journey before changing route or status.</p>
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setSettings(null)}>Cancel</Button><Button type="submit" disabled={!online || update.isPending}>Save service</Button></div>
      </form>
        )}
        {editing && <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{initial
        ? 'Pair an available driver and vehicle to issue the passenger enrollment key.'
        : 'Passengers and enrollment keys stay with their current service.'}</p>
      <div><Label htmlFor="assign-vehicle">Vehicle</Label><select id="assign-vehicle" className={control} value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setError(''); }}><option value="">Unassigned</option>
        {vehicles.map((v) => option(v, false))}
      </select></div>
      <div><Label htmlFor="assign-driver">Driver</Label><select id="assign-driver" className={control} value={driverId} onChange={(e) => { setDriverId(e.target.value); setError(''); }}><option value="">Unassigned</option>
        {drivers.map((d) => option(d, true))}
      </select></div>
      {initial && !drivers.length && <Link to="/manager/accounts" className="text-primary underline">Add a driver first</Link>}
      {initial && <div><Label htmlFor="new-policy">Passenger enrollment</Label>
        <select id="new-policy" className={control} value={enrollmentMode} onChange={(e) => setEnrollmentMode(e.target.value)}>
          <option value="AUTOMATIC">Automatic</option><option value="APPROVAL">Manager approval</option>
        </select></div>}
      {initial && legacyVehicles.length > 0 && <p className="text-sm text-muted-foreground">
        Migration required for {legacyVehicles.map((v) => v.numberPlate).join(', ')} and their drivers. They were
        paired before shuttle services existed and need a one-time update on the server before they can be assigned here.
      </p>}
      {blocked && !affectedLive && <p role="alert" className="text-sm text-destructive">{loading ? 'Could not verify the fleet yet.' : 'Choose an available replacement or select Unassigned.'}</p>}
      {exchanging && <p className="rounded border border-amber-500 p-3 text-sm">
        {invalidSwap ? 'Swap one driver or vehicle at a time between two fully assigned services.'
          : `Swap with ${affected[1].name}. It will receive ${vehicleId === objectId(editing.currentVehicle)
            ? editing.currentDriver.name : editing.currentVehicle.numberPlate}. Both groups keep their passengers.`}
      </p>}
      {affectedLive && <p role="alert" className="rounded border border-amber-500 p-3 text-sm">A vehicle in this change is on a live journey. End the journey before changing its assignment.</p>}
      {fleetQ.isError && <p className="text-sm text-muted-foreground">Live status could not be checked. The server will check before applying the change.</p>}
      <p className="text-sm">Current: {editing.currentVehicle?.numberPlate || 'no vehicle'} / {editing.currentDriver?.name || 'no driver'}<br />Proposed: {vehicles.find((v) => v._id === vehicleId)?.numberPlate || 'no vehicle'} / {drivers.find((d) => d._id === driverId)?.name || 'no driver'}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={cancel}>{initial ? 'Leave unassigned' : 'Cancel'}</Button><Button disabled={cannotSave || assign.isPending} onClick={() => setConfirm(true)}>Review change</Button></div>
        </div>}
      </div>
      {overview && <footer className="grid shrink-0 gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end">
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={() => setSettings({
          shuttleId: service._id, expectedVersion: service.assignmentVersion,
          name: service.name, category: service.serviceType || 'PUBLIC',
          organizationId: objectId(service.organization), routeId: service.routeId || '',
          enrollmentMode: service.enrollmentMode, status: service.status,
        })}>Edit service</Button>
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={openAssignment}>Change assignment</Button>
      </footer>}
    </DialogContent>
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Apply assignment change?"
      description={exchanging ? `Swap assignments with ${affected[1].name}? Both groups keep their passengers and keys.`
        : `Apply the selected assignment for ${editing?.name}? Existing passengers keep their enrollment.`}
      confirmLabel={exchanging ? 'Confirm swap' : 'Apply change'} confirmDisabled={Boolean(cannotSave)}
      pending={assign.isPending} onConfirm={saveAssignment} />
  </Dialog>;
}
