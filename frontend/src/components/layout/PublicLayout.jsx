import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { BrandMark } from '../common/BrandMark';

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
      isActive ? 'bg-[#1B2A44] text-white' : 'text-slate-300 hover:text-white hover:bg-[#111B2E]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0B1220] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-[#60A5FA]" onClick={() => setMobileOpen(false)}>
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
                  className="rounded-[4px] border border-slate-700 bg-[#111B2E] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#1B2A44] transition-colors"
                >
                  Open Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-[4px] px-3.5 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-[#111B2E] transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[4px] border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-[4px] bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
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
            className="md:hidden inline-flex items-center justify-center rounded-[4px] border border-slate-700 p-2 text-slate-200 hover:bg-[#111B2E] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div
            id="public-mobile-menu"
            className="md:hidden border-t border-slate-800 bg-[#0B1220] px-4 py-4 space-y-2"
          >
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111B2E]"
            >
              Platform Overview
            </NavLink>
            <NavLink
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111B2E]"
            >
              Public Projects
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111B2E]"
            >
              Architecture &amp; Mission
            </NavLink>
            <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-[#2563EB] px-4 py-2 text-center text-sm font-semibold text-white"
                  >
                    Open Workspace
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      logout();
                    }}
                    className="rounded-[4px] border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] border border-slate-700 px-4 py-2 text-center text-sm font-medium text-slate-200"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-[#2563EB] px-4 py-2 text-center text-sm font-semibold text-white"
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

      <footer className="border-t border-slate-800 bg-[#0B1220] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6 space-y-3">
              <BrandMark light />
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                Every Project. Every Rupee. Every Ground Reality. Built for verifiable public
                infrastructure monitoring, geo-tagged evidence inspection, and transparent civic audits.
              </p>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate-400">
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
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate-400">
                Governance Standard
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Phase 2 Active: Multi-role JWT auth, RBAC, project registration, budget tranches, and
                role-enforced status lifecycle.
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-slate-800 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400">
            <span>Nigrani AI — Public Infrastructure Audit &amp; Verification System</span>
            <span className="font-mono">Phase 2: Project Management Release</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
