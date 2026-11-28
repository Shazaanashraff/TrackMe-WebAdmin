import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LandingPage } from '../LandingPage';
import { adminApi } from '@/api';

// The public "/" page: renders for an unauthenticated visitor (App.jsx's
// RootRoute), so it must never require auth/api context. Covers the hero's
// video/poster swap on `prefers-reduced-motion` (index.css's global rule only
// zeroes CSS animation/transition durations — it has no effect on an
// autoplaying <video>, so LandingPage has to handle that itself), that every
// CTA actually points at /login, and that the lazy-mounted AppDownloadsSection
// does not render (or fetch) until it is scrolled into view.

vi.mock('@/api', () => ({
  adminApi: {
    getAppReleases: vi.fn(),
  },
}));

const mockViewport = (prefersReducedMotion) => {
  vi.stubGlobal('matchMedia', vi.fn((query) => ({
    matches: prefersReducedMotion,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  })));
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup() {
  adminApi.getAppReleases.mockResolvedValue({ releases: [] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LandingPage', () => {
  it('renders the hero headline and feature sections', () => {
    mockViewport(false);
    setup();

    expect(screen.getByRole('heading', { level: 1, name: /know exactly where your bus is/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /live tracking/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /qr attendance/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /private routes/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /manager portal/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /super admin/i })).toBeInTheDocument();
  });

  it('renders the "who it\'s for" use-case cards in the Overview section', () => {
    mockViewport(false);
    setup();

    expect(screen.getByRole('heading', { name: /university shuttle fleets/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /corporate commuter shuttles/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /school transport/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /city\/public transit operators/i })).toBeInTheDocument();
  });

  it('every Sign In call-to-action links to /login', () => {
    mockViewport(false);
    setup();

    const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
    expect(signInLinks.length).toBeGreaterThan(1);
    signInLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', '/login');
    });
  });

  it('plays a looped, muted background video by default', () => {
    mockViewport(false);
    const { container } = setup();

    const video = container.querySelector('video');
    expect(video).toBeInTheDocument();
    // `src`/`muted`/`loop`/`playsInline` are set as DOM properties (not
    // reflected HTML attributes) by React on <video>, so assert via the
    // element's properties rather than getAttribute/toHaveAttribute.
    expect(video.getAttribute('src')).toBe('/90408-626004752.mp4');
    expect(video.getAttribute('poster')).toBe('/landing-hero-poster.jpg');
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.autoplay).toBe(true);
  });

  it('falls back to the static poster image when the visitor prefers reduced motion', () => {
    mockViewport(true);
    const { container } = setup();

    expect(container.querySelector('video')).not.toBeInTheDocument();
    const poster = container.querySelector('img');
    expect(poster).toHaveAttribute('src', '/landing-hero-poster.jpg');
  });

  it('the hero anchor link to the overview section points at #overview', () => {
    mockViewport(false);
    setup();

    expect(screen.getByRole('link', { name: /see what's inside/i })).toHaveAttribute('href', '#overview');
  });

  it('does not mount AppDownloadsSection (or fetch releases) until it scrolls into view', async () => {
    mockViewport(false);
    // No IntersectionObserver on window — simulate it so use-in-view's
    // non-default branch runs and we can control when it fires.
    let observedCallback;
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', vi.fn((callback) => {
      observedCallback = callback;
      return { observe: vi.fn(), unobserve: vi.fn(), disconnect };
    }));

    setup();

    // Not in the DOM/accessibility tree immediately on load.
    expect(screen.queryByRole('heading', { name: /download trackme/i })).not.toBeInTheDocument();
    expect(adminApi.getAppReleases).not.toHaveBeenCalled();

    // Simulate scrolling near the section.
    observedCallback([{ isIntersecting: true }]);

    expect(await screen.findByRole('heading', { name: /download trackme/i })).toBeInTheDocument();
    await waitFor(() => expect(adminApi.getAppReleases).toHaveBeenCalled());
  });
});
