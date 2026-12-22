import { useMemo, useState } from 'react';
import { VehicleAssignment } from './VehicleAssignment';
import { Link, useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { StaleChip } from '@/components/shared/stale-chip';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormDialog } from '@/components/shared/form-dialog';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  cleanPlateInput, isValidPlate, tidyPlate, PLATE_FORMAT_MESSAGE, PLATE_PLACEHOLDER,
} from '@/lib/number-plate';
import { OrganizationPicker } from '@/components/shared/organization-picker';
import { organizationError, serviceTypeForCategory } from '@/lib/organization-choice';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  useManagerVehicles,
  useManagerAssignableRoutes,
  useManagerRequests,
  useCreateManagerVehicle,
  useUpdateManagerVehicle,
  useRequestDeleteVehicle,
} from '@/hooks/use-vehicles';
import { useOrganizations, useCreateOrganization } from '@/hooks/use-drivers';
import { useManagerShuttles } from '@/hooks/use-shuttles';

const MIGRATION_HINT = 'This vehicle and its driver were paired before shuttle services existed. '
  + 'They need a one-time update on the server before you can change the assignment.';

const VEHICLE_TYPES = ['AC', 'NON-AC', 'DELUXE', 'SLEEPER'];
const MAINTENANCE_STATUSES = ['ACTIVE', 'MAINTENANCE', 'OUT_OF_SERVICE'];
// No vehicle ID (the backend generates one from the plate) and no service type
// (it follows the organization).
const EMPTY_CREATE = {
  vehicleName: '', numberPlate: '', seatCapacity: '',
  routeMode: 'EXISTING', routeId: '',
  vehicleType: 'AC',
  organizationCategory: '', organizationId: '',
  reason: '',
};

// A vehicle needs a plate. Who drives it is set up on the Drivers page, so
// nothing about a driver is collected here.
function validateCreate(form) {
  if (!form.numberPlate.trim()) {
    return 'Please enter the number plate.';
  }
  if (!isValidPlate(form.numberPlate)) {
    return PLATE_FORMAT_MESSAGE;
  }
  return organizationError(form);
}

// Only the organization goes to the backend; it works the service type out.
const organizationPayload = (form) => (form.organizationId
  ? { organizationId: form.organizationId, organizationCategory: form.organizationCategory }
  : {});

// A route has to run the same service as the vehicle, so the pickers only offer
// those. Routes from before service types existed count as public.
const routesForService = (routes, serviceType) =>
  routes.filter((r) => (r.serviceType || 'PUBLIC') === serviceType);

// A custom route that is not live yet has only a placeholder name, so the vehicle
// says where the route is instead.
const customRouteState = (vehicle) => {
  if (vehicle.routeOrigin !== 'RECORDED' || vehicle.routeStatus === 'ACTIVE') return null;
  if (vehicle.routeStatus === 'PENDING_REVIEW') return 'Custom route · ready to review';
  const done = vehicle.routeProgress?.acceptedRuns ?? 0;
  const total = vehicle.routeProgress?.requiredRuns ?? 5;
  return `Custom route · recording ${done} of ${total}`;
};

// Stored values are upper-case enums; show them the way a person would write them.
const sentenceCase = (value) => (value
  ? value.charAt(0) + value.slice(1).toLowerCase()
  : '');

