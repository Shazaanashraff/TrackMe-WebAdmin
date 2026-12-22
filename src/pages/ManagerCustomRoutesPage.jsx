import { useMemo, useState } from 'react';
import { Waypoints } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { journeyLabel, JOURNEY_HINT } from '@/lib/journey';
import { Button } from '@/components/ui/button';
import { CustomRoutePreviewModal } from '@/components/CustomRoutePreviewModal';
import { useOnlineStatus } from '@/hooks/use-online-status';
import {
  useCustomRoutes,
  useCustomRoute,
  useConfirmCustomRoute,
  useRecordMoreRides,
  useReRecordCustomRoute,
} from '@/hooks/use-custom-routes';

// Where a custom route is in its life, in the words a manager would use.
export function routeStateLabel(route) {
  if (route.status === 'RECORDING' && route.hasLiveLine && route.routeName && route.routeName !== 'Recording…') {
    // A live route the manager sent back for re-recording stays live for riders.
    return `Live · re-recording ride ${Math.min(route.acceptedRuns + 1, route.requiredRuns)} of ${route.requiredRuns}`;
  }
  if (route.status === 'RECORDING') {
    return `Recording · ride ${Math.min(route.acceptedRuns + 1, route.requiredRuns)} of ${route.requiredRuns}`;
  }
  if (route.status === 'PENDING_REVIEW') return 'Ready to review';
  return 'Live';
}

const errorMessage = (err, fallback) => err?.message || fallback;

