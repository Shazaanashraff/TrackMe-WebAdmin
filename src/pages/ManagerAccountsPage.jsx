import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StaleChip } from '@/components/shared/stale-chip';
import { FormDialog } from '@/components/shared/form-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PasswordInput } from '@/components/shared/password-input';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { categoryLabel } from '@/lib/organization-choice';
import {
  cleanPhoneInput, isValidPhone, PHONE_FORMAT_MESSAGE, PHONE_PLACEHOLDER,
} from '@/lib/phone-number';
import {
  useManagerDrivers,
  useCreateDriver,
  useUpdateDriver,
  useDeleteDriver,
  useResetDriverPassword,
  useDriverPassword,
} from '@/hooks/use-drivers';
import { useManagerShuttles } from '@/hooks/use-shuttles';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_FORM = {
  name: '',
  email: '',
  phoneNumber: '',
  nicNumber: '',
  licenseCardNumber: '',
  password: '',
};

// A new driver starts unassigned. Their sign-in ID is issued at creation.
function validate(form, { requirePassword }) {
  const errors = [];
  if (!form.name.trim()) errors.push('Full name is required.');
  if (form.email.trim() && !emailRegex.test(form.email.trim())) {
    errors.push('Enter a valid email address, or leave it blank.');
  }
  // A part-typed number is worth catching here; the field itself already stops
  // anyone exceeding ten digits (eleven behind a +).
  if (form.phoneNumber.trim() && !isValidPhone(form.phoneNumber)) {
    errors.push(`${PHONE_FORMAT_MESSAGE}.`);
  }
  if (requirePassword && !form.password) errors.push('A password is required.');
  if (requirePassword && form.password && form.password.length < 8) {
    errors.push('The password must be at least 8 characters.');
  }
  return errors;
}

// Only the fields the manager actually filled in are sent. An empty string
// would ask the backend to store a blank email rather than none at all.
function createPayload(form) {
  return {
    name: form.name.trim(),
    password: form.password,
    ...(form.email.trim() ? { email: form.email.trim() } : {}),
    ...(form.phoneNumber.trim() ? { phoneNumber: form.phoneNumber.trim() } : {}),
    ...(form.nicNumber.trim() ? { nicNumber: form.nicNumber.trim() } : {}),
    ...(form.licenseCardNumber.trim()
      ? { licenseCardNumber: form.licenseCardNumber.trim() } : {}),
  };
}

function SectionHeading({ step, children }) {
  return (
    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      <span className="text-foreground">{step}</span>
      {' · '}
      {children}
    </h3>
  );
}

// A driver is only ready to drive once they have contact details and a vehicle;
// surfacing that as its own state stops "active" from over-promising.
function driverStatus(driver) {
  if (driver.isActive === false) return { variant: 'danger', label: 'Disabled' };
  if (!driver.setupComplete) return { variant: 'warning', label: 'Setup required' };
  return { variant: 'settled', label: 'Active' };
}

