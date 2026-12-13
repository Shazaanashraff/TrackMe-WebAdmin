import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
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
  useManagerShuttles, useCreateShuttle, useUpdateShuttle, useAssignShuttle, useShuttleEnrollmentKey,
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
      description="The current key will stop working. Enrolled passengers remain on this shuttle."
      confirmLabel="Replace key" destructive pending={rotate.isPending}
      onConfirm={async () => {
        try { await rotate.mutateAsync(shuttle._id); setRotateOpen(false); toast('Key replaced'); }
        catch (error) { toast(error.message); }
      }} />
  </div>;
}

export function ManagerShuttlesPage() {
  const online = useOnlineStatus();
  const [params] = useSearchParams();
  const shuttlesQ = useManagerShuttles();
  const vehiclesQ = useManagerVehicles();
  const driversQ = useManagerDrivers();
  const fleetQ = useManagerFleetLive();
  const routesQ = useManagerAssignableRoutes();
  const create = useCreateShuttle();
  const update = useUpdateShuttle();
  const assign = useAssignShuttle();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('PUBLIC');
  const [organizationId, setOrganizationId] = useState('');
  const [routeId, setRouteId] = useState('');
  const [enrollmentMode, setEnrollmentMode] = useState('AUTOMATIC');
  const organizationsQ = useOrganizations(category === 'PUBLIC' ? '' : category);
  const [settings, setSettings] = useState(null);
  const settingsOrganizationsQ = useOrganizations(settings?.category === 'PUBLIC' ? '' : settings?.category);
  const [editing, setEditing] = useState(null);
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const shuttles = shuttlesQ.data?.data || [];
  const assignmentEnabled = shuttlesQ.data?.assignmentEnabled !== false;
  const vehicles = vehiclesQ.data?.data || [];
  const drivers = driversQ.data?.data || [];
  const routes = (routesQ.data?.data || []).filter((route) => (route.serviceType || 'PUBLIC') === category);
  const liveVehicleNumbers = new Set((fleetQ.data?.data || []).filter((record) => record.live).map((record) => record.vehicleId));
  const vehicleOwner = (selected) => shuttles.find((s) => objectId(s.currentVehicle) === selected);
  const driverOwner = (selected) => shuttles.find((s) => objectId(s.currentDriver) === selected);
  const affected = useMemo(() => {
    if (!editing) return [];
    return [editing, ...shuttles.filter((s) => s._id !== editing._id && (
      (vehicleId && objectId(s.currentVehicle) === vehicleId) ||
      (driverId && objectId(s.currentDriver) === driverId)
    ))];
  }, [editing, shuttles, vehicleId, driverId]);
  const affectedLive = affected.some((shuttle) => shuttle.currentVehicle
    && liveVehicleNumbers.has(vehicles.find((asset) => asset._id === objectId(shuttle.currentVehicle))?.vehicleId));

  const openAssignment = (shuttle) => {
    setEditing(shuttle);
    setVehicleId(params.get('vehicle') || objectId(shuttle.currentVehicle));
    setDriverId(params.get('driver') || objectId(shuttle.currentDriver));
    setError('');
    setConfirm(false);
  };
  useEffect(() => {
    const selectedVehicle = params.get('vehicle');
    const selectedDriver = params.get('driver');
    if (!shuttles.length || (!selectedVehicle && !selectedDriver)) return;
    const current = shuttles.find((shuttle) => objectId(shuttle.currentVehicle) === selectedVehicle
      || objectId(shuttle.currentDriver) === selectedDriver);
    if (current) openAssignment(current);
  // Deep links from the asset directories select the service currently using that asset.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shuttles.length, params]);
  const saveAssignment = async () => {
    const expectedVersions = Object.fromEntries(affected.map((s) => [s._id, s.assignmentVersion]));
    try {
      await assign.mutateAsync({ shuttleId: editing._id, payload: {
        vehicleId: vehicleId || null, driverId: driverId || null, expectedVersions,
        reason: 'Manager assignment change',
      } });
      setEditing(null); setConfirm(false); toast('Assignment updated');
    } catch (err) {
      setError(err.message || 'Could not update assignment');
      setConfirm(false);
      shuttlesQ.refetch(); vehiclesQ.refetch(); driversQ.refetch();
    }
  };
  const createShuttle = async (event) => {
    event.preventDefault();
    try {
      await create.mutateAsync({ name: name.trim(), organizationCategory: category,
        organizationId: organizationId || null, routeId, enrollmentMode });
      setName(''); setRouteId(''); setOrganizationId(''); setShowCreate(false);
      toast('Shuttle created. Assign a vehicle and driver to make it ready.');
    } catch (err) { toast(err.message || 'Could not create shuttle'); }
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
      setSettings(null); toast('Shuttle settings updated');
    } catch (err) { toast(err.message || 'Could not update shuttle'); shuttlesQ.refetch(); }
  };

  return <div>
    <PageHeader title="Shuttles" description="Passengers stay with a shuttle when its driver or vehicle changes."
      actions={<Button disabled={!online || !assignmentEnabled} onClick={() => setShowCreate(!showCreate)}>Add shuttle</Button>} />
    {showCreate && <Card className="mb-6"><CardContent className="pt-6">
      <form onSubmit={createShuttle} className="grid gap-4 md:grid-cols-2">
        <div><Label htmlFor="shuttle-name">Shuttle name</Label><Input id="shuttle-name" required value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label htmlFor="shuttle-category">Service</Label><select id="shuttle-category" className={control} value={category} onChange={(e) => { setCategory(e.target.value); setOrganizationId(''); setRouteId(''); }}>
          <option value="PUBLIC">Public</option><option value="SCHOOL">School</option><option value="UNIVERSITY">University</option><option value="OFFICE">Office</option>
        </select></div>
        {category !== 'PUBLIC' && <div><Label htmlFor="shuttle-org">Organization</Label><select id="shuttle-org" className={control} required value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
          <option value="">Choose organization</option>{(organizationsQ.data?.data || []).map((org) => <option key={org._id} value={org._id}>{org.name}</option>)}
        </select></div>}
        <div><Label htmlFor="shuttle-route">Route</Label><select id="shuttle-route" className={control} value={routeId} onChange={(e) => setRouteId(e.target.value)}>
          <option value="">Choose later</option>{routes.map((route) => <option key={route.routeId} value={route.routeId}>{route.routeName || route.name || route.routeId}</option>)}
        </select></div>
        <div><Label htmlFor="shuttle-policy">Enrollment</Label><select id="shuttle-policy" className={control} value={enrollmentMode} onChange={(e) => setEnrollmentMode(e.target.value)}>
          <option value="AUTOMATIC">Automatic</option><option value="APPROVAL">Manager approval</option>
        </select></div>
        <div className="flex items-end gap-2"><Button type="submit" disabled={create.isPending || !online}>Create shuttle</Button><Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button></div>
      </form>
    </CardContent></Card>}
    {shuttlesQ.isError && <p role="alert" className="text-destructive">{shuttlesQ.error.message}</p>}
    {!assignmentEnabled && <p className="mb-4 rounded border p-3 text-sm">Assignment changes are being prepared for this deployment.</p>}
    {(params.get('vehicle') || params.get('driver')) && !shuttles.some((shuttle) =>
      objectId(shuttle.currentVehicle) === params.get('vehicle') || objectId(shuttle.currentDriver) === params.get('driver'))
      && <p className="mb-4 rounded border p-3 text-sm">Choose a shuttle below, then open Change assignment to place the selected {params.get('vehicle') ? 'vehicle' : 'driver'}.</p>}
    {shuttlesQ.isLoading && <p>Loading shuttles…</p>}
    {!shuttlesQ.isLoading && !shuttles.length && <p className="text-muted-foreground">
      {vehicles.some((vehicle) => vehicle.driverId)
        ? 'Existing vehicle and driver services need the shuttle migration before assignments can be changed.'
        : 'No shuttles yet. Add a shuttle, then assign a vehicle and driver.'}
    </p>}
    <div className="grid gap-4">{shuttles.map((shuttle) => <Card key={shuttle._id}><CardContent className="space-y-4 pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div>
        <h2 className="text-lg font-semibold">{shuttle.name}</h2>
        <p className="text-sm text-muted-foreground">{shuttle.organization?.name || 'Public'} · {shuttle.routeId || 'Route not set'} · {shuttle.riderCount} riders</p>
      </div><div className="flex items-center gap-2"><span className="text-sm">{shuttle.ready ? 'Ready' : !shuttle.currentVehicle ? 'Needs vehicle' : !shuttle.currentDriver ? 'Needs driver' : 'Unavailable'}</span>
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={() => setSettings({
          shuttleId: shuttle._id, expectedVersion: shuttle.assignmentVersion,
          name: shuttle.name, category: shuttle.serviceType || 'PUBLIC',
          organizationId: objectId(shuttle.organization), routeId: shuttle.routeId || '',
          enrollmentMode: shuttle.enrollmentMode, status: shuttle.status,
        })}>Edit service</Button>
        <Button size="sm" variant="outline" disabled={!online || !assignmentEnabled} onClick={() => openAssignment(shuttle)}>Change assignment</Button></div></div>
      <div className="grid gap-2 text-sm sm:grid-cols-2"><p>Vehicle: <strong>{shuttle.currentVehicle?.numberPlate || 'Unassigned'}</strong></p><p>Driver: <strong>{shuttle.currentDriver?.name || 'Unassigned'}</strong></p></div>
      <ShuttleKey shuttle={shuttle} />
      {shuttle.riderCount > 0 && <Link className="text-sm underline" to={`/manager/requests?status=ACTIVE&shuttle=${encodeURIComponent(shuttle._id)}`}>View enrolled riders</Link>}
    </CardContent></Card>)}</div>
    {settings && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Edit shuttle service"><Card className="w-full max-w-xl"><CardContent className="pt-6">
      <form className="space-y-4" onSubmit={saveSettings}>
        <h2 className="text-lg font-semibold">Edit shuttle service</h2>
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
    {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Change assignment"><Card className="w-full max-w-xl"><CardContent className="space-y-4 pt-6">
      <h2 className="text-lg font-semibold">Change {editing.name}</h2>
      <p className="text-sm text-muted-foreground">Passengers and the enrollment key stay with this shuttle.</p>
      <div><Label htmlFor="assign-vehicle">Vehicle</Label><select id="assign-vehicle" className={control} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}><option value="">Unassigned</option>
        {vehicles.map((vehicle) => <option key={vehicle._id} value={vehicle._id} disabled={vehicle.isActive === false || vehicle.maintenanceStatus !== 'ACTIVE'}>{vehicle.numberPlate}{vehicleOwner(vehicle._id) ? ` · ${vehicleOwner(vehicle._id).name}` : ' · Available'}</option>)}
      </select></div>
      <div><Label htmlFor="assign-driver">Driver</Label><select id="assign-driver" className={control} value={driverId} onChange={(e) => setDriverId(e.target.value)}><option value="">Unassigned</option>
        {drivers.map((driver) => <option key={driver._id} value={driver._id} disabled={driver.isActive === false}>{driver.name}{driverOwner(driver._id) ? ` · ${driverOwner(driver._id).name}` : ' · Available'}</option>)}
      </select></div>
      {affected.length > 1 && <p className="rounded border border-amber-500 p-3 text-sm">This move also unassigns {affected.slice(1).map((s) => s.name).join(', ')}. Their passengers stay enrolled but service may become unavailable.</p>}
      {affectedLive && <p role="alert" className="rounded border border-amber-500 p-3 text-sm">A vehicle in this change is on a live journey. End the journey before changing its assignment.</p>}
      {fleetQ.isError && <p className="text-sm text-muted-foreground">Live status could not be checked. The server will check before applying the change.</p>}
      <p className="text-sm">Current: {editing.currentVehicle?.numberPlate || 'no vehicle'} / {editing.currentDriver?.name || 'no driver'}<br />Proposed: {vehicles.find((v) => v._id === vehicleId)?.numberPlate || 'no vehicle'} / {drivers.find((d) => d._id === driverId)?.name || 'no driver'}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={!online || assign.isPending || affectedLive} onClick={() => setConfirm(true)}>Review change</Button></div>
    </CardContent></Card></div>}
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Apply assignment change?"
      description={`Update ${editing?.name || 'this shuttle'} and ${Math.max(0, affected.length - 1)} other shuttles? Active riders stay with their shuttles.`}
      confirmLabel="Apply change" pending={assign.isPending} onConfirm={saveAssignment} />
    <p className="mt-6 text-sm text-muted-foreground">Manage assets in <Link className="underline" to="/manager/vehicles">Vehicles</Link> and people in <Link className="underline" to="/manager/accounts">Drivers</Link>.</p>
  </div>;
}
