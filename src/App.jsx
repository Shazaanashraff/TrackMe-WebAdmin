import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordRequestPage } from './pages/ForgotPasswordRequestPage';
import { ForgotPasswordVerifyPage } from './pages/ForgotPasswordVerifyPage';
import { ForgotPasswordResetPage } from './pages/ForgotPasswordResetPage';
import { ActivateAccountPage } from './pages/ActivateAccountPage';
import { AppShell } from './layout/AppShell';
import { AppLoading } from './layout/AppLoading';
import { ErrorBoundary } from './layout/ErrorBoundary';
import { OfflineBanner } from './layout/OfflineBanner';
import { NotFoundPage } from './pages/NotFoundPage';
import { Toaster } from './components/ui/sonner';
import { DashboardPage } from './pages/DashboardPage';
import { ManagersPage } from './pages/ManagersPage';
import { OperationsPage } from './pages/OperationsPage';
import { RoutesPage } from './pages/RoutesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ManagerDashboardPage } from './pages/ManagerDashboardPage';
import { ManagerVehiclesPage } from './pages/ManagerVehiclesPage';
import { ManagerTrackingPage } from './pages/ManagerTrackingPage';
import { ManagerAccountsPage } from './pages/ManagerAccountsPage';
import { ManagerRequestsPage } from './pages/ManagerRequestsPage';
import { ManagerSettingsPage } from './pages/ManagerSettingsPage';
import { AppReleasesPage } from './pages/releases/AppReleasesPage';
import { adminApi } from './api';
import { clearStoredAuth, readStoredAuth, writeStoredAuth } from './lib/authSession';
import { clearPersistedQueryCache } from './lib/queryClient';
import { useRefreshData } from './hooks/use-refresh';
import { useTypographyScope } from './hooks/use-typography-scope';
import { StyleGuidePage } from './pages/StyleGuidePage';
import { DeveloperPage } from './pages/DeveloperPage';
import { EnrollmentFormPage } from './pages/EnrollmentFormPage';
import { LandingPage } from './pages/LandingPage';
import { AppReleasesPage } from './pages/releases/AppReleasesPage';

// Public marketing page. Lazy so the portal's own bundle never pays for it.
const LandingPage = lazy(() => import('./pages/landing/LandingPage'));

// `/` is the landing page for a signed-out visitor, and the dashboard for
// anyone already signed in to a role this portal serves.
export function LandingGate({ auth }) {
  const role = auth?.user?.role;
  const hasSession = Boolean(auth?.token || auth?.accessToken);
  if (hasSession && role === 'super-admin') return <Navigate to="/dashboard" replace />;
  if (hasSession && role === 'admin') return <Navigate to="/manager/dashboard" replace />;
  return (
    <Suspense fallback={<AppLoading />}>
      <LandingPage />
    </Suspense>
  );
}