export function ManagerAccountsPage() {
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();
  const driversQ = useManagerDrivers();
  const shuttlesQ = useManagerShuttles();
  const [assignmentFilter, setAssignmentFilter] = useState('ALL');
  const [form, setForm] = useState(EMPTY_FORM);
  const createM = useCreateDriver();
  const updateM = useUpdateDriver();
  const deleteM = useDeleteDriver();
  const resetPwM = useResetDriverPassword();
  const viewPwM = useDriverPassword();

  // Creating expands an inline onboarding card; editing still uses a dialog,
  // since an edit is a quick correction rather than a walk-through.
  const [onboarding, setOnboarding] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [lastCreated, setLastCreated] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  // Held in state only while the dialog is open, and dropped on close — the
  // password is never kept alongside the cached driver list.
  const [viewedPassword, setViewedPassword] = useState(null);
  const [disableTarget, setDisableTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const drivers = driversQ.data?.data || [];
  const assignedDriverIds = new Set([
    ...(shuttlesQ.data?.data || []).map((s) => String(s.currentDriver?._id || '')).filter(Boolean),
    ...drivers.filter((d) => d.vehicle).map((d) => String(d._id)),
  ]);
  const shuttleByDriverId = new Map((shuttlesQ.data?.data || []).filter((s) => s.currentDriver)
    .map((s) => [String(s.currentDriver._id), s]));
  const visibleDrivers = drivers.filter((d) => assignmentFilter === 'ALL'
    || (assignmentFilter === 'ASSIGNED' ? assignedDriverIds.has(String(d._id))
      : !assignedDriverIds.has(String(d._id))));

  const setField = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const submitting = createM.isPending || updateM.isPending;

  const startOnboarding = () => {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setServerError(null);
    setOnboarding(true);
  };

  const cancelOnboarding = () => {
    setOnboarding(false);
    setForm(EMPTY_FORM);
    setServerError(null);
  };

  const openEdit = (driver) => {
    setEditTarget(driver);
    setForm({
      ...EMPTY_FORM,
      name: driver.name || '',
      email: driver.email || '',
      phoneNumber: driver.phoneNumber || '',
      nicNumber: driver.nicNumber || '',
      licenseCardNumber: driver.licenseCardNumber || '',
    });
    setServerError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setServerError(null);
    const errs = validate(form, { requirePassword: !editTarget });
    if (errs.length > 0) {
      setServerError(errs.join(' '));
      return;
    }

    try {
      if (editTarget) {
        await updateM.mutateAsync({
          driverId: editTarget._id,
          payload: {
            name: form.name,
            // Sent even when blank, because that is how an email is removed.
            email: form.email.trim(),
            phoneNumber: form.phoneNumber,
            nicNumber: form.nicNumber,
            licenseCardNumber: form.licenseCardNumber,
          },
        });
        toast('Driver updated successfully');
        setDialogOpen(false);
      } else {
        const result = await createM.mutateAsync(createPayload(form));
        setLastCreated({
          name: result?.data?.name || form.name,
          email: result?.data?.email || '',
          driverCode: result?.data?.driverCode || null,
          vehicle: result?.data?.vehicle || null,
        });
        setOnboarding(false);
        setForm(EMPTY_FORM);
        toast(result?.message || 'Driver created');
      }
    } catch (err) {
      setServerError(err);
    }
  };

  const handleToggleActive = async (driver) => {
    try {
      await updateM.mutateAsync({
        driverId: driver._id,
        payload: { isActive: driver.isActive === false },
      });
      toast(`Driver ${driver.isActive === false ? 'enabled' : 'disabled'}`);
    } catch (err) {
      toast(`Failed: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleConfirmDisable = async () => {
    if (!disableTarget) return;
    const driver = disableTarget;
    setDisableTarget(null);
    await handleToggleActive(driver);
  };

  const loadPassword = async (driver) => {
    try {
      const res = await viewPwM.mutateAsync({ driverId: driver._id });
      return res?.data?.password || '';
    } catch (err) {
      // The two expected refusals are worth distinguishing: one is a server
      // setting, the other means this driver simply needs a reset.
      if (err?.code === 'PASSWORD_RECOVERY_DISABLED') {
        toast('Viewing driver passwords is switched off on this server');
      } else if (err?.code === 'PASSWORD_NOT_RECOVERABLE') {
        toast('No stored password for this driver — reset it to set a new one');
      } else {
        toast(err?.message || 'Could not load the password');
      }
      return null;
    }
  };

  const handleViewPassword = async (driver) => {
    const password = await loadPassword(driver);
    if (password != null) setViewedPassword({ driver, password });
  };

  const copyPassword = async (password) => {
    try {
      await navigator.clipboard.writeText(password);
      toast('Password copied');
    } catch {
      toast('Could not copy to clipboard');
    }
  };

  const handleCopyPassword = () => copyPassword(viewedPassword.password);

  const handleConfirmReset = async () => {
    if (!resetTarget) return;
    if (newPassword.length < 8) {
      toast('Password must be at least 8 characters');
      return;
    }
    try {
      await resetPwM.mutateAsync({ driverId: resetTarget._id, password: newPassword });
      setResetTarget(null);
      setNewPassword('');
      toast('Password updated successfully');
    } catch (err) {
      toast(`Failed: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteM.mutateAsync({ driverId: deleteTarget._id });
      setDeleteTarget(null);
      toast('Driver retired');
    } catch (err) {
      // The backend refuses while a vehicle is still assigned; surface that
      // reason rather than a generic failure.
      toast(err?.message || 'Could not delete driver');
      setDeleteTarget(null);
    }
  };

  const needsMigration = (driver) => driver.vehicle && !shuttleByDriverId.has(String(driver._id));
  const renderShuttle = (driver) => {
    if (!shuttlesQ.data) return shuttlesQ.isError ? 'Unavailable' : 'Checking...';
    if (needsMigration(driver)) return <Badge variant="warning">Migration required</Badge>;
    const shuttle = shuttleByDriverId.get(String(driver._id));
    return shuttle
      ? <Link className="underline underline-offset-4" to={`/manager/vehicles?driver=${driver._id}`}>{shuttle.name}</Link>
      : <span className="text-muted-foreground">Unassigned</span>;
  };
  const renderActionsCell = (driver) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={`Actions for ${driver.name}`}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem disabled={!shuttlesQ.data || Boolean(needsMigration(driver))} onSelect={() => navigate(`/manager/vehicles?driver=${encodeURIComponent(driver._id)}`)}>
          {assignedDriverIds.has(String(driver._id)) ? 'Change vehicle assignment' : 'Assign vehicle'}
        </DropdownMenuItem>
        {!isOnline && (
          <DropdownMenuItem disabled>Unavailable offline</DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={!isOnline} onSelect={() => openEdit(driver)}>Edit driver</DropdownMenuItem>
        <DropdownMenuItem disabled={!isOnline} onSelect={() => handleViewPassword(driver)}>
          View password
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!isOnline} onSelect={() => setResetTarget(driver)}>
          Reset password
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!isOnline}
          onSelect={() => (driver.isActive === false
            ? handleToggleActive(driver)
            : setDisableTarget(driver))}
        >
          {driver.isActive === false ? 'Enable driver' : 'Disable driver'}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!isOnline}
          className="text-destructive focus:text-destructive"
          onSelect={() => setDeleteTarget(driver)}
        >
          Retire driver
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const columns = useMemo(() => [
    {
      id: 'name',
      header: 'Driver',
      accessorKey: 'name',
      cell: (info) => {
        const driver = info.row.original;
        return (
          <div>
            <span className="font-medium text-foreground">{driver.name}</span>
            <div className="text-xs">
              {driver.driverCode
                ? <code className="whitespace-nowrap">{driver.driverCode}</code>
                : <span className="text-muted-foreground">No ID yet</span>}
              {driver.phoneNumber && (
                <span className="text-muted-foreground tabular-nums">{` · ${driver.phoneNumber}`}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'service',
      header: 'Service',
      accessorFn: (driver) => shuttleByDriverId.get(String(driver._id))?.name || '',
      cell: ({ row }) => renderShuttle(row.original),
    },
    {
      id: 'vehicle',
      header: 'Vehicle',
      accessorKey: 'vehicle',
      enableSorting: false,
      cell: (info) => {
        const vehicle = info.getValue();
        if (!vehicle) return <span className="text-muted-foreground">Unassigned</span>;
        // The plate is what a manager actually recognises a bus by. The internal
        // vehicleId was the longest string in the row and added no meaning at a
        // glance — it stays available on the Vehicles page. Fall back to it only
        // if a record somehow has no plate, so the cell is never blank.
        return <span className="tabular-nums">{vehicle.numberPlate || vehicle.vehicleId}</span>;
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'isActive',
      cell: (info) => {
        const { variant, label } = driverStatus(info.row.original);
        return <Badge variant={variant}>{label}</Badge>;
      },
    },
    {
      id: 'actions',
      header: '',
      accessorKey: '_id',
      enableSorting: false,
      cell: (info) => renderActionsCell(info.row.original),
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [driversQ.data, navigate, isOnline, shuttlesQ.data, shuttlesQ.isError]);

  const renderMobileCard = (driver) => {
    const organization = driver.organization;
    const { variant, label } = driverStatus(driver);

    return (
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium text-foreground truncate">{driver.name}</p>
            {driver.driverCode
              ? <code className="text-xs text-muted-foreground">{driver.driverCode}</code>
              : <span className="text-xs text-muted-foreground">Not issued</span>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Badge variant={variant}>{label}</Badge>
            {renderActionsCell(driver)}
          </div>
        </div>

        <dl className="space-y-1 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground shrink-0">Organization</dt>
            <dd className={cn('text-right break-words', !organization && 'text-muted-foreground')}>
              {organization
                ? `${organization.name} · ${categoryLabel(organization.serviceType)}`
                : 'None'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Phone</dt>
            <dd className="text-right tabular-nums">{driver.phoneNumber || 'None'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground shrink-0">Vehicle</dt>
            <dd className={cn('text-right tabular-nums', !driver.vehicle && 'text-muted-foreground')}>
              {driver.vehicle
                ? (driver.vehicle.numberPlate || driver.vehicle.vehicleId)
                : 'Unassigned'}
            </dd>
          </div>
        </dl>

        {/* An email is one long unbreakable token at this width, so it gets its
            own full-width line rather than a right-aligned label/value row. */}
        <p className="text-xs break-words">
          <span className="text-muted-foreground">Email: </span>
          {driver.email || 'None'}
        </p>

            <div className="text-sm">Service: {renderShuttle(driver)}</div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Drivers"
        className="mb-0"
        actions={
          <Button
            variant={onboarding ? 'outline' : 'default'}
            disabled={!isOnline && !onboarding}
            title={!isOnline && !onboarding ? 'Unavailable offline' : undefined}
            onClick={onboarding ? cancelOnboarding : startOnboarding}
          >
            {onboarding ? 'Close form' : (
              <>
                <Plus className="h-4 w-4 mr-1.5" />
                Add Driver
              </>
            )}
          </Button>
        }
      />

      {drivers.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Driver assignment filter">
        {['ALL', 'ASSIGNED', 'UNASSIGNED'].map((value) => <Button key={value} size="sm"
          variant={assignmentFilter === value ? 'default' : 'outline'} onClick={() => setAssignmentFilter(value)}>
          {value === 'ALL' ? 'All' : value === 'ASSIGNED' ? 'Assigned' : 'Unassigned'} ({value === 'ALL' ? drivers.length : drivers.filter((d) => assignedDriverIds.has(String(d._id)) === (value === 'ASSIGNED')).length})
        </Button>)}
      </div>}

      {onboarding && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add a driver</CardTitle>
          </CardHeader>
          <CardContent>
            {/* noValidate so a bad email raises this page's own error banner
                rather than a native browser tooltip that silently blocks
                submission. */}
            <form
              noValidate
              className="divide-y divide-border"
              onSubmit={(e) => { e.preventDefault(); handleSave(); }}
            >
              <section className="space-y-4 pb-6">
                <SectionHeading step={1}>Driver details</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-name">Full name</Label>
                    <Input
                      id="ob-name"
                      value={form.name}
                      onChange={setField('name')}
                      placeholder="Enter full name"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-phone">Phone number</Label>
                    <Input
                      id="ob-phone"
                      type="tel"
                      value={form.phoneNumber}
                      // Stops at ten digits, or eleven behind a + for +94.
                      onChange={(e) => setForm((p) => ({
                        ...p, phoneNumber: cleanPhoneInput(e.target.value),
                      }))}
                      placeholder={PHONE_PLACEHOLDER}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-email">Email (optional)</Label>
                    <Input
                      id="ob-email"
                      type="email"
                      value={form.email}
                      onChange={setField('email')}
                      placeholder="driver@company.com"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-nic">NIC number (optional)</Label>
                    <Input
                      id="ob-nic"
                      value={form.nicNumber}
                      onChange={(e) => setForm((p) => ({
                        ...p, nicNumber: e.target.value.toUpperCase(),
                      }))}
                      placeholder="2000XXXXXXXX"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-licence">Licence card number (optional)</Label>
                    <Input
                      id="ob-licence"
                      value={form.licenseCardNumber}
                      onChange={(e) => setForm((p) => ({
                        ...p, licenseCardNumber: e.target.value.toUpperCase(),
                      }))}
                      placeholder="BXXXXXXX"
                      autoComplete="off"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4 pt-6">
                <SectionHeading step={2}>App access</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-password">Password</Label>
                    <PasswordInput
                      id="ob-password"
                      value={form.password}
                      onChange={setField('password')}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                    />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  The driver starts unassigned. Assign them on the{' '}
                  <Link to="/manager/vehicles" className="font-medium text-primary underline-offset-4 hover:underline">
                    Vehicles page
                  </Link>.
                </p>
                <p className="text-sm text-muted-foreground">Set passenger enrollment when you assign a vehicle.</p>
                {serverError && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {typeof serverError === 'string'
                        ? serverError
                        : serverError?.message || 'An error occurred'}
                    </AlertDescription>
                  </Alert>
                )}

                {!isOnline && (
                  <Alert variant="warning">
                    <AlertDescription>
                      You&apos;re offline. Your entries are kept here — reconnect to create the driver.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="ghost" onClick={cancelOnboarding} disabled={submitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting || !isOnline}>
                    {submitting ? 'Creating…' : 'Create driver'}
                  </Button>
                </div>
              </section>
            </form>
          </CardContent>
        </Card>
      )}

      {lastCreated && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Driver ready</p>
              <p className="font-medium text-foreground">{lastCreated.name}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Driver ID</p>
              <code className="whitespace-nowrap text-sm font-medium">
                {lastCreated.driverCode || 'Not issued'}
              </code>
            </div>
            {lastCreated.vehicle && (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Vehicle</p>
                <p className="font-medium text-foreground">{lastCreated.vehicle.vehicleId}</p>
              </div>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => setLastCreated(null)}
            >
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      {drivers.length > 0 && (
        <div className="flex justify-end">
          <StaleChip updatedAt={driversQ.dataUpdatedAt} offline={!isOnline} />
        </div>
      )}

      <DataTable
        columns={columns}
        data={visibleDrivers}
        isLoading={driversQ.isLoading}
        error={driversQ.error}
        onRetry={driversQ.refetch}
        emptyTitle="No drivers yet"
        emptyDescription="Add your first driver to get started."
        totalCount={drivers.length}
        renderMobileCard={renderMobileCard}
      />

      <FormDialog
        open={dialogOpen}
        onOpenChange={(open) => { if (!submitting) setDialogOpen(open); }}
        title="Edit Driver"
        submitLabel="Save Driver"
        onSubmit={handleSave}
        pending={submitting}
        submitDisabled={!isOnline}
        error={serverError}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="drv-name">Name</Label>
            <Input
              id="drv-name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Enter full name"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-email">Email (optional)</Label>
            <Input
              id="drv-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="driver@company.com"
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              Clearing this leaves the driver signing in with their Driver ID
              {editTarget?.driverCode ? ` (${editTarget.driverCode})` : ''}.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Organization: {editTarget?.organization
              ? `${editTarget.organization.name} (${categoryLabel(editTarget.organization.serviceType)})`
              : 'None'}. It comes from the driver&apos;s vehicle and is changed on the Vehicles page.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="drv-phone">Phone</Label>
              <Input
                id="drv-phone"
                value={form.phoneNumber}
                onChange={(e) => setForm((p) => ({
                  ...p, phoneNumber: cleanPhoneInput(e.target.value),
                }))}
                placeholder={PHONE_PLACEHOLDER}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drv-nic">NIC (optional)</Label>
              <Input
                id="drv-nic"
                value={form.nicNumber}
                onChange={(e) => setForm((p) => ({ ...p, nicNumber: e.target.value }))}
                placeholder="2000XXXXXXXX"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-licence">Licence card number (optional)</Label>
            <Input
              id="drv-licence"
              value={form.licenseCardNumber}
              onChange={(e) => setForm((p) => ({ ...p, licenseCardNumber: e.target.value }))}
              placeholder="BXXXXXXX"
              autoComplete="off"
            />
          </div>
        </div>
      </FormDialog>

      <FormDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => { if (!open && !resetPwM.isPending) { setResetTarget(null); setNewPassword(''); } }}
        title={`Reset ${resetTarget?.name || 'driver'}'s password`}
        submitLabel="Update Password"
        onSubmit={handleConfirmReset}
        pending={resetPwM.isPending}
        submitDisabled={!isOnline}
      >
        <div className="space-y-1.5">
          <Label htmlFor="drv-new-password">New password</Label>
          <PasswordInput
            id="drv-new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
        </div>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open && !deleteM.isPending) setDeleteTarget(null); }}
        title={`Retire ${deleteTarget?.name || 'this driver'}?`}
        description="This revokes their sign-in while keeping trip and boarding history. Unassign them from their vehicle first."
        confirmLabel="Retire Driver"
        destructive
        pending={deleteM.isPending}
        confirmDisabled={!isOnline}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmDialog
        open={Boolean(disableTarget)}
        onOpenChange={(open) => { if (!open && !updateM.isPending) setDisableTarget(null); }}
        title={`Disable ${disableTarget?.name || 'this driver'}?`}
        description="This immediately revokes their ability to sign in and drive. You can re-enable them at any time from this same menu."
        confirmLabel="Disable Driver"
        destructive
        pending={updateM.isPending}
        confirmDisabled={!isOnline}
        onConfirm={handleConfirmDisable}
      />

      {/* Read-only, and closed with a plain dismiss — there is nothing to
          submit. The sign-in ID is shown alongside because the password is
          useless without it, and the ID is the half managers reach for the
          enrollment key by mistake. */}
      <ConfirmDialog
        open={Boolean(viewedPassword)}
        onOpenChange={(open) => { if (!open) setViewedPassword(null); }}
        title={`${viewedPassword?.driver?.name || 'Driver'}'s sign-in details`}
        description="Give these to the driver so they can sign in to the driver app."
        confirmLabel="Done"
        onConfirm={() => setViewedPassword(null)}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Driver ID
            </p>
            <code className="block whitespace-nowrap rounded bg-surface-muted px-2 py-1.5 text-sm">
              {viewedPassword?.driver?.driverCode || 'No driver ID'}
            </code>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Password
            </p>
            <div className="flex items-center gap-2">
              <code
                data-testid="driver-password-value"
                className="flex-1 break-all rounded bg-surface-muted px-2 py-1.5 text-sm"
              >
                {viewedPassword?.password}
              </code>
              <Button size="sm" variant="ghost" onClick={handleCopyPassword}>Copy</Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            This view is recorded against your account. Reset the password instead of sharing
            it if the driver should be the only one who knows it.
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
