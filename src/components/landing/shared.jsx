import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Shared primitives used by multiple landing sections. Deliberately NOT the
// app's `src/components/ui/` Button/Card — those are hard-wired to the global
// semantic tokens (`bg-primary`, etc.) that follow the app's light/dark
// toggle, which this public page intentionally ignores in favor of the
// fixed `--lp-*` variables (see docs/modules/LANDING.md).

export function FeatureCard({ icon: Icon, title, description, span }) {
  return (
    <div
      className={`rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 flex flex-col gap-3 ${span || ''}`}
    >
      <Icon className="h-6 w-6 text-[var(--lp-primary)]" aria-hidden="true" />
      <h3 className="font-heading text-lg font-semibold text-[var(--lp-foreground)]">{title}</h3>
      <p className="text-sm text-[var(--lp-muted-foreground)] leading-relaxed">{description}</p>
    </div>
  );
}

export function SignInLink({ className = '', children = 'Sign In' }) {
  return (
    <Link
      to="/login"
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--lp-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--lp-primary-foreground)] transition-colors hover:bg-[var(--lp-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--lp-bg)] ${className}`}
    >
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
