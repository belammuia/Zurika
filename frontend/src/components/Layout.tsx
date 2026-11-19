
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { roleLabels } from '../data/mock-data';
import { useWorkspace } from '../App';
import type { NavItem, UserRole } from '../types';

const navByRole: Record<UserRole, NavItem[]> = {
  client: [
    { label: 'Dashboard', path: '/', icon: '▦' },
    { label: 'File a Claim', path: '/claims/new', icon: '⊕' },
    { label: 'My Claims', path: '/claims', icon: '▤' },
  ],

  claims_officer: [
    { label: 'Dashboard', path: '/', icon: '▦' },
    { label: 'Claims Queue', path: '/claims', icon: '▤' },
    { label: 'Routing Rules', path: '/routing', icon: '⑂' },
  ],

  senior_officer: [
    { label: 'Dashboard', path: '/', icon: '▦' },
    { label: 'Claims Queue', path: '/claims', icon: '▤' },
    { label: 'Approvals', path: '/reviews', icon: '✓' },
    { label: 'Routing Rules', path: '/routing', icon: '⑂' },
    { label: 'Payouts', path: '/payouts', icon: '↗' },
    { label: 'Audit trail', path: '/audit', icon: '◷' },
  ],

  admin: [
    { label: 'Dashboard', path: '/', icon: '▦' },
    { label: 'Claims', path: '/claims', icon: '▤' },
    { label: 'Approvals', path: '/reviews', icon: '✓' },
    { label: 'Payouts', path: '/payouts', icon: '↗' },
    { label: 'Insurers', path: '/insurers', icon: '▣' },
    { label: 'Team & access', path: '/team', icon: '♙' },
    { label: 'Audit trail', path: '/audit', icon: '◷' },
  ],
};

function SideNavigation({ close }: { close?: () => void }) {
  const { role, signOut } = useWorkspace();

  const items = navByRole[role];

  const workspaceCaption =
    role === 'client'
      ? 'CUSTOMER PORTAL'
      : role === 'admin'
        ? 'ADMINISTRATION'
        : role === 'senior_officer'
          ? 'SENIOR OFFICER WORKSPACE'
          : 'CLAIMS OFFICER WORKSPACE';

  return (
    <>
      {/* Brand */}
      <NavLink
        to="/"
        className="brand-lockup"
        aria-label="Zurika home"
        onClick={close}
      >
        <span className="brand-symbol">Z</span>
        <span className="brand-name">
          zurika<span>.</span>
        </span>
      </NavLink>

      {/* Workspace */}
      <div className="workspace-caption">{workspaceCaption}</div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        {items.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/' || item.path === '/claims'}
            onClick={close}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <span className="text-lg">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Sidebar bottom */}
      <div className="sidebar-bottom">
        <NavLink
          to="/help"
          className="utility-link"
          onClick={close}
        >
          <span>ⓘ</span>
          Help &amp; support
        </NavLink>

        <button
          type="button"
          className="utility-link"
          onClick={() => {
            signOut();
            close?.();
          }}
        >
          <span>↪</span>
          Sign out
        </button>

        <div className="sidebar-footnote">
          Zurika · Motor insurance
        </div>
      </div>
    </>
  );
}

export default function Layout() {
  const { role, user } = useWorkspace();

  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();
  const path = location.pathname;

  const pageName =
    path === '/'
      ? 'Dashboard'
      : path === '/claims/new'
        ? 'File a Claim'
        : path.startsWith('/claims/')
          ? 'Claim details'
          : path === '/claims'
            ? role === 'client'
              ? 'My Claims'
              : 'Claims Queue'
            : path.split('/')[1]
                .replace('-', ' ')
                .replace(/^./, c => c.toUpperCase());

  const userName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.email ||
    'Zurika user';

  const initials = userName
    .split(' ')
    .map(part => part[0])
    .join('');

  return (
    <div className="app-frame">

      {/* Desktop sidebar */}
      <aside className="sidebar">
        <SideNavigation />
      </aside>

      <div className="main-column">

        {/* Topbar */}
        <header className="topbar">

          <button
            type="button"
            className="mobile-toggle"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            ☰
          </button>

          <div className="breadcrumbs">
            <span>Motor insurance</span>
            <span className="crumb-slash">/</span>
            <strong>{pageName}</strong>
          </div>

          <div className="topbar-actions">

            <button
              className="bell-button"
              type="button"
              aria-label="Notifications"
            >
              ♧<i />
            </button>

            <span className="topbar-divider" />

            <div className="user-summary">
              <strong>{userName}</strong>
              <span>{roleLabels[role]}</span>
            </div>

            <span className="user-avatar">
              {initials}
            </span>

          </div>
        </header>

        {/* Main content */}
        <main className="content-area w-full flex-1">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="app-footer">
          <span>© 2026 Zurika</span>
          <span>Motor insurance claims, made clearer.</span>
        </footer>

      </div>

      {/* Mobile navigation */}
      {mobileOpen && (
        <div
          className="mobile-scrim"
          role="presentation"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="mobile-drawer"
            onClick={event => event.stopPropagation()}
          >

            <div className="mobile-drawer-head">
              <span className="brand-name">
                zurika<span>.</span>
              </span>

              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                ×
              </button>
            </div>

            <SideNavigation
              close={() => setMobileOpen(false)}
            />

          </aside>
        </div>
      )}

    </div>
  );
}
