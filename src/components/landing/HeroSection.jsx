import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { SignInLink } from './shared';

const HERO_VIDEO_SRC = '/90408-626004752.mp4';
const HERO_POSTER_SRC = '/landing-hero-poster.jpg';

export function HeroSection() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const videoRef = useRef(null);

  // React sets `muted` as a DOM property during commit, which can land just
  // after the browser's own autoplay-gating check on the `autoplay`
  // attribute — the video silently never starts because it looked unmuted
  // at that instant. Forcing `.muted` and `.play()` explicitly once the node
  // exists sidesteps the race entirely (facebook/react#10389). `.catch` is
  // a no-op guard for browsers/extensions that block autoplay outright.
  useEffect(() => {
    if (prefersReducedMotion || !videoRef.current) return;
    videoRef.current.muted = true;
    videoRef.current.play()?.catch(() => {});
  }, [prefersReducedMotion]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--lp-bg)]">
      {prefersReducedMotion ? (
        <img
          src={HERO_POSTER_SRC}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          src={HERO_VIDEO_SRC}
          poster={HERO_POSTER_SRC}
          aria-hidden="true"
          autoPlay
          muted
          loop
          playsInline
        />
      )}

      {/* Scrim: dark at the edges (nav legibility up top, headline/CTA down
          low) fading toward the middle so the video stays visible. */}
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--lp-bg)]/80 via-transparent to-[var(--lp-bg)]/90" />

      <header className="relative z-10 flex items-center justify-between px-6 py-6 md:px-12">
        <span className="font-heading text-lg font-bold text-[var(--lp-foreground)]">TrackMe</span>
        <Link
          to="/login"
          className="rounded-lg border border-[var(--lp-foreground)]/25 px-4 py-2 text-sm font-medium text-[var(--lp-foreground)] transition-colors hover:bg-[var(--lp-foreground)]/10"
        >
          Sign In
        </Link>
      </header>

      <div className="relative z-10 flex min-h-[calc(100vh-88px)] max-w-4xl flex-col justify-end gap-6 px-6 pb-20 md:px-12">
        <span className="inline-flex w-fit items-center rounded-full border border-[var(--lp-primary)]/40 bg-[var(--lp-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--lp-primary)]">
          Live GPS tracking for Sri Lanka&apos;s bus network
        </span>
        <h1 className="font-heading text-4xl font-bold leading-[1.05] text-[var(--lp-foreground)] sm:text-6xl">
          Know exactly where your bus is.
        </h1>
        <p className="max-w-xl text-lg text-[var(--lp-muted-foreground)]">
          TrackMe gives riders live vehicle positions, managers a real fleet dashboard, and
          organizations their own private routes — all from one platform.
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <SignInLink />
          <a
            href="#overview"
            className="text-sm font-medium text-[var(--lp-foreground)]/70 underline-offset-4 hover:text-[var(--lp-foreground)] hover:underline"
          >
            See what&apos;s inside
          </a>
        </div>
      </div>
    </div>
  );
}
