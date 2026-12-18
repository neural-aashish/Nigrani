import {
  Activity,
  Building2,
  Camera,
  ChevronRight,
  FolderKanban,
  FolderPlus,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Radar,
  Satellite,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { BrandMark } from '../common/BrandMark';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { GlobalQueryLoadingBar } from '../common/MotionPrimitives';
import { DemoBadge, RoleBadge } from '../common/StatusBadge';

const ROUTE_TITLES = {
  '/admin/dashboard': 'Administrator Dashboard',
  '/admin/users': 'User & Approval Management',
  '/admin/demo-users': 'Author Studio & Judge IDs',
  '/admin/activity-logs': 'System Activity Logs',
  '/official/dashboard': 'Government Official Workspace',
  '/auditor/dashboard': 'Auditor Workspace',
  '/citizen/dashboard': 'Citizen Transparency Workspace',
  '/workspace/projects': 'Infrastructure Project Registry',
  '/workspace/projects/new': 'Register Infrastructure Project',
  '/workspace/evidence': 'Satellite, GIS & AI Photo Verify',
  '/workspace/intelligence-graph': 'Evidence Intelligence Graph',
  '/workspace/drones': 'Drone Survey Connect',
  '/workspace/directory': 'Panchayats & Contractors',
  '/profile': 'Profile & Active Sessions',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const { tx } = useLanguage();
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
  const isDemoAdmin = user?.role === 'admin' && Boolean(user?.isDemoAccount);
  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/workspace/projects/')
      ? 'Project Record & Lifecycle'
      : 'Workspace');

  const navItems = [
    {
      label: tx('Role Dashboard', 'मुख्य डैशबोर्ड'),
      to: homePath,
      icon: LayoutDashboard,
    },
    ...(user?.role === 'citizen' || user?.role === 'auditor'
      ? [
          {
            label: tx('Satellite & Geo-Evidence', 'सैटेलाइट व भू-साक्ष्य'),
            to: '/workspace/evidence',
            icon: Satellite,
          },
        ]
      : []),
    ...(user?.role === 'auditor' || user?.role === 'admin'
      ? [
          {
            label: tx('Evidence Intelligence Graph', 'साक्ष्य खुफिया ग्राफ़'),
            to: '/workspace/intelligence-graph',
            icon: Network,
          },
        ]
      : []),
    {
      label: tx('GIS & Projects', 'GIS व परियोजनाएं'),
      to: '/workspace/projects',
      icon: FolderKanban,
    },
    ...(user?.role === 'official' || (user?.role === 'admin' && !isDemoAdmin)
      ? [
          {
            label: tx('Register Project', 'नई परियोजना जोड़ें'),
            to: '/workspace/projects/new',
            icon: FolderPlus,
          },
        ]
      : []),
    ...(user?.role === 'official'
      ? [
          {
            label: tx('Upload Progress & Photos', 'प्रगति व फ़ोटो अपलोड'),
            to: '/workspace/evidence',
            icon: Camera,
          },
        ]
      : []),
    ...(user?.role === 'admin'
      ? [
          {
            label: tx('Satellite & AI Photo Verify', 'सैटेलाइट व AI फ़ोटो जांच'),
            to: '/workspace/evidence',
            icon: Satellite,
          },
        ]
      : []),
    ...(user?.role === 'admin'
      ? [
          {
            label: tx('Drone Survey Connect', 'ड्रोन सर्वे कनेक्ट'),
            to: '/workspace/drones',
            icon: Radar,
          },
        ]
      : []),
    {
      label: tx('Panchayats & Contractors', 'ग्राम पंचायत व ठेकेदार'),
      to: '/workspace/directory',
      icon: Building2,
    },
    ...(user?.role === 'admin'
      ? [
          {
            label: tx('Author & Judge IDs', 'ऑथर व जज आईडी'),
            to: '/admin/demo-users',
            icon: KeyRound,
          },
          ...(!isDemoAdmin
            ? [
                {
                  label: tx('Users & Approvals', 'उपयोगकर्ता व स्वीकृति'),
                  to: '/admin/users',
                  icon: Users,
                },
                {
                  label: tx('Activity Logs', 'गतिविधि लॉग'),
                  to: '/admin/activity-logs',
                  icon: Activity,
                },
              ]
            : []),
        ]
      : []),
    {
      label: tx('Profile & Sessions', 'प्रोफ़ाइल व सत्र'),
      to: '/profile',
      icon: UserCog,
    },
  ];

  async function handleSignOut() {
    await logout();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#033624] text-white">
      <div className="flex h-16 items-center justify-between border-b border-emerald-900 px-5">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandMark light />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden rounded-[4px] p-1.5 text-emerald-100 hover:bg-[#064E3B] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-emerald-900 px-5 py-4 space-y-2">
        <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
        <p className="font-mono text-xs text-emerald-200/80 truncate">
          {user?.demoAccessId || user?.email}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <RoleBadge role={user?.role} />
          {user?.isDemoAccount ? <DemoBadge label="Demo Session" /> : null}
        </div>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-white text-[#033624] font-semibold'
                    : 'text-emerald-100/85 hover:bg-[#064E3B] hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-emerald-900 p-4 space-y-3">
        <div className="rounded-[4px] border border-emerald-800 bg-[#064E3B] px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            <span>Verification Portal Active</span>
          </div>
          <p className="mt-1 text-xs text-emerald-100/80 leading-relaxed">
            {isDemoAdmin
              ? 'Author mode active: create & share Judge IDs from Author & Judge IDs.'
              : 'Satellite passes, EXIF checks, budgets & role-gated audit lifecycle.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-emerald-700 bg-[#064E3B] px-3 py-2 text-sm font-medium text-white hover:bg-[#065F46] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#092218] flex">
      <GlobalQueryLoadingBar />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#047857] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <aside className="hidden lg:block w-68 shrink-0 border-r border-emerald-950 bg-[#033624]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#033624]/60"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full border-r border-emerald-900">
            {sidebarContent}
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-[#DCE7E0] bg-white px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace sidebar"
              aria-expanded={sidebarOpen}
              className="lg:hidden rounded-[4px] border border-[#DCE7E0] p-2 text-[#092218] hover:bg-[#F7FAF8] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <Link to="/" className="text-[#435A4F] hover:text-[#033624] hidden sm:inline">
                Nigrani
              </Link>
              <ChevronRight className="h-4 w-4 text-[#435A4F] hidden sm:inline shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#092218] truncate">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitch />
            <span className="rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono text-xs text-[#064E3B]">
              {user?.department || user?.role}
            </span>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-[#DCE7E0] bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-[#435A4F]">
            <span>Nigrani — Evidence-Led Public Infrastructure Accountability</span>
            <span className="font-mono">Emerald Audit Workspace</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
