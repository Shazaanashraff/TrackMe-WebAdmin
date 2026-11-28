import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useOnlineStatus } from '@/hooks/use-online-status';
import {
  useAppReleaseHistory, useCreateAppRelease, useUpdateAppReleaseStatus,
} from '@/hooks/use-app-releases';

// Correctness and clear structure matter more than polish here — per the plan,
// the frontend will be refined by another developer later. This page is the
// ONLY way to register a release: there is no file-upload, the binary is
// committed by hand into public/downloads/ and the matching downloadUrl is
// filled in here (see docs/modules/APP_RELEASES.md).

const APPS = [
  { value: 'driver', label: 'Driver App' },
  { value: 'rider', label: 'Rider App' },
];

const EMPTY_FORM = {
  platform: 'android',
  version: '',
  versionCode: '',
  downloadUrl: '',
  releaseNotes: '',
  mandatory: false,
  fileSizeBytes: '',
};

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}

export function AppReleasesPage() {
  const isOnline = useOnlineStatus();
  const [app, setApp] = useState('driver');
  const [form, setForm] = useState(EMPTY_FORM);
  const [serverError, setServerError] = useState(null);

  const historyQ = useAppReleaseHistory(app);
  const createM = useCreateAppRelease();
  const statusM = useUpdateAppReleaseStatus();

  const rows = historyQ.data?.releases || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);

    if (!form.version.trim()) {
      setServerError('Version is required.');
      return;
    }
    if (!form.versionCode || Number.isNaN(Number(form.versionCode))) {
      setServerError('Version code must be a number.');
      return;
    }
    if (!form.downloadUrl.trim()) {
      setServerError('Download URL is required.');
      return;
    }

    try {
      await createM.mutateAsync({
        app,
        platform: form.platform,
        version: form.version.trim(),
        versionCode: Number(form.versionCode),
        downloadUrl: form.downloadUrl.trim(),
        releaseNotes: form.releaseNotes.trim(),
        mandatory: form.mandatory,
        ...(form.fileSizeBytes ? { fileSizeBytes: Number(form.fileSizeBytes) } : {}),
      });
      toast('Release registered');
      setForm(EMPTY_FORM);
    } catch (err) {
      setServerError(err?.message || 'Failed to register release');
    }
  };

  const handleToggleStatus = async (row) => {
    try {
      await statusM.mutateAsync({ id: row._id, isActive: !row.isActive });
      toast(row.isActive ? 'Release retracted' : 'Release reactivated');
    } catch (err) {
      toast(err?.message || 'Failed to update release');
    }
  };

  const columns = useMemo(() => [
    { id: 'version', header: 'Version', accessorKey: 'version' },
    { id: 'platform', header: 'Platform', accessorKey: 'platform' },
    { id: 'versionCode', header: 'Version code', accessorKey: 'versionCode' },
    {
      id: 'createdAt',
      header: 'Created',
      accessorKey: 'createdAt',
      cell: (info) => formatDate(info.getValue()),
    },
    {
      id: 'isActive',
      header: 'Status',
      accessorKey: 'isActive',
      cell: (info) => (
        <StatusBadge status={info.getValue() ? 'active' : 'suspended'} label={info.getValue() ? 'Active' : 'Retracted'} />
      ),
    },
    {
      id: 'actions',
      header: '',
      accessorKey: '_id',
      enableSorting: false,
      cell: (info) => {
        const row = info.row.original;
        const toggling = statusM.isPending && statusM.variables?.id === row._id;
        return (
          <Button
            size="sm"
            variant="outline"
            disabled={toggling || !isOnline}
            title={isOnline ? undefined : 'Unavailable offline'}
            onClick={() => handleToggleStatus(row)}
          >
            {row.isActive ? 'Retract' : 'Reactivate'}
          </Button>
        );
      },
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [statusM.isPending, statusM.variables, isOnline]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="App Releases"
        description="Register new driver/rider app builds and manage which releases are live on the landing page."
      />

      <Tabs value={app} onValueChange={setApp}>
        <TabsList>
          {APPS.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>{item.label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border p-4">
        <h2 className="text-lg font-semibold text-foreground">Register a new release</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="rel-platform" required>Platform</Label>
            <Select
              value={form.platform}
              onValueChange={(value) => setForm((p) => ({ ...p, platform: value }))}
            >
              <SelectTrigger id="rel-platform">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="android">Android</SelectItem>
                <SelectItem value="ios">iOS</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rel-version" required>Version</Label>
            <Input
              id="rel-version"
              value={form.version}
              onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
              placeholder="1.2.0"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rel-version-code" required>Version code</Label>
            <Input
              id="rel-version-code"
              type="number"
              value={form.versionCode}
              onChange={(e) => setForm((p) => ({ ...p, versionCode: e.target.value }))}
              placeholder="12"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rel-file-size">File size (bytes)</Label>
            <Input
              id="rel-file-size"
              type="number"
              value={form.fileSizeBytes}
              onChange={(e) => setForm((p) => ({ ...p, fileSizeBytes: e.target.value }))}
              placeholder="44040192"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rel-url" required>Download URL</Label>
            <Input
              id="rel-url"
              value={form.downloadUrl}
              onChange={(e) => setForm((p) => ({ ...p, downloadUrl: e.target.value }))}
              placeholder="/downloads/trackme-driver-1.2.0.apk or a TestFlight link"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rel-notes">Release notes</Label>
            <Textarea
              id="rel-notes"
              value={form.releaseNotes}
              onChange={(e) => setForm((p) => ({ ...p, releaseNotes: e.target.value }))}
              placeholder="What changed in this release"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              id="rel-mandatory"
              checked={form.mandatory}
              onCheckedChange={(checked) => setForm((p) => ({ ...p, mandatory: Boolean(checked) }))}
            />
            <Label htmlFor="rel-mandatory">Mandatory update</Label>
          </div>
        </div>

        {serverError && <p className="text-sm text-status-danger">{serverError}</p>}

        <Button type="submit" disabled={createM.isPending || !isOnline}>
          {createM.isPending ? 'Registering…' : 'Register release'}
        </Button>
      </form>

      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Release history — {APPS.find((a) => a.value === app)?.label}
        </h2>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={historyQ.isLoading}
          error={historyQ.error}
          onRetry={historyQ.refetch}
          emptyTitle="No releases yet"
          emptyDescription="Register the first release above."
          totalCount={rows.length}
        />
      </div>
    </div>
  );
}
