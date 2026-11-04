import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ColorModeProvider } from '@/theme/ColorMode';
import { AppShell } from '../AppShell';

vi.mock('@/hooks/use-enrollment-requests', () => ({
  useEnrollmentRequestCount: vi.fn(() => ({ data: 0 })),
}));

vi.mock('@/hooks/use-custom-routes', () => ({
  useCustomRoutePendingCount: vi.fn(() => ({ data: 0 })),
}));

import { useEnrollmentRequestCount } from '@/hooks/use-enrollment-requests';
import { useCustomRoutePendingCount } from '@/hooks/use-custom-routes';

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderShell({ role = 'super-admin', path = '/dashboard', onLogout, onRefresh } = {}) {
  const logout = onLogout ?? vi.fn();
  const refresh = onRefresh ?? vi.fn();
  return render(
    <QueryClientProvider client={makeClient()}>
      <ColorModeProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              element={
                <AppShell
                  user={{ role, email: 'test@trackme.com' }}
                  onLogout={logout}
                  onRefresh={refresh}
                />
              }
            >
              <Route path="/dashboard" element={<div>sa dashboard</div>} />
              <Route path="/managers" element={<div>managers page</div>} />
              <Route path="/manager/dashboard" element={<div>mgr dashboard</div>} />
              <Route path="/manager/route-approvals" element={<div>approvals page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ColorModeProvider>
    </QueryClientProvider>,
  );
}

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset per test: mockReturnValue otherwise leaks a count into later cases.
    useEnrollmentRequestCount.mockReset();
    useEnrollmentRequestCount.mockReturnValue({ data: 0 });
  });

  it('renders super-admin nav links', () => {
    renderShell({ role: 'super-admin', path: '/dashboard' });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Managers' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Operations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Routes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Releases' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
  });

  it('does not offer Releases to a manager', () => {
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.queryByRole('link', { name: 'Releases' })).toBeNull();
  });

  it('renders manager nav links', () => {
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vehicles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Live tracking' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drivers' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Enrollments' })).toBeInTheDocument();
  });

  // The Enrollment form configures an organization's rider fields, and a
  // manager's own `organization` is only ever set by a super-admin, so the page
  // was unreachable for most managers. Removed 2026-09-23; it stays in
  // SUPER_ADMIN_NAV.
  it('does not offer the Enrollment form to a manager', () => {
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.queryByRole('link', { name: /enrollment form/i })).toBeNull();
  });

  it('still offers the Enrollment form to a super-admin', () => {
    renderShell({ role: 'super-admin', path: '/dashboard' });
    expect(screen.getByRole('link', { name: 'Enrollment form' })).toBeInTheDocument();
  });

  it('counts pending enrollment requests on the Enrollments link', () => {
    useEnrollmentRequestCount.mockReturnValue({ data: 3 });
    renderShell({ role: 'admin', path: '/manager/dashboard' });

    // The count is folded into the accessible name so it is not colour-only.
    const link = screen.getByRole('link', { name: 'Enrollments (3 pending)' });
    expect(link).toHaveTextContent('3');
  });

  it('leaves the Enrollments link unadorned when nothing is pending', () => {
    useEnrollmentRequestCount.mockReturnValue({ data: 0 });
    renderShell({ role: 'admin', path: '/manager/dashboard' });

    expect(screen.getByRole('link', { name: 'Enrollments' })).toBeInTheDocument();
  });

  it('offers Custom routes to a manager, and not to a super-admin', () => {
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.getByRole('link', { name: 'Custom routes' })).toHaveAttribute('href', '/manager/custom-routes');
  });

  it('counts custom routes waiting for the manager to confirm', () => {
    useCustomRoutePendingCount.mockReturnValue({ data: 2 });
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.getByRole('link', { name: 'Custom routes (2 pending)' })).toHaveTextContent('2');
    useCustomRoutePendingCount.mockReturnValue({ data: 0 });
  });

  it('does not ask for the custom-route count when a super-admin is signed in', () => {
    renderShell({ role: 'super-admin', path: '/dashboard' });
    expect(useCustomRoutePendingCount).toHaveBeenCalledWith({ enabled: false });
    expect(screen.queryByRole('link', { name: /custom routes/i })).toBeNull();
  });

  it('does not ask for a manager count when a super-admin is signed in', () => {
    useEnrollmentRequestCount.mockReturnValue({ data: 0 });
    renderShell({ role: 'super-admin', path: '/dashboard' });

    expect(useEnrollmentRequestCount).toHaveBeenCalledWith({ enabled: false });
  });

  it('marks the active route with aria-current="page"', () => {
    renderShell({ role: 'super-admin', path: '/dashboard' });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Managers' })).not.toHaveAttribute('aria-current');
  });

  it('shows PINGO ADMIN wordmark for super-admin', () => {
    renderShell({ role: 'super-admin' });
    expect(screen.getByText('PINGO ADMIN')).toBeInTheDocument();
  });

  it('shows PINGO MGR wordmark for manager', () => {
    renderShell({ role: 'admin', path: '/manager/dashboard' });
    expect(screen.getByText('PINGO MGR')).toBeInTheDocument();
  });

  it('collapses the sidebar and persists to localStorage', async () => {
    const user = userEvent.setup();
    renderShell();
    expect(screen.getByText('PINGO ADMIN')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

    expect(screen.queryByText('PINGO ADMIN')).not.toBeInTheDocument();
    expect(localStorage.getItem('webadmin-sidebar-collapsed')).toBe('true');
  });

  it('expands the sidebar and updates localStorage', async () => {
    const user = userEvent.setup();
    localStorage.setItem('webadmin-sidebar-collapsed', 'true');
    renderShell();
    expect(screen.queryByText('PINGO ADMIN')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));

    expect(screen.getByText('PINGO ADMIN')).toBeInTheDocument();
    expect(localStorage.getItem('webadmin-sidebar-collapsed')).toBe('false');
  });

  it('restores collapsed state from localStorage on mount', () => {
    localStorage.setItem('webadmin-sidebar-collapsed', 'true');
    renderShell();
    expect(screen.queryByText('PINGO ADMIN')).not.toBeInTheDocument();
  });

  it('calls onLogout when the sign-out button is clicked', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderShell({ onLogout });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it('calls onRefresh when the refresh button is clicked', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    renderShell({ onRefresh });
    await user.click(screen.getByRole('button', { name: 'Refresh data' }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('toggles theme via the theme button', async () => {
    const user = userEvent.setup();
    renderShell();
    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('renders the outlet content', () => {
    renderShell({ path: '/dashboard' });
    expect(screen.getByText('sa dashboard')).toBeInTheDocument();
  });

  it('aside landmark has aria-label="Sidebar"', () => {
    renderShell();
    expect(screen.getByRole('complementary', { name: 'Sidebar' })).toBeInTheDocument();
  });

  it('nav landmark has aria-label="Main navigation"', () => {
    renderShell();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
  });

});
