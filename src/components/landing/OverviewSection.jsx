import {
  Bell, Building2, GraduationCap, Landmark, Lock, MapPin, QrCode, Route as RouteIcon, School, Users,
} from 'lucide-react';
import { FeatureCard } from './shared';

const FEATURES = [
  {
    icon: MapPin,
    title: 'Live tracking',
    description: 'Every vehicle reports its position in real time, so a rider always knows how far out their bus is — not just where the route usually goes.',
    span: 'lg:col-span-2 lg:row-span-2',
  },
  {
    icon: RouteIcon,
    title: 'Route catalogue',
    description: 'A managed set of routes and stops, shared across every app so schedules stay consistent for riders, drivers, and managers alike.',
  },
  {
    icon: QrCode,
    title: 'QR attendance',
    description: "A driver scans a rider's pass at boarding — no manual roll call, and a clean record of who rode which trip.",
  },
  {
    icon: Lock,
    title: 'Private routes',
    description: 'Organizations run their own invite-only routes behind a join code, approved by their own manager before a rider ever boards.',
  },
  {
    icon: Users,
    title: 'Fleet & driver management',
    description: "Managers see only their own vehicles and drivers — onboarding, assignments, and status, scoped to their fleet.",
  },
  {
    icon: Bell,
    title: 'Real-time alerts',
    description: 'Delays, route changes, and arrivals surface the moment they happen, not after the fact.',
  },
];

// Simple text cards for "who it's for" — plain, no icons-as-decoration
// overengineering; another developer refines visuals later.
const USE_CASES = [
  {
    icon: GraduationCap,
    title: 'University shuttle fleets',
    description: 'Give students live ETAs for campus shuttles instead of a fixed printed schedule.',
  },
  {
    icon: Building2,
    title: 'Corporate commuter shuttles',
    description: 'Run private, invite-only routes for employees commuting between offices and transit hubs.',
  },
  {
    icon: School,
    title: 'School transport',
    description: 'Let parents and staff see exactly where a school bus is, with attendance tracked at boarding.',
  },
  {
    icon: Landmark,
    title: 'City/public transit operators',
    description: 'Operate a public route catalogue at city scale with a real fleet dashboard behind it.',
  },
];

export function OverviewSection() {
  return (
    <section id="overview" className="landing-light bg-[var(--lp-bg)] px-6 py-24 md:px-12">
      <div className="mx-auto max-w-6xl">
        {/* ─── What TrackMe gives you ─────────────────────────────────── */}
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--lp-primary)]">
          What TrackMe gives you
        </p>
        <h2 className="mt-2 max-w-2xl font-heading text-3xl font-bold text-[var(--lp-foreground)] sm:text-4xl">
          Everything your commute needs, in one place.
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:auto-rows-[minmax(0,1fr)]">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} {...feature} />
          ))}
        </div>

        {/* ─── Who it's for ───────────────────────────────────────────── */}
        <p className="mt-20 text-sm font-semibold uppercase tracking-wide text-[var(--lp-primary)]">
          Who it&apos;s for
        </p>
        <h3 className="mt-2 max-w-2xl font-heading text-2xl font-bold text-[var(--lp-foreground)] sm:text-3xl">
          Built for any fleet that moves people on a schedule.
        </h3>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((useCase) => (
            <FeatureCard key={useCase.title} {...useCase} />
          ))}
        </div>
      </div>
    </section>
  );
}
