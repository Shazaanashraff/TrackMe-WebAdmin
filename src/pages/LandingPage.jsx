import { lazy, Suspense } from 'react';
import { HeroSection } from '@/components/landing/HeroSection';
import { OverviewSection } from '@/components/landing/OverviewSection';
import { RoleSplitSection } from '@/components/landing/RoleSplitSection';
import { ClosingCtaSection } from '@/components/landing/ClosingCtaSection';
import { useInView } from '@/hooks/use-in-view';

// Lazy-loaded so neither its JS chunk nor its `getAppReleases()` API call
// happens until the visitor has scrolled near it (see LazyAppDownloads below).
const AppDownloadsSection = lazy(() =>
  import('@/components/landing/AppDownloadsSection').then((m) => ({ default: m.AppDownloadsSection })));

function LazyAppDownloads() {
  const [ref, isInView] = useInView({ rootMargin: '200px' });

  return (
    <div ref={ref}>
      {isInView ? (
        <Suspense fallback={<div className="landing-dark bg-[var(--lp-bg)] min-h-[200px]" aria-hidden="true" />}>
          <AppDownloadsSection />
        </Suspense>
      ) : (
        <div className="min-h-[200px]" aria-hidden="true" />
      )}
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="landing-dark">
      <HeroSection />
      <OverviewSection />
      <LazyAppDownloads />
      <RoleSplitSection />
      <ClosingCtaSection />
    </div>
  );
}
