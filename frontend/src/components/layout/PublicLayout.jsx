import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { BrandMark } from '../common/BrandMark';
import { GlobalQueryLoadingBar, ScrollProgressHairline } from '../common/MotionPrimitives';

export function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 text-sm font-medium transition-colors rounded-[4px] ${
      isActive ? 'bg-[#065F46] text-white' : 'text-emerald-100/85 hover:text-white hover:bg-[#065F46]/60'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF8] text-[#0F2419]">
      <GlobalQueryLoadingBar />
      <ScrollProgressHairline />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#059669] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-emerald-900/60 bg-[#044E31] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-[#34D399]" onClick={() => setMobileOpen(false)}>
            <BrandMark light />
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Platform Overview
            </NavLink>
            <NavLink to="/projects" className={navLinkClass}>
              Public Projects
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              Architecture &amp; Mission
            </NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <>
                <Link
                  to={ROLE_HOME_PATHS[user.role] || '/profile'}
                  className="rounded-[4px] border border-emerald-700 bg-[#065F46] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0A6847] transition-colors"
                >
                  Open Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-[4px] px-3.5 py-2 text-sm font-medium text-emerald-100 hover:text-white hover:bg-[#065F46]/60 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[4px] border border-emerald-600/80 px-3.5 py-2 text-sm font-medium text-emerald-50 hover:border-emerald-300 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-[4px] bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#042F1D] hover:bg-[#34D399] transition-colors"
                >
                  Register Account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center rounded-[4px] border border-emerald-700 p-2 text-emerald-50 hover:bg-[#065F46] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div
            id="public-mobile-menu"
            className="md:hidden border-t border-emerald-900/60 bg-[#044E31] px-4 py-4 space-y-2"
          >
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#065F46]"
            >
              Platform Overview
            </NavLink>
            <NavLink
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#065F46]"
            >
              Public Projects
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#065F46]"
            >
              Architecture &amp; Mission
            </NavLink>
            <div className="pt-2 border-t border-emerald-900/60 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-[#10B981] px-4 py-2 text-center text-sm font-semibold text-[#042F1D]"
                  >
                    Open Workspace
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      logout();
                    }}
                    className="rounded-[4px] border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-50 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] border border-emerald-700 px-4 py-2 text-center text-sm font-medium text-emerald-50"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-[#10B981] px-4 py-2 text-center text-sm font-semibold text-[#042F1D]"
                  >
                    Register Account
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-emerald-900/60 bg-gradient-to-b from-[#044E31] to-[#033622] text-emerald-100">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6 space-y-3">
              <BrandMark light />
              <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
                Every Project. Every Rupee. Every Ground Reality. Built for verifiable public
                infrastructure monitoring, geo-tagged evidence inspection, and transparent civic audits.
              </p>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-emerald-200/75">
                Platform
              </h2>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link to="/projects" className="hover:text-white transition-colors">
                    Public Projects
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    Architecture &amp; Mission
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Portal Sign In
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-white transition-colors">
                    Account Registration
                  </Link>
                </li>
              </ul>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-emerald-200/75">
                Governance Standard
              </h2>
              <p className="text-sm text-emerald-100/80 leading-relaxed">
                Phase 2 Active: Multi-role JWT auth, RBAC, project registration, budget tranches, and
                role-enforced status lifecycle.
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-emerald-800/70 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-emerald-200/80">
            <span>Nigrani AI — Public Infrastructure Audit &amp; Verification System</span>
            <span className="font-mono">Phase 2: Project Management Release</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
