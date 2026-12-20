import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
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
  return <div className="flex flex-wrap items-center gap-2 text-sm">
    {shown && key ? <code className="rounded bg-surface-muted px-2 py-1">{key}</code> : null}
    <Button size="sm" variant="outline" onClick={() => setShown(!shown)}>
      {shown ? 'Hide key' : 'Show key'}
    </Button>
    {shown && key ? <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(key).then(() => toast('Key copied'))}>Copy</Button> : null}
    {shown && key ? <Button size="sm" variant="ghost" onClick={() => setRotateOpen(true)}>Replace key</Button> : null}
    {shown && keyQ.data?.data?.canRevert ? <Button size="sm" variant="ghost" onClick={async () => {
      try { await revert.mutateAsync(shuttle._id); toast('Previous key restored'); }
      catch (error) { toast(error.message); }
    }}>Restore previous key</Button> : null}
    {keyQ.isError ? <span className="text-destructive">{keyQ.error.message}</span> : null}
    <ConfirmDialog open={rotateOpen} onOpenChange={setRotateOpen}
      title={`Replace ${shuttle.name}'s enrollment key?`}
      description="The current enrollment key will stop working. Earlier driver keys still work. Passengers stay enrolled."
      confirmLabel="Replace key" destructive pending={rotate.isPending}
      onConfirm={async () => {
        try { await rotate.mutateAsync(shuttle._id); setRotateOpen(false); toast('Key replaced'); }
        catch (error) { toast(error.message); }
      }} />
  </div>;
}

export function VehicleAssignment() {
  const online = useOnlineStatus();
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
      toast('Assignment updated');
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
      setSettings(null); toast('Service settings updated');
    } catch (err) { toast(err.message || 'Could not update service'); shuttlesQ.refetch(); }
  };

  const close = () => setParams({}, { replace: true });
  const cancel = () => { setEditing(null); if (initial) close(); };
  if (shuttlesQ.isError || vehiclesQ.isError || driversQ.isError) return <p role="alert">Could not load assignments. Refresh the fleet.</p>;
  if (loading) return <p>Checking assignments...</p>;
  return <section aria-label="Vehicle management">
    <div className="flex items-center justify-between mb-2">
      <h2 className="font-semibold">{service?.currentVehicle?.numberPlate || selected?.numberPlate || person?.name || 'Service details'}</h2>
      <Button variant="ghost" size="sm" onClick={close}>Close</Button>
    </div>
    {!assignmentEnabled && <p>Assignment changes are unavailable.</p>}
    {initial && !editing && <p>Choose an available vehicle or driver from the directory.</p>}
    {service && <Card key={service._id}><CardContent className="space-y-4 pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div>
        <h2 className="text-lg font-semibold">{service.name}</h2>
        <p className="text-sm text-muted-foreground">{service.organization?.name || 'Public'} · {service.routeId || 'Route not set'} · {service.riderCount} riders</p>
      </div><div className="flex flex-wrap items-center gap-2"><span className="text-sm">{service.status === 'PAUSED' ? 'Paused' : service.ready ? 'Ready' : !service.currentVehicle ? 'Needs vehicle' : !service.currentDriver ? 'Needs driver' : 'Unavailable'}</span>
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={() => setSettings({
          shuttleId: service._id, expectedVersion: service.assignmentVersion,
          name: service.name, category: service.serviceType || 'PUBLIC',
          organizationId: objectId(service.organization), routeId: service.routeId || '',
          enrollmentMode: service.enrollmentMode, status: service.status,
        })}>Edit service</Button>
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={openAssignment}>Change assignment</Button></div></div>
      <div className="grid gap-2 text-sm sm:grid-cols-2"><p>Vehicle: <strong>{service.currentVehicle?.numberPlate || 'Unassigned'}</strong></p><p>Driver: <strong>{service.currentDriver?.name || 'Unassigned'}</strong></p></div>
      {assignmentEnabled && <ShuttleKey shuttle={service} />}
      {service.riderCount > 0 && <Link className="text-sm underline" to={`/manager/requests?status=ACTIVE&shuttle=${encodeURIComponent(service._id)}`}>View enrolled riders</Link>}
    </CardContent></Card>}
    {settings && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Edit service"><Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto"><CardContent className="pt-6">
      <form className="space-y-4" onSubmit={saveSettings}>
        <h2 className="text-lg font-semibold">Edit service</h2>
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
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setSettings(null)}>Cancel</Button><Button type="submit" disabled={!online || update.isPending}>Save service</Button></div>
      </form>
    </CardContent></Card></div>}
    {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Change assignment"><Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto"><CardContent className="space-y-4 pt-6">
      <h2 className="text-lg font-semibold">{initial ? 'Assign' : 'Change'} {editing.name}</h2>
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
        Migration required for {legacyVehicles.map((v) => v.numberPlate).join(', ')} and their drivers.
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
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={cancel}>{initial ? 'Leave unassigned' : 'Cancel'}</Button><Button disabled={cannotSave || assign.isPending} onClick={() => setConfirm(true)}>Review change</Button></div>
    </CardContent></Card></div>}
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Apply assignment change?"
      description={exchanging ? `Swap assignments with ${affected[1].name}? Both groups keep their passengers and keys.`
        : `Apply the selected assignment for ${editing?.name}? Existing passengers keep their enrollment.`}
      confirmLabel={exchanging ? 'Confirm swap' : 'Apply change'} confirmDisabled={Boolean(cannotSave)}
      pending={assign.isPending} onConfirm={saveAssignment} />
  </section>;
}
