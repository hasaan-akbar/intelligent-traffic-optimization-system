import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getInitials } from '../../utils/formatters';
import { IconButton } from './Button';
import { SearchInput } from './SearchInput';

export function Navbar({
  breadcrumb = 'Dashboard',
  pageTitle = 'Traffic Intelligence Dashboard',
  searchPlaceholder = 'Search intersections or runs…',
  searchQuery = '',
  onSearchChange,
  onOpenMobileMenu,
  user = { name: 'Researcher Workspace', role: 'Registered User' },
  onSignOut,
  systemHealth = null,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const initials = getInitials(user?.name, 'IT');

  return (
    <header className="sticky top-0 z-20 h-16 px-4 lg:px-6 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <IconButton
          icon="menu"
          label="Open navigation menu"
          onClick={onOpenMobileMenu}
          className="lg:hidden shrink-0"
        />
        <div className="flex flex-col min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-on-surface-variant">
            <Link
              to="/dashboard"
              className="font-label text-label-sm hover:text-on-surface transition-colors duration-state-change"
            >
              ITSOS
            </Link>
            <span className="font-label text-label-sm text-outline" aria-hidden="true">
              /
            </span>
            <span className="font-label text-label-sm text-primary truncate">{breadcrumb}</span>
          </nav>
          <h1 className="font-headline text-headline-sm text-on-surface truncate">{pageTitle}</h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <SearchInput
          value={searchQuery}
          onChange={(event) => onSearchChange && onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          size="sm"
          className="hidden md:block w-64"
        />

        {/* Notifications Popover */}
        <div className="relative">
          <IconButton
            icon="notifications"
            label="System notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen((prev) => !prev);
              setProfileOpen(false);
            }}
          >
            <span
              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-warning"
              aria-hidden="true"
            />
          </IconButton>

          {notificationsOpen ? (
            <div
              role="region"
              aria-label="System notifications panel"
              className="absolute right-0 mt-2 w-72 rounded-md bg-surface-container-high border border-outline-variant p-4 shadow-surface-popover"
            >
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
                <span className="font-label text-label-md text-on-surface">
                  {systemHealth ? 'System Health' : 'Notifications'}
                </span>
                <span className="font-mono text-mono-sm text-outline">
                  {systemHealth
                    ? systemHealth.backendAvailable && systemHealth.databaseAvailable
                      ? 'Live API'
                      : 'Degraded'
                    : 'Frontend Demo'}
                </span>
              </div>
              {systemHealth ? (
                <ul className="mt-3 flex flex-col gap-1.5 font-body text-body-sm text-on-surface-variant">
                  <li className="flex items-center justify-between">
                    <span>Backend API</span>
                    <span className={systemHealth.backendAvailable ? 'text-success font-mono' : 'text-error font-mono'}>
                      {systemHealth.backendAvailable ? 'Online' : 'Offline'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>MySQL Database</span>
                    <span className={systemHealth.databaseAvailable ? 'text-success font-mono' : 'text-error font-mono'}>
                      {systemHealth.databaseAvailable ? 'Connected' : 'Unavailable'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>Python ML Engine</span>
                    <span className={systemHealth.mlReady ? 'text-success font-mono' : 'text-warning font-mono'}>
                      {systemHealth.mlReady ? 'Ready' : systemHealth.pythonAvailable ? 'Partial' : 'Unavailable'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>SUMO Simulator</span>
                    <span className={systemHealth.sumoAvailable ? 'text-success font-mono' : 'text-warning font-mono'}>
                      {systemHealth.sumoAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between pt-1 border-t border-outline-variant">
                    <span>ML Operations</span>
                    <span className="font-mono text-on-surface">{systemHealth.capabilitiesCount}</span>
                  </li>
                </ul>
              ) : (
                <p className="mt-3 font-body text-body-sm text-on-surface-variant">
                  No live backend or SUMO worker notifications yet. Job alerts will appear here once
                  API integration is connected.
                </p>
              )}
            </div>
          ) : null}
        </div>

        {/* User Profile Pill */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded bg-surface-container border border-outline-variant hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <span className="w-7 h-7 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label text-label-sm">
              {initials}
            </span>
            <div className="hidden sm:flex flex-col items-start text-left">
              <span className="font-label text-label-md text-on-surface leading-none">
                {user?.name || 'Researcher Workspace'}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant leading-none mt-0.5">
                {user?.role || 'Registered User'}
              </span>
            </div>
            <span
              className="material-symbols-outlined text-[16px] text-on-surface-variant hidden sm:inline-block"
              aria-hidden="true"
            >
              expand_more
            </span>
          </button>

          {profileOpen ? (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-52 rounded-md bg-surface-container-high border border-outline-variant py-1.5 shadow-surface-popover"
            >
              <div className="px-3 py-2 border-b border-outline-variant">
                <p className="font-label text-label-md text-on-surface truncate">
                  {user?.name || 'Researcher Workspace'}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant truncate">
                  {user?.role || 'Registered User'}
                </p>
              </div>
              <Link
                to="/login"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  if (onSignOut) onSignOut();
                }}
                className="flex items-center gap-2 px-3 py-2 font-label text-label-md text-on-surface-variant hover:text-error hover:bg-error-container/30 transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  logout
                </span>
                <span>Sign out</span>
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
