import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { BrandMark } from '../common/BrandMark';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { GlobalQueryLoadingBar, ScrollProgressHairline } from '../common/MotionPrimitives';

export function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const { tx } = useLanguage();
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
    `px-3 py-2 text-sm font-medium transition-colors duration-150 rounded-[4px] ${
      isActive ? 'bg-[#065F46] text-white' : 'text-emerald-100/85 hover:text-white hover:bg-[#064E3B]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAF8] text-[#092218]">
      <GlobalQueryLoadingBar />
      <ScrollProgressHairline />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#047857] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-emerald-900/70 bg-[#033624] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-[#34D399]" onClick={() => setMobileOpen(false)}>
            <BrandMark light />
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              {tx('Overview', 'अवलोकन')}
            </NavLink>
            <NavLink to="/projects" className={navLinkClass}>
              {tx('GIS & Projects', 'GIS व परियोजनाएं')}
            </NavLink>
            <NavLink to="/drones" className={navLinkClass}>
              {tx('Drone Partners', 'ड्रोन सेवा')}
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              {tx('Architecture', 'संरचना')}
            </NavLink>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <LanguageSwitch light />
            {isAuthenticated && user ? (
              <>
                <Link
                  to={ROLE_HOME_PATHS[user.role] || '/profile'}
                  className="rounded-[4px] border border-emerald-700 bg-[#064E3B] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#065F46] transition-colors active:scale-[0.985]"
                >
                  {tx('Open Workspace', 'कार्यक्षेत्र खोलें')}
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-[4px] px-3.5 py-2 text-sm font-medium text-emerald-100 hover:text-white hover:bg-[#064E3B] transition-colors cursor-pointer"
                >
                  {tx('Sign Out', 'लॉग आउट')}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[4px] border border-emerald-700/90 px-3.5 py-2 text-sm font-medium text-emerald-50 hover:border-emerald-400 hover:text-white transition-colors"
                >
                  {tx('Sign In / Judge ID', 'लॉगिन / जज आईडी')}
                </Link>
                <Link
                  to="/register"
                  className="rounded-[4px] bg-white px-4 py-2 text-sm font-semibold text-[#033624] hover:bg-emerald-50 transition-colors active:scale-[0.985]"
                >
                  {tx('Register', 'पंजीकरण')}
                </Link>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <LanguageSwitch light />
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-[4px] border border-emerald-700 p-2 text-emerald-50 hover:bg-[#064E3B] cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div
            id="public-mobile-menu"
            className="lg:hidden border-t border-emerald-900/70 bg-[#033624] px-4 py-4 space-y-2"
          >
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#064E3B]"
            >
              {tx('Overview', 'अवलोकन')}
            </NavLink>
            <NavLink
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#064E3B]"
            >
              {tx('GIS & Projects', 'GIS व परियोजनाएं')}
            </NavLink>
            <NavLink
              to="/drones"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#064E3B]"
            >
              {tx('Drone Partners', 'ड्रोन सेवा')}
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[4px] px-3 py-2 text-sm font-medium text-emerald-50 hover:bg-[#064E3B]"
            >
              {tx('Architecture', 'संरचना')}
            </NavLink>
            <div className="pt-2 border-t border-emerald-900/70 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to={ROLE_HOME_PATHS[user.role] || '/profile'}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-white px-4 py-2 text-center text-sm font-semibold text-[#033624]"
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
                    Sign In / Judge ID
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[4px] bg-white px-4 py-2 text-center text-sm font-semibold text-[#033624]"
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

      <footer className="border-t border-emerald-950 bg-[#033624] text-emerald-100">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6 space-y-3">
              <BrandMark light />
              <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
                Every Project. Every Rupee. Every Ground Reality. Built for verifiable public
                infrastructure monitoring, satellite geo-evidence checks, and civic fund audits.
              </p>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium text-emerald-200">Navigation</h2>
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
                  <Link to="/about" className="hover:text-white transition-colors">
                    Architecture
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Sign In / Author &amp; Judge IDs
                  </Link>
                </li>
              </ul>
            </div>
            <div className="md:col-span-3 space-y-2">
              <h2 className="font-mono text-xs font-medium text-emerald-200">Accountability Scope</h2>
              <p className="text-sm text-emerald-100/80 leading-relaxed">
                Role-enforced lifecycle controls, Resend OTP authentication, satellite &amp; EXIF
                evidence verification, and immutable audit logs.
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-emerald-900 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-emerald-200/80">
            <span>Nigrani — Public Infrastructure Audit &amp; Verification System</span>
            <span className="font-mono">Emerald Ledger Edition</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
