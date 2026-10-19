import { SignInLink } from './shared';

export function RoleSplitSection() {
  return (
    <section className="landing-dark grid grid-cols-1 bg-[var(--lp-bg)] md:grid-cols-2">
      <div className="border-b border-[var(--lp-border)] px-6 py-16 md:border-b-0 md:border-r md:px-12 md:py-24">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--lp-primary)]">
          For fleet operators
        </p>
        <h3 className="mt-2 font-heading text-2xl font-bold text-[var(--lp-foreground)] sm:text-3xl">
          Manager Portal
        </h3>
        <p className="mt-4 max-w-md text-[var(--lp-muted-foreground)]">
          Manage your own vehicles, drivers, and enrollment requests. Every view is scoped to
          your fleet — never another manager&apos;s.
        </p>
        <SignInLink className="mt-6" />
      </div>
      <div className="px-6 py-16 md:px-12 md:py-24">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--lp-primary)]">
          For the organization
        </p>
        <h3 className="mt-2 font-heading text-2xl font-bold text-[var(--lp-foreground)] sm:text-3xl">
          Super Admin
        </h3>
        <p className="mt-4 max-w-md text-[var(--lp-muted-foreground)]">
          Oversee every manager, route, and vehicle across the network, and review operations
          end to end.
        </p>
        <SignInLink className="mt-6" />
      </div>
    </section>
  );
}