function ProtectedShell({
  auth, onLogout, triggerRefresh, onUserUpdate,
}) {
  const authToken = auth?.token || auth?.accessToken;
  const userRole = auth?.user?.role;
  const isSuperAdmin = userRole === 'super-admin';
  const isManager = userRole === 'admin';

  // Above the early return below, because a hook may not be called conditionally.
  useTypographyScope(isManager);

  if (!authToken || (!isSuperAdmin && !isManager)) {
    return <Navigate to="/login" replace />;
  }

  const shell = (
    <AppShell user={auth.user} onLogout={onLogout} onRefresh={triggerRefresh} onUserUpdate={onUserUpdate} />
  );

  if (isSuperAdmin) {
    return (
      <Routes>
        <Route element={shell}>
<<<<<<< Updated upstream
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/managers" element={<ManagersPage />} />
          <Route path="/operations" element={<OperationsPage />} />
          <Route path="/routes" element={<RoutesPage />} />
          <Route path="/releases" element={<AppReleasesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/enrollment-form" element={<EnrollmentFormPage />} />
          {import.meta.env.DEV && <Route path="/developer" element={<DeveloperPage />} />}
=======
          <Route path="/admin/dashboard" element={<DashboardPage />} />
          <Route path="/admin/managers" element={<ManagersPage />} />
          <Route path="/admin/operations" element={<OperationsPage />} />
          <Route path="/admin/routes" element={<RoutesPage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
          <Route path="/admin/enrollment-form" element={<EnrollmentFormPage />} />
          <Route path="/admin/releases" element={<AppReleasesPage />} />
          {import.meta.env.DEV && <Route path="/admin/developer" element={<DeveloperPage />} />}
>>>>>>> Stashed changes
          <Route path="*" element={<NotFoundPage role="super-admin" />} />
        </Route>
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={shell}>
        <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
        <Route path="/manager/vehicles" element={<ManagerVehiclesPage />} />
        <Route path="/manager/tracking" element={<ManagerTrackingPage />} />
        <Route path="/manager/accounts" element={<ManagerAccountsPage />} />
        <Route path="/manager/requests" element={<ManagerRequestsPage />} />
        <Route path="/manager/settings" element={<ManagerSettingsPage />} />
        <Route path="*" element={<NotFoundPage role="admin" />} />
      </Route>
    </Routes>
  );
}

function RootRoute({ auth }) {
  const authToken = auth?.token || auth?.accessToken;
  const userRole = auth?.user?.role;

  if (authToken && userRole === 'super-admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (authToken && userRole === 'admin') {
    return <Navigate to="/manager/dashboard" replace />;
  }
  return <LandingPage />;
}

const SESSION_EXPIRED_MESSAGE = 'Your session expired — please sign in again.';

export function LoginShell({ auth, setAuth }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => (
    searchParams.get('reason') === 'session_expired' ? SESSION_EXPIRED_MESSAGE : ''
  ));

  const handleLogin = async ({ email, password, rememberMe }) => {
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.login(email, password);
      if (!['super-admin', 'admin'].includes(response?.user?.role)) {
        throw new Error('Access denied. This portal is reserved for authorized Pingo administrative accounts.');
      }

      const normalizedAuth = writeStoredAuth({
        ...response,
        token: response?.token || response?.accessToken || null,
        accessToken: response?.accessToken || response?.token || null
      }, rememberMe);

      setAuth(normalizedAuth);
      if (response?.user?.role === 'super-admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/manager/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  if ((auth?.token || auth?.accessToken) && ['super-admin', 'admin'].includes(auth?.user?.role)) {
    return <Navigate to={auth.user.role === 'super-admin' ? '/admin/dashboard' : '/manager/dashboard'} replace />;
  }

  return (
    <LoginPage
      onLogin={handleLogin}
      loading={loading}
      error={error}
      roleTitle="Sign In"
      usernameLabel="Manager Email"
      usernamePlaceholder="manager@trackme.com"
      submitLabel="Sign In"
      onForgotPassword={() => navigate('/forgot-password')}
    />
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => readStoredAuth());
  const [hydrating, setHydrating] = useState(true);
  const refreshQueries = useRefreshData();

  useEffect(() => {
    let cancelled = false;

    const restoreAuth = async () => {
      const storedAuth = readStoredAuth();

      if (!storedAuth) {
        if (!cancelled) {
          setAuth(null);
          setHydrating(false);
        }
        return;
      }

      if (!cancelled) {
        setAuth(storedAuth);
      }

      if (storedAuth.refreshToken) {
        try {
          const refreshedAuth = await adminApi.refreshToken(storedAuth.refreshToken);
          const normalizedAuth = writeStoredAuth({
            ...storedAuth,
            ...refreshedAuth,
            token: refreshedAuth?.token || refreshedAuth?.accessToken || null,
            accessToken: refreshedAuth?.accessToken || refreshedAuth?.token || null,
            refreshToken: refreshedAuth?.refreshToken || storedAuth.refreshToken
          }, storedAuth.rememberMe);

          if (!cancelled) {
            setAuth(normalizedAuth);
          }
        } catch (err) {
          // Only a genuine rejection means the session is dead. A network error,
          // a timeout, or the backend restarting leaves `status` undefined — in
          // that case keep the stored session (the access token is still valid)
          // instead of logging the user out on every reload.
          const rejectedByServer = err?.status === 401 || err?.status === 403;

          if (rejectedByServer) {
            clearStoredAuth();
            clearPersistedQueryCache();
            if (!cancelled) {
              setAuth(null);
            }
          }
        }
      }

      if (!cancelled) {
        setHydrating(false);
      }
    };

    restoreAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = () => {
    clearStoredAuth();
    clearPersistedQueryCache();
    setAuth(null);
    toast('Logged out successfully');
  };

  // Lets a settings page reflect a saved profile change (e.g. a new name)
  // immediately — in the topbar and on reload — without a full re-login.
  const updateStoredUser = (patch) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, user: { ...prev.user, ...patch } };
      return writeStoredAuth(merged, prev.rememberMe);
    });
  };

  const triggerRefresh = () => {
    refreshQueries();
    toast('Data refreshed');
  };

  return (
    <>
      <OfflineBanner />
      <Toaster />
      {hydrating ? <AppLoading /> : null}
      {!hydrating ? (
        <Routes>
          {import.meta.env.DEV && <Route path="/styleguide" element={<StyleGuidePage />} />}
<<<<<<< Updated upstream
          <Route path="/" element={<LandingGate auth={auth} />} />
=======
          <Route path="/" element={<RootRoute auth={auth} />} />
>>>>>>> Stashed changes
          <Route path="/login" element={<LoginShell auth={auth} setAuth={setAuth} />} />
          <Route path="/forgot-password" element={<ForgotPasswordRequestPage />} />
          <Route path="/forgot-password/verify" element={<ForgotPasswordVerifyPage />} />
          <Route path="/forgot-password/reset" element={<ForgotPasswordResetPage />} />
          <Route path="/activate" element={<ActivateAccountPage />} />
          <Route
            path="/*"
            element={
              <ErrorBoundary>
                <ProtectedShell
                  auth={auth}
                  onLogout={handleLogout}
                  triggerRefresh={triggerRefresh}
                  onUserUpdate={updateStoredUser}
                />
              </ErrorBoundary>
            }
          />
        </Routes>
      ) : null}
    </>
  );
}
