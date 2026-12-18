import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { BrandMark } from '../common/BrandMark';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { GlobalQueryLoadingBar, ScrollProgressHairline } from '../common/MotionPrimitives';

export function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const { tx } = useLanguage();
  const location = useLocation();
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
    `px-4 py-1.5 text-sm font-medium transition-colors duration-150 rounded-full ${
      isActive
        ? 'bg-[#ECFDF5] text-[#033624] font-semibold'
        : 'text-[#435A4F] hover:text-[#033624] hover:bg-[#ECFDF5]/60'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#092218]">
      <GlobalQueryLoadingBar />
      <ScrollProgressHairline />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#033624] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[#D1FAE5]/80 bg-white/92 backdrop-blur-md text-[#092218]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-[#047857]" onClick={() => setMobileOpen(false)}>
            <BrandMark />
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1.5">
            <NavLink to="/" end className={navLinkClass}>
              {tx('Overview', 'अवलोकन')}
            </NavLink>
            <NavLink to="/projects" className={navLinkClass}>
              {tx('GIS & Projects', 'GIS व परियोजनाएं')}
            </NavLink>
            <NavLink to="/site-dna" className={navLinkClass}>
              {tx('SiteDNA', 'साइटडीएनए')}
            </NavLink>
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <LanguageSwitch />
            {isAuthenticated && user ? (
              <>
                <Link
                  to={ROLE_HOME_PATHS[user.role] || '/profile'}
                  className="rounded-full surface-emerald-pill px-5 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
                >
                  {tx('Open Workspace', 'कार्यक्षेत्र खोलें')}
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-full border border-[#D1FAE5] px-4 py-2 text-sm font-medium text-[#064E3B] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                >
                  {tx('Sign Out', 'लॉग आउट')}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-sm font-semibold text-[#064E3B] hover:text-[#033624] transition-colors"
                >
                  {tx('Sign In', 'लॉगिन')}
                </Link>
                <Link
                  to="/register"
                  className="rounded-full surface-emerald-pill px-5 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
                >
                  {tx('Get Started', 'प्रारंभ करें')}
                </Link>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <LanguageSwitch />
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-full border border-[#D1FAE5] bg-white p-2 text-[#033624] hover:bg-[#ECFDF5] cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div
            id="public-mobile-menu"
            className="lg:hidden border-t border-[#D1FAE5] bg-gradient-to-b from-white to-[#ECFDF5] px-4 py-4 space-y-2 animate-settle"
          >
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm font-medium text-[#092218] hover:bg-[#D1FAE5]/60"
            >
              {tx('Overview', 'अवलोकन')}
            </NavLink>
            <NavLink
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm font-medium text-[#092218] hover:bg-[#D1FAE5]/60"
            >
              {tx('GIS & Projects', 'GIS व परियोजनाएं')}
            </NavLink>
            <NavLink
              to="/site-dna"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm font-medium text-[#092218] hover:bg-[#D1FAE5]/60"
            >
              {tx('SiteDNA', 'साइटडीएनए')}
            </NavLink>
            <div className="pt-2 border-t border-[#D1FAE5] flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full surface-emerald-pill px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Open Workspace
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      logout();
                    }}
                    className="rounded-full border border-[#A7F3D0] bg-white px-4 py-2.5 text-sm font-semibold text-[#033624] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full border border-[#A7F3D0] bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#033624]"
                  >
                    Sign In / Judge ID
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full surface-emerald-pill px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" key={location.pathname} className="flex-1 animate-page-enter">
        <Outlet />
      </main>

      <footer className="border-t border-[#D1FAE5] surface-sidebar-emerald text-emerald-50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6 space-y-3">
              <BrandMark light />
              <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
                Every Project. Every Rupee. Every Ground Reality. Built for verifiable public
                infrastructure monitoring, cross-project graph intelligence, and civic fund audits.
              </p>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium text-[#A7F3D0]">Navigation</h2>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Platform Overview
                  </Link>
                </li>
                <li>
                  <Link to="/projects" className="hover:text-white transition-colors">
                    Public Projects
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Sign In &amp; Access IDs
                  </Link>
                </li>
              </ul>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium text-[#A7F3D0]">Accountability Scope</h2>
              <p className="text-sm text-emerald-100/80 leading-relaxed">
                Role-enforced lifecycle controls, email OTP authentication, NetworkX evidence
                graphs, satellite &amp; EXIF checks, and immutable audit logs.
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-emerald-800/70 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-emerald-200/85">
            <span>Nigrani: Public Infrastructure Monitoring &amp; Fund Audit</span>
            <span>&copy; 2026 Nigrani. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
