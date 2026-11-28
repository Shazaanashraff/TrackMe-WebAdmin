import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppDownloadsSection } from '../AppDownloadsSection';
import { adminApi } from '@/api';

vi.mock('@/api', () => ({
  adminApi: {
    getAppReleases: vi.fn(),
  },
}));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AppDownloadsSection />
    </QueryClientProvider>,
  );
}

describe('AppDownloadsSection', () => {
  it('renders both app cards with Android download links when releases exist for each', async () => {
    adminApi.getAppReleases.mockResolvedValue({
      releases: [
        {
          _id: 'r1', app: 'driver', platform: 'android', version: '1.2.0',
          downloadUrl: '/downloads/driver-1.2.0.apk', fileSizeBytes: 44040192, isActive: true,
        },
        {
          _id: 'r2', app: 'rider', platform: 'android', version: '2.0.1',
          downloadUrl: '/downloads/rider-2.0.1.apk', fileSizeBytes: 20971520, isActive: true,
        },
      ],
    });

    setup();

    expect(screen.getByRole('heading', { name: /driver app/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /rider app/i })).toBeInTheDocument();

    const driverLink = await screen.findByRole('link', { name: /v1\.2\.0.*42 MB/i });
    expect(driverLink).toHaveAttribute('href', '/downloads/driver-1.2.0.apk');
    expect(driverLink).toHaveAttribute('download');

    const riderLink = screen.getByRole('link', { name: /v2\.0\.1.*20 MB/i });
    expect(riderLink).toHaveAttribute('href', '/downloads/rider-2.0.1.apk');
  });

  it('shows an "Open in TestFlight" link when an iOS release exists', async () => {
    adminApi.getAppReleases.mockResolvedValue({
      releases: [
        {
          _id: 'r1', app: 'driver', platform: 'ios', version: '1.2.0',
          downloadUrl: 'https://testflight.apple.com/join/abc123', isActive: true,
        },
      ],
    });

    setup();

    const link = await screen.findByRole('link', { name: /open in testflight/i });
    expect(link).toHaveAttribute('href', 'https://testflight.apple.com/join/abc123');
    expect(link).not.toHaveAttribute('download');
  });

  it('shows "Coming soon" for a platform with no release yet, without erroring', async () => {
    adminApi.getAppReleases.mockResolvedValue({ releases: [] });

    setup();

    const comingSoon = await screen.findAllByText(/coming soon/i);
    // Two apps × two platforms, none released.
    expect(comingSoon).toHaveLength(4);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('does not throw and shows "Coming soon" when the fetch fails', async () => {
    adminApi.getAppReleases.mockRejectedValue(new Error('Request failed'));

    setup();

    const comingSoon = await screen.findAllByText(/coming soon/i);
    expect(comingSoon.length).toBeGreaterThan(0);
  });
});
