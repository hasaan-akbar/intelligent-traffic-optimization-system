import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { IconButton } from './Button';

/**
 * Canonical authenticated navigation routes strictly matching the 9 dashboard
 * pages in frontend/src/pages/ (plus /login & /register in AuthLayout).
 */
export const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    breadcrumb: 'Dashboard',
    pageTitle: 'Traffic Intelligence Dashboard',
    searchPlaceholder: 'Search intersections or runs…',
  },
  {
    to: '/intersections',
    label: 'Intersections',
    icon: 'hub',
    breadcrumb: 'Intersections',
    pageTitle: 'Intersections Management',
    searchPlaceholder: 'Search intersections…',
  },
  {
    to: '/simulation',
    label: 'Simulations',
    icon: 'directions_car',
    breadcrumb: 'Simulation',
    pageTitle: 'Traffic Simulation (SUMO / TraCI)',
    searchPlaceholder: 'Search simulation runs…',
  },
  {
    to: '/video-analysis',
    label: 'Video Analysis',
    icon: 'videocam',
    breadcrumb: 'Video Analysis',
    pageTitle: 'Traffic Video Analysis',
    searchPlaceholder: 'Search uploaded videos…',
  },
  {
    to: '/ga-optimization',
    label: 'GA Optimization',
    icon: 'genetics',
    breadcrumb: 'GA Optimization',
    pageTitle: 'Genetic Algorithm Optimization',
    searchPlaceholder: 'Search GA runs…',
  },
  {
    to: '/rl-training',
    label: 'RL Training',
    icon: 'neurology',
    breadcrumb: 'RL Training',
    pageTitle: 'Reinforcement Learning Training',
    searchPlaceholder: 'Search RL policies…',
  },
  {
    to: '/experiments',
    label: 'Experiments',
    icon: 'science',
    breadcrumb: 'Experiments',
    pageTitle: 'Experiments Registry',
    searchPlaceholder: 'Search experiments…',
  },
  {
    to: '/comparison',
    label: 'Comparison',
    icon: 'compare_arrows',
    breadcrumb: 'Comparison',
    pageTitle: 'Controller Comparison',
    searchPlaceholder: 'Search benchmarks…',
  },
  {
    to: '/reports',
    label: 'Reports',
    icon: 'assessment',
    breadcrumb: 'Reports',
    pageTitle: 'Reports & Analytics',
    searchPlaceholder: 'Search reports…',
  },
];

function BrandHeader({ onClose }) {
  return (
    <div className="h-16 px-5 flex items-center justify-between gap-3 border-b border-outline-variant shrink-0">
      <Link to="/dashboard" className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            traffic
          </span>
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-headline text-headline-sm text-on-surface tracking-tight">
            ITSOS
          </span>
          <span className="font-label text-label-sm text-on-surface-variant truncate">
            Signal Optimization
          </span>
        </div>
      </Link>
      {onClose ? (
        <IconButton icon="close" label="Close navigation" variant="ghost" onClick={onClose} />
      ) : null}
    </div>
  );
}

function NavigationLinks({ onNavigate }) {
  return (
    <nav aria-label="Primary Navigation" className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-state-change ease-state-change ${
              isActive
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`
          }
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {item.icon}
          </span>
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarFooter({ onNavigate, onSignOut }) {
  return (
    <div className="p-3 border-t border-outline-variant shrink-0">
      <Link
        to="/login"
        onClick={() => {
          if (onSignOut) onSignOut();
          if (onNavigate) onNavigate();
        }}
        className="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:text-error hover:bg-error-container/30 font-label text-label-lg transition-colors duration-state-change ease-state-change"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          logout
        </span>
        <span>Logout</span>
      </Link>
    </div>
  );
}

export function Sidebar({ mobileOpen = false, onCloseMobile, onSignOut }) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && onCloseMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Persistent Desktop Sidebar (lg: 1024px and above) */}
      <aside
        aria-label="Sidebar Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 min-h-screen sticky top-0 h-screen bg-surface-container-lowest border-r border-outline-variant"
      >
        <BrandHeader />
        <NavigationLinks />
        <SidebarFooter onSignOut={onSignOut} />
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer (< 1024px) */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-surface/80"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && onCloseMobile) {
              onCloseMobile();
            }
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="w-72 max-w-[85vw] h-full bg-surface-container-lowest text-on-surface border-r border-outline-variant flex flex-col shadow-surface-modal"
          >
            <BrandHeader onClose={onCloseMobile} />
            <NavigationLinks onNavigate={onCloseMobile} />
            <SidebarFooter onNavigate={onCloseMobile} onSignOut={onSignOut} />
          </aside>
        </div>
      ) : null}
    </>
  );
}

export default Sidebar;
