import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/common/Navbar';
import { NAV_ITEMS, Sidebar } from '../components/common/Sidebar';
import { useAuth } from '../hooks/useAuth';

export function DashboardLayout({ children }) {
  const location = useLocation();
  const auth = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchQuery('');
  }, [location.pathname]);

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

  const activeUser = auth?.user || { name: 'Researcher Workspace', role: 'Registered User' };

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSignOut={auth?.logoutPreview}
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
          onSignOut={auth?.logoutPreview}
        />

        <main className="flex-1 p-4 lg:p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
          {children || <Outlet context={{ searchQuery, setSearchQuery }} />}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
