import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppReleasesPage } from '../AppReleasesPage';
import { adminApi } from '@/api';

vi.mock('@/api', () => ({
  adminApi: {
    getAppReleaseHistory: vi.fn(),
    createAppRelease: vi.fn(),
    updateAppReleaseStatus: vi.fn(),
  },
}));

vi.mock('sonner', () => ({
  toast: vi.fn(),
}));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AppReleasesPage />
    </QueryClientProvider>,
  );
}

describe('AppReleasesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminApi.getAppReleaseHistory.mockResolvedValue({
      releases: [
        {
          _id: 'r1', app: 'driver', platform: 'android', version: '1.0.0', versionCode: 1,
          createdAt: '2026-01-01T00:00:00.000Z', isActive: true,
        },
      ],
    });
  });

  it('defaults to the driver tab and loads its history', async () => {
    setup();

    expect(await screen.findByText('1.0.0')).toBeInTheDocument();
    expect(adminApi.getAppReleaseHistory).toHaveBeenCalledWith('driver');
  });

  it('submits the form with the correct payload', async () => {
    adminApi.createAppRelease.mockResolvedValue({ _id: 'new', isActive: true });
    const user = userEvent.setup();
    setup();

    await screen.findByText('1.0.0');

    await user.type(screen.getByLabelText(/^version$/i), '1.1.0');
    await user.type(screen.getByLabelText(/version code/i), '2');
    await user.type(screen.getByLabelText(/download url/i), '/downloads/driver-1.1.0.apk');
    await user.type(screen.getByLabelText(/release notes/i), 'Bug fixes');
    await user.click(screen.getByLabelText(/mandatory update/i));

    await user.click(screen.getByRole('button', { name: /register release/i }));

    await waitFor(() => expect(adminApi.createAppRelease).toHaveBeenCalledWith({
      app: 'driver',
      platform: 'android',
      version: '1.1.0',
      versionCode: 2,
      downloadUrl: '/downloads/driver-1.1.0.apk',
      releaseNotes: 'Bug fixes',
      mandatory: true,
    }));
  });

  it('renders the history table with version, platform, versionCode, createdAt, and status', async () => {
    setup();

    expect(await screen.findByText('1.0.0')).toBeInTheDocument();
    expect(screen.getByText('android')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('calls updateAppReleaseStatus when the toggle button is clicked', async () => {
    adminApi.updateAppReleaseStatus.mockResolvedValue({ _id: 'r1', isActive: false });
    const user = userEvent.setup();
    setup();

    await screen.findByText('1.0.0');
    await user.click(screen.getByRole('button', { name: /retract/i }));

    await waitFor(() => expect(adminApi.updateAppReleaseStatus).toHaveBeenCalledWith('r1', false));
  });

  it('switches to the rider tab and fetches rider history', async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByText('1.0.0');

    adminApi.getAppReleaseHistory.mockResolvedValue({ releases: [] });
    await user.click(screen.getByRole('tab', { name: /rider app/i }));

    await waitFor(() => expect(adminApi.getAppReleaseHistory).toHaveBeenCalledWith('rider'));
  });
});