export function ManagerCustomRoutesPage() {
  const isOnline = useOnlineStatus();
  const routesQ = useCustomRoutes();
  const routes = routesQ.data?.data || [];

  const [reviewId, setReviewId] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [reRecordTarget, setReRecordTarget] = useState(null);

  const detailQ = useCustomRoute(reviewId, { enabled: Boolean(reviewId) });
  const confirm = useConfirmCustomRoute();
  const recordMore = useRecordMoreRides();
  const reRecord = useReRecordCustomRoute();

  const closeReview = () => {
    setReviewId(null);
    setReviewError('');
  };

  const handleConfirm = (payload) => {
    setReviewError('');
    confirm.mutate(payload, {
      onSuccess: () => {
        toast.success(`${payload.routeName} is live`);
        closeReview();
      },
      onError: (err) => setReviewError(errorMessage(err, 'Could not confirm this route')),
    });
  };

  const handleRecordMore = ({ routeId, extraRuns }) => {
    setReviewError('');
    recordMore.mutate({ routeId, extraRuns }, {
      onSuccess: () => {
        toast.success(`Your driver will record ${extraRuns} more ${extraRuns === 1 ? 'ride' : 'rides'}`);
        closeReview();
      },
      onError: (err) => setReviewError(errorMessage(err, 'Could not ask for more rides')),
    });
  };

  const handleReRecord = () => {
    if (!reRecordTarget) return;
    reRecord.mutate(reRecordTarget.routeId, {
      onSuccess: () => {
        toast.success('Recording started again. The current route stays live until you confirm the new one.');
        setReRecordTarget(null);
      },
      onError: (err) => {
        toast.error(errorMessage(err, 'Could not start re-recording'));
        setReRecordTarget(null);
      },
    });
  };

  const columns = useMemo(() => [
    {
      id: 'route',
      header: 'Route',
      accessorKey: 'routeName',
      cell: ({ row }) => {
        const route = row.original;
        // A live route being re-recorded keeps its name: riders still use it.
        const named = route.routeName && route.routeName !== 'Recording…'
          && (route.status === 'ACTIVE' || route.hasLiveLine);
        return (
          <div>
            <span className="font-medium">{named ? route.routeName : 'Not named yet'}</span>
            <div className="text-xs font-mono text-muted-foreground">{route.routeId}</div>
            {journeyLabel(route) ? (
              <Badge variant="outline" className="mt-1" data-testid="route-journey" title={JOURNEY_HINT[journeyLabel(route)]}>
                {journeyLabel(route)}
              </Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'vehicle',
      header: 'Vehicle / driver',
      enableSorting: false,
      cell: ({ row }) => {
        const { vehicle, driver } = row.original;
        if (!vehicle) return <span className="text-muted-foreground">No vehicle</span>;
        return (
          <div>
            <span className="font-medium">{vehicle.vehicleName}</span>
            {driver?.name && <div className="text-xs text-muted-foreground">{driver.name}</div>}
          </div>
        );
      },
    },
    {
      id: 'state',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => {
        const route = row.original;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={route.status === 'ACTIVE' ? 'default' : 'secondary'}>{routeStateLabel(route)}</Badge>
            {route.warning === 'RUNS_DISAGREE' && route.status === 'PENDING_REVIEW' ? (
              <Badge variant="outline">Rides differ</Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'progress',
      header: 'Rides',
      accessorKey: 'acceptedRuns',
      cell: ({ row }) => `${row.original.acceptedRuns} of ${row.original.requiredRuns}`,
    },
    {
      id: 'distance',
      header: 'Distance',
      accessorKey: 'distance',
      cell: (i) => (i.getValue() ? `${i.getValue()} km` : '-'),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => {
        const route = row.original;
        if (route.status === 'PENDING_REVIEW') {
          return (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setReviewId(route.routeId)}>Review</Button>
            </div>
          );
        }
        if (route.status === 'ACTIVE') {
          return (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                disabled={!isOnline}
                title={isOnline ? undefined : 'Unavailable offline'}
                onClick={() => setReRecordTarget(route)}
              >
                Re-record
              </Button>
            </div>
          );
        }
        return null;
      },
    },
  ], [isOnline]);

  return (
    <div>
      <PageHeader
        title="Custom routes"
        description="Routes your drivers record by driving them. After the last ride you review the road line and confirm it."
      />

      <DataTable
        columns={columns}
        data={routes}
        isLoading={routesQ.isLoading}
        error={routesQ.error}
        onRetry={() => routesQ.refetch()}
        emptyIcon={Waypoints}
        emptyTitle="No custom routes yet"
        emptyDescription="Choose “Custom route” when you add a vehicle, and its driver records the route on their first few rides."
        renderMobileCard={(route) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {route.status === 'ACTIVE' && route.routeName ? route.routeName : 'Not named yet'}
                </div>
                <div className="text-xs font-mono text-muted-foreground">{route.routeId}</div>
                {journeyLabel(route) ? (
                  <Badge variant="outline" className="mt-1" data-testid="route-journey">{journeyLabel(route)}</Badge>
                ) : null}
              </div>
              <Badge variant={route.status === 'ACTIVE' ? 'default' : 'secondary'}>{routeStateLabel(route)}</Badge>
            </div>
            <div className="text-xs text-muted-foreground">
              {route.vehicle?.vehicleName || 'No vehicle'}{route.driver?.name ? ` · ${route.driver.name}` : ''}
              {' · '}{route.acceptedRuns} of {route.requiredRuns} rides
            </div>
            {route.status === 'PENDING_REVIEW' ? (
              <Button size="sm" onClick={() => setReviewId(route.routeId)}>Review</Button>
            ) : null}
            {route.status === 'ACTIVE' ? (
              <Button size="sm" variant="outline" disabled={!isOnline} onClick={() => setReRecordTarget(route)}>Re-record</Button>
            ) : null}
          </div>
        )}
      />

      <CustomRoutePreviewModal
        open={Boolean(reviewId)}
        route={detailQ.data?.data
          ? { ...detailQ.data.data, journey: journeyLabel(routes.find((r) => r.routeId === reviewId)) }
          : undefined}
        loading={detailQ.isLoading}
        saving={confirm.isPending || recordMore.isPending}
        error={reviewError || (detailQ.error ? errorMessage(detailQ.error, 'Could not load this route') : '')}
        onClose={closeReview}
        onConfirm={handleConfirm}
        onRecordMore={handleRecordMore}
      />

      <ConfirmDialog
        open={Boolean(reRecordTarget)}
        onOpenChange={(open) => { if (!open) setReRecordTarget(null); }}
        title="Record this route again?"
        description={`${reRecordTarget?.routeName || 'This route'} stays live for riders. Your driver records ${reRecordTarget?.requiredRuns ?? 5} new rides, and the new line replaces the current one only when you confirm it.`}
        confirmLabel="Start re-recording"
        pending={reRecord.isPending}
        onConfirm={handleReRecord}
      />
    </div>
  );
}