function IconAction({ label, onClick, disabled, destructive = false, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button swallows pointer events, so the span keeps the hover target alive. */}
        <span className="inline-flex">
          <Button
            size="icon"
            variant="ghost"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={destructive ? 'text-destructive hover:text-destructive' : undefined}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function ManagerVehiclesPage() {
  // Loads the manager's full fleet, not a page of it — a deliberate, documented
  // tradeoff (issue #10), not an oversight. See docs/modules/BUSES.md §6.
  const isOnline = useOnlineStatus();
  const [params, setParams] = useSearchParams();
  const vehiclesQ = useManagerVehicles();
  const shuttlesQ = useManagerShuttles();
  const [assignmentFilter, setAssignmentFilter] = useState('ALL');
  const requestsQ = useManagerRequests();
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [editVehicle, setEditVehicle] = useState(null);
  const [editForm, setEditForm] = useState({});
  // Per category, so each only loads once one is picked.
  const organizationsQ = useOrganizations(createForm.organizationCategory);
  const editOrganizationsQ = useOrganizations(editForm.organizationCategory);
  const createOrgM = useCreateOrganization();
  const createM = useCreateManagerVehicle();
  const updateVehicleM = useUpdateManagerVehicle();
  const deleteReqM = useRequestDeleteVehicle();

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  const [editError, setEditError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null); // vehicle object
  const [deleteError, setDeleteError] = useState(null);

  // Only the create/edit dialogs' route picker needs the full assignable-routes
  // list — the table gets each row's route name inline from useManagerVehicles
  // now (issue #18), so this stays off until a dialog that needs it is open.
  const routesQ = useManagerAssignableRoutes({ enabled: createOpen || !!editVehicle });

  const vehicles = vehiclesQ.data?.data || [];
  const shuttles = shuttlesQ.data?.data || [];
  const serviceFor = (vehicle) => vehicle && shuttles.find((s) => s.currentVehicle?._id === vehicle._id);
  const editingService = serviceFor(editVehicle);
  const assignedVehicleIds = new Set([
    ...shuttles.map((s) => String(s.currentVehicle?._id || '')).filter(Boolean),
    ...vehicles.filter((v) => v.driverId).map((v) => String(v._id)),
  ]);
  const visibleVehicles = vehicles.filter((v) => assignmentFilter === 'ALL'
    || (assignmentFilter === 'ASSIGNED' ? assignedVehicleIds.has(String(v._id))
      : !assignedVehicleIds.has(String(v._id))));
  const routes = useMemo(() => routesQ.data?.data || [], [routesQ.data]);
  const organizations = organizationsQ.data?.data || [];
  const editOrganizations = editOrganizationsQ.data?.data || [];
  const createRoutes = routesForService(routes, serviceTypeForCategory(createForm.organizationCategory));
  const editRoutes = routesForService(routes, serviceTypeForCategory(editForm.organizationCategory));

  // Adding an organization from the picker; it is selected straight away.
  const createOrganization = (category) => async (name) => {
    const result = await createOrgM.mutateAsync({ name, serviceType: category });
    return result?.data;
  };

  // A new organization can mean a new service, which the chosen route may not run.
  const keepRouteIfServed = (prevRouteId, nextCategory) => (
    routesForService(routes, serviceTypeForCategory(nextCategory)).some((r) => r.routeId === prevRouteId)
      ? prevRouteId
      : ''
  );

  // A delete "request" needs super-admin approval before it does anything —
  // without this, nothing in the table shows a request is even in flight
  // once the confirm dialog closes (issue #66).
  const pendingDeleteVehicleIds = useMemo(() => {
    const requests = requestsQ.data?.data || [];
    return new Set(
      requests
        .filter((r) => r.type === 'DELETE_VEHICLE' && r.status === 'PENDING')
        .map((r) => r.vehicleId)
    );
  }, [requestsQ.data]);

  const setCreate = (key) => (e) => setCreateForm((p) => ({ ...p, [key]: e.target.value }));

  const openCreate = () => {
    setCreateForm(EMPTY_CREATE);
    setCreateError(null);
    setCreateOpen(true);
  };

  const closeCreate = () => {
    if (createM.isPending) return;
    setCreateOpen(false);
    setCreateForm(EMPTY_CREATE);
    setCreateError(null);
  };

  // Several drivers' full details can be sitting in this form — an accidental
  // outside-click or Escape shouldn't silently throw that away (issue #8). The
  // explicit Cancel button stays an immediate discard; this only guards the
  // dialog's own dismiss path.
  const isCreateFormDirty = JSON.stringify(createForm) !== JSON.stringify(EMPTY_CREATE);

  const handleCreateOpenChange = (open) => {
    if (open) return;
    if (isCreateFormDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    closeCreate();
  };

  const confirmDiscardCreate = () => {
    setDiscardConfirmOpen(false);
    closeCreate();
  };

  const handleSubmit = async () => {
    const err = validateCreate(createForm);
    if (err) { setCreateError(err); return; }
    setCreateError(null);
    try {
      const result = await createM.mutateAsync({
        vehicleName: createForm.vehicleName,
        numberPlate: createForm.numberPlate,
        routeMode: createForm.routeMode,
        routeId: createForm.routeId,
        vehicleType: createForm.vehicleType,
        reason: createForm.reason,
        ...(createForm.seatCapacity ? { seatCapacity: Number(createForm.seatCapacity) } : {}),
        ...organizationPayload(createForm),
      });
      if (result?.data?.vehicle) {
        toast.success('Vehicle created');
        if (result.data.vehicle._id) setParams({ vehicle: result.data.vehicle._id });
      } else {
        // No vehicle in the response means this fleet already has one, so the
        // request went to a super admin for approval instead of being created.
        toast.success('Vehicle creation request submitted for super admin approval');
      }
      closeCreate();
    } catch (err) {
      setCreateError(err);
    }
  };

  const openEdit = (vehicle) => {
    setEditVehicle(vehicle);
    setEditForm({
      vehicleName: vehicle.vehicleName || '',
      seatCapacity: vehicle.seatCapacity ?? '',
      numberPlate: vehicle.numberPlate || '',
      routeId: vehicle.routeId || '',
      vehicleType: vehicle.vehicleType || 'AC',
      organizationCategory: vehicle.organization?.serviceType || '',
      organizationId: vehicle.organization?._id || '',
      isActive: vehicle.isActive !== false,
      maintenanceStatus: vehicle.maintenanceStatus || 'ACTIVE',
    });
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editVehicle) return;
    setEditError(null);
    if (!isValidPlate(editForm.numberPlate)) {
      setEditError(PLATE_FORMAT_MESSAGE);
      return;
    }
    const orgError = !editingService && organizationError(editForm);
    if (orgError) {
      setEditError(orgError);
      return;
    }
    const { organizationCategory, organizationId, ...fields } = editForm;
    if (editingService) delete fields.routeId;
    if (fields.seatCapacity === '' || Number(fields.seatCapacity) === editVehicle.seatCapacity) delete fields.seatCapacity;
    else fields.seatCapacity = Number(fields.seatCapacity);
    try {
      await updateVehicleM.mutateAsync({
        vehicleId: editVehicle.vehicleId,
        // null clears the organization, which makes the vehicle public.
        payload: editingService ? fields : {
          ...fields,
          organizationId: organizationId || null,
          ...(organizationId ? { organizationCategory } : {}),
        },
      });
      toast.success('Vehicle updated');
      setEditVehicle(null);
    } catch (err) {
      setEditError(err);
    }
  };

  const handleDeleteConfirm = async (reason) => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      await deleteReqM.mutateAsync({ vehicleId: deleteTarget.vehicleId, payload: { reason: reason || '' } });
      toast.success('Delete request submitted');
      setDeleteTarget(null);
    } catch (err) {
      // Keep the dialog open on failure so the error is visible inline
      // (not just a transient toast) and the manager can retry in place.
      setDeleteError(err);
    }
  };

  const renderActions = (vehicle) => (
    <div className="flex items-center justify-end gap-0.5 coarse:gap-2">
      {!shuttlesQ.data ? (shuttlesQ.isError
        ? <Button size="sm" variant="ghost" onClick={() => shuttlesQ.refetch()}>Couldn&rsquo;t check &middot; Retry</Button>
        : <span className="text-xs text-muted-foreground">Checking assignment...</span>)
        : vehicle.driverId && !serviceFor(vehicle)
        ? <Badge variant="warning" title={MIGRATION_HINT}>Migration required</Badge>
        : <Button size="sm" variant="ghost" asChild>
          <Link to={`/manager/vehicles?vehicle=${encodeURIComponent(vehicle._id)}`}>
            {serviceFor(vehicle) ? 'Manage' : 'Assign driver'}
          </Link>
        </Button>}
      <IconAction
        label={isOnline ? 'Edit vehicle' : 'Edit vehicle (unavailable offline)'}
        disabled={!isOnline}
        onClick={() => openEdit(vehicle)}
      >
        <Pencil className="h-4 w-4" />
      </IconAction>
      <IconAction
        label={isOnline ? 'Request deletion' : 'Request deletion (unavailable offline)'}
        disabled={!isOnline}
        destructive
        onClick={() => { setDeleteError(null); setDeleteTarget(vehicle); }}
      >
        <Trash2 className="h-4 w-4" />
      </IconAction>
    </div>
  );

  const columns = useMemo(() => [
    {
      id: 'vehicle',
      header: 'Vehicle',
      accessorKey: 'vehicleName',
      cell: (i) => {
        const vehicle = i.row.original;
        return (
          <div>
            <span className="font-medium">{vehicle.vehicleName || vehicle.numberPlate}</span>
            <div className="font-mono text-xs tabular-nums text-muted-foreground">{vehicle.numberPlate}</div>
          </div>
        );
      },
    },
    {
      id: 'driver',
      header: 'Driver',
      accessorKey: 'driverId',
      enableSorting: false,
      cell: (i) => (i.getValue()?.name
        ? i.getValue().name
        : <span className="text-muted-foreground">Unassigned</span>),
    },
    {
      id: 'organization',
      header: 'Organization',
      accessorKey: 'organization',
      enableSorting: false,
      cell: (i) => (i.getValue()?.name
        ? i.getValue().name
        : <span className="text-muted-foreground">None</span>),
    },
    {
      id: 'route',
      header: 'Route',
      accessorKey: 'routeId',
      cell: (i) => {
        const routeId = i.getValue();
        if (!routeId) return <span className="text-muted-foreground">Not set</span>;
        const state = customRouteState(i.row.original);
        if (state) return <Badge variant="secondary">{state}</Badge>;
        const routeName = i.row.original.routeName;
        const dropRouteId = i.row.original.dropRouteId;
        const pickup = routeName ? `${routeName} (${routeId})` : routeId;
        // A custom-route shuttle that also runs a school-to-home Drop shows both journeys.
        if (!dropRouteId) return pickup;
        return (
          <div data-testid="vehicle-journeys">
            <div><span className="text-muted-foreground">Pickup: </span>{pickup}</div>
            <div><span className="text-muted-foreground">Drop: </span>{i.row.original.dropRouteName ? `${i.row.original.dropRouteName} (${dropRouteId})` : dropRouteId}</div>
          </div>
        );
      },
    },
    { id: 'service', header: 'Service', accessorKey: 'serviceType', cell: (i) => sentenceCase(i.getValue()) },
    {
      id: 'state',
      header: 'Status',
      accessorKey: 'isActive',
      enableSorting: false,
      cell: (i) => {
        const vehicle = i.row.original;
        return (
          <div className="flex items-center gap-1.5">
            <StatusBadge status={i.getValue() !== false ? 'active' : 'deactivated'} />
            {pendingDeleteVehicleIds.has(vehicle.vehicleId) ? (
              <StatusBadge status="pending" label="Deletion pending" />
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'actions', header: '', accessorKey: '_id', enableSorting: false,
      cell: (i) => renderActions(i.row.original),
    },
    // renderActions closes over openEdit, which is recreated every render; the
    // dependency list is the set of values it actually reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [pendingDeleteVehicleIds, isOnline, shuttlesQ.data]);

  // Below md the 9-column table cannot fit, so each row renders as a card.
  // Nothing is dropped: a card list has no width limit to fight, and this
  // table has no row-detail view, so a hidden field would be unreachable.
  // Not memoized: `openEdit` is recreated each render anyway, so a useCallback
  // here would never hit, and DataTable does not memo on this prop.
  const renderMobileCard = (vehicle) => {
    const driverName = vehicle.driverId?.name;
    const orgName = vehicle.organization?.name;
    const routeLabel = vehicle.routeId
      ? (customRouteState(vehicle)
        || (vehicle.routeName ? `${vehicle.routeName} (${vehicle.routeId})` : vehicle.routeId))
      : 'Not set';

    return (
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium truncate">{vehicle.vehicleName || vehicle.numberPlate}</p>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">{vehicle.numberPlate}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
            <StatusBadge status={vehicle.isActive !== false ? 'active' : 'deactivated'} />
            {pendingDeleteVehicleIds.has(vehicle.vehicleId) ? (
              <StatusBadge status="pending" label="Deletion pending" />
            ) : null}
          </div>
        </div>

        <dl className="space-y-1 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Driver</dt>
            <dd className={cn('text-right', !driverName && 'text-muted-foreground')}>
              {driverName || 'Unassigned'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground shrink-0">Route</dt>
            <dd className={cn('text-right break-words', !vehicle.routeId && 'text-muted-foreground')}>
              {routeLabel}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Service</dt>
            <dd className="text-right">{sentenceCase(vehicle.serviceType)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Organization</dt>
            <dd className={cn('text-right', !orgName && 'text-muted-foreground')}>
              {orgName || 'None'}
            </dd>
          </div>
        </dl>

        <div className="pt-1">{renderActions(vehicle)}</div>
      </div>
    );
  };

  return (
    <TooltipProvider>
    <div className="space-y-6">
      <PageHeader
        title="Vehicles"
        className="mb-0"
        actions={
          <Button onClick={openCreate} disabled={!isOnline} title={isOnline ? undefined : 'Unavailable offline'}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Vehicle
          </Button>
        }
      />

      {params.has('vehicle') || params.has('driver') || params.has('service') ? (
        <VehicleAssignment key={params.toString()} />
      ) : null}
      {shuttles.some((item) => !item.currentVehicle) && (
        <section className="rounded-lg border p-4 space-y-2">
          <h2 className="font-medium">Needs a vehicle</h2>
          {shuttles.filter((item) => !item.currentVehicle).map((item) => (
            <div key={item._id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{item.name} - {item.riderCount || 0} riders</span>
              <Button size="sm" variant="outline" asChild>
                <Link to={`/manager/vehicles?service=${item._id}`}>Assign vehicle</Link>
              </Button>
            </div>
          ))}
        </section>
      )}
      {vehicles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2" aria-label="Vehicle assignment filter">
            {['ALL', 'ASSIGNED', 'UNASSIGNED'].map((value) => <Button key={value} size="sm"
              variant={assignmentFilter === value ? 'default' : 'outline'} onClick={() => setAssignmentFilter(value)}>
              {value === 'ALL' ? 'All' : value === 'ASSIGNED' ? 'Assigned' : 'Unassigned'} ({value === 'ALL' ? vehicles.length : vehicles.filter((v) => assignedVehicleIds.has(String(v._id)) === (value === 'ASSIGNED')).length})
            </Button>)}
          </div>
          <StaleChip updatedAt={vehiclesQ.dataUpdatedAt} offline={!isOnline} />
        </div>
      )}

      <DataTable
        columns={columns}
        data={visibleVehicles}
        isLoading={vehiclesQ.isLoading}
        error={vehiclesQ.error}
        onRetry={vehiclesQ.refetch}
        emptyTitle="No vehicles yet"
        emptyDescription="Add your first vehicle to get started."
        renderMobileCard={renderMobileCard}
      />

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={handleCreateOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Vehicle</DialogTitle>
          </DialogHeader>

          {createError && (
            <Alert variant="destructive">
              <AlertDescription>{typeof createError === 'string' ? createError : (createError?.message || 'An error occurred')}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cb-plate" required>Number Plate</Label>
                <Input
                  id="cb-plate"
                  aria-required="true"
                  value={createForm.numberPlate}
                  onChange={(e) => setCreateForm((p) => ({ ...p, numberPlate: cleanPlateInput(e.target.value) }))}
                  onBlur={(e) => setCreateForm((p) => ({ ...p, numberPlate: tidyPlate(e.target.value) }))}
                  placeholder={PLATE_PLACEHOLDER}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cb-vehiclename">Vehicle Name (optional)</Label>
                <Input
                  id="cb-vehiclename"
                  value={createForm.vehicleName}
                  onChange={setCreate('vehicleName')}
                  placeholder="Named after its plate if left blank"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">The vehicle ID is created for you from the number plate.</p>

            <OrganizationPicker
              idPrefix="cb"
              category={createForm.organizationCategory}
              organizationId={createForm.organizationId}
              organizations={organizations}
              loading={organizationsQ.isLoading}
              onCreate={createOrganization(createForm.organizationCategory)}
              onChange={(next) => setCreateForm((p) => ({
                ...p, ...next, routeId: keepRouteIfServed(p.routeId, next.organizationCategory),
              }))}
            />

            <div className="space-y-2">
              <Label>Route Assignment (optional)</Label>
              <RadioGroup
                value={createForm.routeMode}
                onValueChange={(v) => setCreateForm((p) => ({ ...p, routeMode: v, routeId: v === 'CUSTOM' ? '' : p.routeId }))}
                className="space-y-1"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="EXISTING" id="rm-existing" />
                  <Label htmlFor="rm-existing" className="flex-1 inline-flex items-center coarse:min-h-11 font-normal cursor-pointer">Existing route</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="CUSTOM" id="rm-custom" />
                  <Label htmlFor="rm-custom" className="flex-1 inline-flex items-center coarse:min-h-11 font-normal cursor-pointer">Custom route (driver records)</Label>
                </div>
              </RadioGroup>
            </div>

            {createForm.routeMode === 'CUSTOM' ? (
              <Alert>
                <AlertDescription>No route needed yet. Your driver records it on their first 5 rides, then you review and confirm it under Custom routes.</AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="cb-route">Route</Label>
                <Select value={createForm.routeId} onValueChange={(v) => setCreateForm((p) => ({ ...p, routeId: v }))}>
                  <SelectTrigger id="cb-route">
                    <SelectValue placeholder="Select a route" />
                  </SelectTrigger>
                  <SelectContent>
                    {createRoutes.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">No routes for this service</div>
                    ) : (
                      createRoutes.map((r) => (
                        <SelectItem key={r.routeId} value={r.routeId}>
                          {r.routeName || r.routeId} ({r.routeId}){r.visibility === 'PRIVATE' ? ' · Custom' : ''}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cb-vehicletype">Vehicle Type</Label>
                <Select value={createForm.vehicleType} onValueChange={(v) => setCreateForm((p) => ({ ...p, vehicleType: v }))}>
                  <SelectTrigger id="cb-vehicletype"><SelectValue /></SelectTrigger>
                  <SelectContent>{VEHICLE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
                <Label htmlFor="cb-capacity">Seat capacity</Label>
                <Input id="cb-capacity" type="number" min={1} max={100} step={1}
                  placeholder="Optional" value={createForm.seatCapacity ?? ''}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, seatCapacity: event.target.value }))} />
              </div>
            </div>
            {vehicles.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="cb-reason">Note for the approver (optional)</Label>
                <Input id="cb-reason" value={createForm.reason} onChange={setCreate('reason')} />
                <p className="text-xs text-muted-foreground">
                  This is not your first vehicle, so it is sent to a super admin for approval.
                </p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              Drivers are added on the{' '}
              <Link to="/manager/accounts" className="inline-flex items-center coarse:min-h-11 font-medium text-primary underline-offset-4 hover:underline">
                Drivers page
              </Link>
              {' '}before assigning them here. You can leave the vehicle unassigned as a spare.
            </p>
          </div>

          {!isOnline && (
            <Alert variant="warning">
              <AlertDescription>
                You&apos;re offline. Your entries are kept here — reconnect to submit.
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={closeCreate} disabled={createM.isPending}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createM.isPending || !isOnline} title={isOnline ? undefined : 'Unavailable offline'}>
              {createM.isPending
                ? (vehicles.length > 0 ? 'Submitting…' : 'Creating…')
                : (vehicles.length > 0 ? 'Submit Request' : 'Create Vehicle')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <FormDialog
        open={Boolean(editVehicle)}
        onOpenChange={(v) => { if (!v) setEditVehicle(null); }}
        title="Edit Vehicle"
        submitLabel="Save Changes"
        onSubmit={handleSaveEdit}
        pending={updateVehicleM.isPending}
        submitDisabled={!isOnline}
        error={editError}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="eb-vehicleid">Vehicle ID</Label>
            <Input id="eb-vehicleid" value={editVehicle?.vehicleId || ''} disabled readOnly className="font-mono" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="eb-name">Vehicle Name</Label>
              <Input id="eb-name" value={editForm.vehicleName || ''} onChange={(e) => setEditForm((p) => ({ ...p, vehicleName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="eb-plate" required>Number Plate</Label>
              <Input
                id="eb-plate"
                aria-required="true"
                value={editForm.numberPlate || ''}
                onChange={(e) => setEditForm((p) => ({ ...p, numberPlate: cleanPlateInput(e.target.value) }))}
                onBlur={(e) => setEditForm((p) => ({ ...p, numberPlate: tidyPlate(e.target.value) }))}
                placeholder={PLATE_PLACEHOLDER}
              />
            </div>
            {editingService ? <div className="text-sm">
              Route and organization are managed by <Link className="underline" to={`/manager/vehicles?vehicle=${editVehicle?._id}`} onClick={() => setEditVehicle(null)}>{editingService.name}</Link>.
            </div> : (
            <div className="space-y-1.5">
              <Label htmlFor="eb-route">Route</Label>
              <Select value={editForm.routeId || ''} onValueChange={(v) => setEditForm((p) => ({ ...p, routeId: v }))}>
                <SelectTrigger id="eb-route">
                  <SelectValue placeholder="Select a route" />
                </SelectTrigger>
                <SelectContent>
                  {editForm.routeId && !editRoutes.some((r) => r.routeId === editForm.routeId) ? (
                    <SelectItem value={editForm.routeId}>{editForm.routeId} (current)</SelectItem>
                  ) : null}
                  {editRoutes.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-muted-foreground">No routes for this service</div>
                  ) : (
                    editRoutes.map((r) => (
                      <SelectItem key={r.routeId} value={r.routeId}>
                        {r.routeName || r.routeId} ({r.routeId}){r.visibility === 'PRIVATE' ? ' · Custom' : ''}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            )}
          </div>
          {!editingService && <OrganizationPicker
            idPrefix="eb"
            category={editForm.organizationCategory}
            organizationId={editForm.organizationId}
            organizations={editOrganizations}
            loading={editOrganizationsQ.isLoading}
            onCreate={createOrganization(editForm.organizationCategory)}
            onChange={(next) => setEditForm((p) => ({ ...p, ...next }))}
          />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="eb-vehicletype">Vehicle Type</Label>
              <Select value={editForm.vehicleType || 'AC'} onValueChange={(v) => setEditForm((p) => ({ ...p, vehicleType: v }))}>
                <SelectTrigger id="eb-vehicletype"><SelectValue /></SelectTrigger>
                <SelectContent>{VEHICLE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
                <Label htmlFor="eb-capacity">Seat capacity</Label>
                <Input id="eb-capacity" type="number" min={1} max={100} step={1}
                  placeholder="Optional" value={editForm.seatCapacity ?? ''}
                  onChange={(event) => setEditForm((prev) => ({ ...prev, seatCapacity: event.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="eb-maint">Maintenance</Label>
              <Select value={editForm.maintenanceStatus || 'ACTIVE'} onValueChange={(v) => setEditForm((p) => ({ ...p, maintenanceStatus: v }))}>
                <SelectTrigger id="eb-maint"><SelectValue /></SelectTrigger>
                <SelectContent>{MAINTENANCE_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="eb-status">Status</Label>
            <Select value={String(editForm.isActive ?? true)} onValueChange={(v) => setEditForm((p) => ({ ...p, isActive: v === 'true' }))}>
              <SelectTrigger id="eb-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Active</SelectItem>
                <SelectItem value="false">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </FormDialog>

      {/* Discard unsaved create-form data on accidental outside-click/Escape */}
      <ConfirmDialog
        open={discardConfirmOpen}
        onOpenChange={setDiscardConfirmOpen}
        title="Discard changes?"
        description="You have unsaved vehicle details. Closing now will discard them."
        confirmLabel="Discard"
        destructive
        onConfirm={confirmDiscardCreate}
      />

      {/* Delete request confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => { if (!v) { setDeleteTarget(null); setDeleteError(null); } }}
        title="Request Vehicle Deletion"
        description={`Submit a deletion request for ${deleteTarget?.vehicleName || 'this vehicle'}. A reason is required.`}
        confirmLabel="Submit Request"
        requireReason
        pending={deleteReqM.isPending}
        confirmDisabled={!isOnline}
        onConfirm={handleDeleteConfirm}
        error={deleteError}
      />
    </div>
    </TooltipProvider>
  );
}
