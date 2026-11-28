import { SignInLink } from './shared';

export function ClosingCtaSection() {
  return (
    <footer className="landing-dark bg-[var(--lp-bg)] px-6 py-20 text-center md:px-12">
      <h2 className="font-heading text-3xl font-bold text-[var(--lp-foreground)] sm:text-4xl">
        Ready to get moving?
      </h2>
      <p className="mx-auto mt-3 max-w-md text-[var(--lp-muted-foreground)]">
        Sign in with your TrackMe administrative account to get started.
      </p>
      <div className="mt-8 flex justify-center">
        <SignInLink />
      </div>
      <p className="mt-16 text-xs text-[var(--lp-muted-foreground)]">
        © {new Date().getFullYear()} TrackMe
      </p>
    </footer>
  );
}
