import { useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { Loader } from '../components/common/Loader';
import { Navbar } from '../components/common/Navbar';
import { NAV_ITEMS, Sidebar } from '../components/common/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';

export function DashboardLayout({ children }) {
  const location = useLocation();
  const auth = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [systemHealth, setSystemHealth] = useState(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchQuery('');
  }, [location.pathname]);

  // Fetch real backend + ML runtime health once per authenticated live session
  useEffect(() => {
    if (!auth?.isLiveMode || !auth?.isAuthenticated) return undefined;

    let active = true;
    Promise.allSettled([
      simulationApi.getSystemHealth(),
      simulationApi.getMlHealth(),
      simulationApi.getMlCapabilities(),
    ]).then(([sysRes, mlRes, capRes]) => {
      if (!active) return;
      const sys = sysRes.status === 'fulfilled' ? sysRes.value : null;
      const ml = mlRes.status === 'fulfilled' ? mlRes.value : null;
      const caps = capRes.status === 'fulfilled' ? capRes.value : null;

      setSystemHealth({
        backendAvailable: Boolean(sys),
        databaseAvailable: Boolean(sys?.dependencies?.database?.connected),
        pythonAvailable: Boolean(ml?.python_available ?? sys?.dependencies?.python?.available),
        sumoAvailable: Boolean(ml?.sumo_available),
        mlReady: Boolean(ml?.ready ?? sys?.dependencies?.python?.ml_ready),
        capabilitiesCount: Array.isArray(caps?.operations) ? caps.operations.length : 0,
      });
    });

    return () => {
      active = false;
    };
  }, [auth?.isLiveMode, auth?.isAuthenticated]);

  const activeRouteMeta = useMemo(() => {
    const match = NAV_ITEMS.find(
      (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
    );
    return (
      match || {
        breadcrumb: 'Dashboard',
        pageTitle: 'Traffic Intelligence Dashboard',
        searchPlaceholder: 'Search intersections or runs…',
      }
    );
  }, [location.pathname]);

  if (auth?.isLiveMode && auth?.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface">
        <Loader label="Restoring authenticated session…" />
      </div>
    );
  }

  if (auth?.isLiveMode && !auth?.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const activeUser = auth?.user
    ? {
        ...auth.user,
        role: auth.user.roleLabel || auth.user.role || 'Registered User',
      }
    : { name: 'Researcher Workspace', role: 'Registered User' };

  const handleSignOut = auth?.isLiveMode ? auth.logout : auth?.logoutPreview;

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb={activeRouteMeta.breadcrumb}
          pageTitle={activeRouteMeta.pageTitle}
          searchPlaceholder={activeRouteMeta.searchPlaceholder}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          user={activeUser}
          onSignOut={handleSignOut}
          systemHealth={systemHealth}
        />

        <main className="flex-1 p-4 lg:p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary resetKey={location.pathname}>
            {children || <Outlet context={{ searchQuery, setSearchQuery, systemHealth }} />}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
