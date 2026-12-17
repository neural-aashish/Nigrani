import {
  Activity,
  Building2,
  ChevronRight,
  FolderKanban,
  FolderPlus,
  LayoutDashboard,
  LogOut,
  Menu,
  Satellite,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { BrandMark } from '../common/BrandMark';
import { GlobalQueryLoadingBar } from '../common/MotionPrimitives';
import { RoleBadge } from '../common/StatusBadge';

const ROUTE_TITLES = {
  '/admin/dashboard': 'Administrator Dashboard',
  '/admin/users': 'User & Approval Management',
  '/admin/demo-users': 'Judge Demo Accounts',
  '/admin/activity-logs': 'System Activity Logs',
  '/official/dashboard': 'Government Official Workspace',
  '/auditor/dashboard': 'Auditor Workspace',
  '/citizen/dashboard': 'Citizen Transparency Workspace',
  '/workspace/projects': 'Infrastructure Project Registry',
  '/workspace/projects/new': 'Register Infrastructure Project',
  '/workspace/directory': 'Panchayats & Contractors',
  '/workspace/evidence': 'Satellite & Geo-Tagged Evidence',
  '/profile': 'Profile & Active Sessions',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const homePath = ROLE_HOME_PATHS[user?.role] || '/profile';
  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/workspace/projects/')
      ? 'Project Record & Lifecycle'
      : 'Workspace');

  const navItems = [
    {
      label: 'Role Dashboard',
      to: homePath,
      icon: LayoutDashboard,
    },
    {
      label: 'Projects',
      to: '/workspace/projects',
      icon: FolderKanban,
    },
    ...(user?.role === 'official' || user?.role === 'admin'
      ? [
          {
            label: 'Register Project',
            to: '/workspace/projects/new',
            icon: FolderPlus,
          },
        ]
      : []),
    {
      label: 'Panchayats & Contractors',
      to: '/workspace/directory',
      icon: Building2,
    },
    ...(user?.role === 'auditor' || user?.role === 'citizen'
      ? [
          {
            label: 'Satellite Evidence',
            to: '/workspace/evidence',
            icon: Satellite,
          },
        ]
      : []),
    ...(user?.role === 'admin'
      ? [
          {
            label: 'Judge Demo Accounts',
            to: '/admin/demo-users',
            icon: UserPlus,
          },
          ...(!user?.isDemoAccount
            ? [
                {
                  label: 'Users & Approvals',
                  to: '/admin/users',
                  icon: Users,
                },
                {
                  label: 'Activity Logs',
                  to: '/admin/activity-logs',
                  icon: Activity,
                },
              ]
            : []),
        ]
      : []),
    {
      label: 'Profile & Sessions',
      to: '/profile',
      icon: UserCog,
    },
  ];

  async function handleSignOut() {
    await logout();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#044E31] via-[#05452B] to-[#033622] text-white">
      <div className="flex h-16 items-center justify-between border-b border-emerald-800/60 px-5">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandMark light />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden rounded-[4px] p-1.5 text-emerald-100 hover:bg-[#065F46] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-emerald-800/60 px-5 py-4">
        <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
        <p className="mt-0.5 font-mono text-xs text-emerald-200/80 truncate">{user?.email}</p>
        <div className="mt-2.5">
          <RoleBadge role={user?.role} />
        </div>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#10B981] text-[#042F1D] font-semibold'
                    : 'text-emerald-100/85 hover:bg-[#065F46] hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-emerald-800/60 p-4 space-y-3">
        <div className="rounded-[4px] border border-emerald-800/70 bg-[#065F46]/60 px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            <span>Phase 2 Project Registry</span>
          </div>
          <p className="mt-1 text-xs text-emerald-100/80 leading-relaxed">
            Project registration, budgets, tranches, and role-enforced lifecycle active.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-emerald-700 bg-[#065F46]/80 px-3 py-2 text-sm font-medium text-white hover:bg-[#0A6847] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-[#0F2419] flex">
      <GlobalQueryLoadingBar />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#059669] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <aside className="hidden lg:block w-68 shrink-0 border-r border-emerald-900/60 bg-[#044E31]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-emerald-950/60"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full border-r border-emerald-900">
            {sidebarContent}
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace sidebar"
              aria-expanded={sidebarOpen}
              className="lg:hidden rounded-[4px] border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <Link to="/" className="text-slate-500 hover:text-[#044E31] hidden sm:inline">
                Nigrani AI
              </Link>
              <ChevronRight className="h-4 w-4 text-slate-400 hidden sm:inline shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#0F2419] truncate">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/about"
              className="hidden sm:inline-block text-xs font-medium text-slate-600 hover:text-[#059669]"
            >
              System Architecture
            </Link>
            <span className="rounded-[3px] border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-[#044E31]">
              {user?.department || user?.role}
            </span>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500">
            <span>Nigrani AI — Evidence-Led Public Infrastructure Accountability</span>
            <span className="font-mono">Phase 2 Project Management Workspace</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
