import { Apple, Smartphone } from 'lucide-react';
import { useAppReleases } from '@/hooks/use-app-releases';

const APPS = [
  { key: 'driver', title: 'Driver App', description: 'For drivers to start a trip and share live location.' },
  { key: 'rider', title: 'Rider App', description: 'For passengers to track buses and board with a QR pass.' },
];

function formatFileSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return null;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

function findRelease(releases, app, platform) {
  return releases.find((release) => release.app === app && release.platform === platform) || null;
}

function DownloadButton({ release, platform }) {
  if (!release) {
    return (
      <span
        className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-4 py-2.5 text-sm font-medium text-[var(--lp-muted-foreground)] opacity-60"
        aria-disabled="true"
      >
        {platform === 'android' ? <Smartphone className="h-4 w-4" aria-hidden="true" /> : <Apple className="h-4 w-4" aria-hidden="true" />}
        Coming soon
      </span>
    );
  }

  if (platform === 'android') {
    const size = formatFileSize(release.fileSizeBytes);
    return (
      <a
        href={release.downloadUrl}
        download
        className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--lp-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--lp-primary-foreground)] transition-colors hover:bg-[var(--lp-primary-hover)]"
      >
        <Smartphone className="h-4 w-4" aria-hidden="true" />
        v{release.version}{size ? ` · ${size}` : ''}
      </a>
    );
  }

  return (
    <a
      href={release.downloadUrl}
      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--lp-foreground)]/25 px-4 py-2.5 text-sm font-medium text-[var(--lp-foreground)] transition-colors hover:bg-[var(--lp-foreground)]/10"
    >
      <Apple className="h-4 w-4" aria-hidden="true" />
      Open in TestFlight
    </a>
  );
}

function AppCard({ appKey, title, description, releases }) {
  const androidRelease = findRelease(releases, appKey, 'android');
  const iosRelease = findRelease(releases, appKey, 'ios');

  return (
    <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 flex flex-col gap-4">
      <div>
        <h3 className="font-heading text-lg font-semibold text-[var(--lp-foreground)]">{title}</h3>
        <p className="mt-1 text-sm text-[var(--lp-muted-foreground)] leading-relaxed">{description}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <DownloadButton release={androidRelease} platform="android" />
        <DownloadButton release={iosRelease} platform="ios" />
      </div>
    </div>
  );
}

export function AppDownloadsSection() {
  const releasesQ = useAppReleases();
  const releases = releasesQ.data?.releases || [];

  return (
    <section className="landing-dark bg-[var(--lp-bg)] px-6 py-24 md:px-12">
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--lp-primary)]">
          Get the apps
        </p>
        <h2 className="mt-2 max-w-2xl font-heading text-3xl font-bold text-[var(--lp-foreground)] sm:text-4xl">
          Download TrackMe for drivers and riders.
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {APPS.map((app) => (
            <AppCard
              key={app.key}
              appKey={app.key}
              title={app.title}
              description={app.description}
              releases={releases}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
