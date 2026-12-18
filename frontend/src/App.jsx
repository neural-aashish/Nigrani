import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { LoadingState } from './components/common/StateBlocks';
import { AppShell } from './components/layout/AppShell';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AdminActivityLogsPage } from './pages/admin/AdminActivityLogsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { RoleDashboardPage } from './pages/dashboard/RoleDashboardPage';
import { DroneProvidersPage } from './pages/drones/DroneProvidersPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { DirectoryPage } from './pages/projects/DirectoryPage';
import { ProjectCreatePage } from './pages/projects/ProjectCreatePage';
import { ProjectDetailPage } from './pages/projects/ProjectDetailPage';
import { ProjectEditPage } from './pages/projects/ProjectEditPage';
import { ProjectsListPage } from './pages/projects/ProjectsListPage';
import { SatelliteEvidencePage } from './pages/evidence/SatelliteEvidencePage';
import { AdminDemoUsersPage } from './pages/admin/AdminDemoUsersPage';
import { LandingPage } from './pages/public/LandingPage';

const EvidenceIntelligenceGraphPage = lazy(() =>
  import('./pages/intelligence/EvidenceIntelligenceGraphPage').then((mod) => ({
    default: mod.EvidenceIntelligenceGraphPage,
  }))
);

const SiteDnaPage = lazy(() =>
  import('./pages/sitedna/SiteDnaPage').then((mod) => ({
    default: mod.SiteDnaPage,
  }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error?.code === 'ECONNABORTED' || !error?.response) return false;
        const status = error.response?.status;
        if (status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

function NotFoundPage() {
  return (
    <div className="bg-[#F7FAF8] py-20 px-4 text-center">
      <div className="mx-auto max-w-md border border-[#DCE7E0] bg-white p-8 rounded-[4px]">
        <p className="font-mono text-xs text-[#435A4F]">HTTP 404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#092218]">Page Not Found</h1>
        <p className="mt-2 text-sm text-[#435A4F]">
          The requested route does not exist in this Nigrani deployment.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
        >
          Return to Overview
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/projects" element={<ProjectsListPage mode="public" />} />
                <Route path="/projects/:id" element={<ProjectDetailPage mode="public" />} />
                <Route
                  path="/site-dna"
                  element={
                    <Suspense fallback={<LoadingState label="Loading SiteDNA Visual Biometrics..." />}>
                      <SiteDnaPage />
                    </Suspense>
                  }
                />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />

                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['official']} />}>
                <Route element={<AppShell />}>
                  <Route path="/official/dashboard" element={<RoleDashboardPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['auditor']} />}>
                <Route element={<AppShell />}>
                  <Route path="/auditor/dashboard" element={<RoleDashboardPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['citizen']} />}>
                <Route element={<AppShell />}>
                  <Route path="/citizen/dashboard" element={<RoleDashboardPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<AppShell />}>
                  <Route path="/admin/dashboard" element={<RoleDashboardPage />} />
                  <Route path="/admin/users" element={<AdminUsersPage />} />
                  <Route path="/admin/demo-users" element={<AdminDemoUsersPage />} />
                  <Route path="/admin/activity-logs" element={<AdminActivityLogsPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['official', 'admin']} />}>
                <Route element={<AppShell />}>
                  <Route path="/workspace/projects/new" element={<ProjectCreatePage />} />
                  <Route path="/workspace/projects/:id/edit" element={<ProjectEditPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<AppShell />}>
                  <Route path="/workspace/drones" element={<DroneProvidersPage mode="workspace" />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['auditor', 'admin']} />}>
                <Route element={<AppShell />}>
                  <Route
                    path="/workspace/intelligence-graph"
                    element={
                      <Suspense fallback={<LoadingState label="Loading Evidence Intelligence Graph..." />}>
                        <EvidenceIntelligenceGraphPage />
                      </Suspense>
                    }
                  />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin', 'official', 'auditor', 'citizen']} />}>
                <Route element={<AppShell />}>
                  <Route path="/workspace/projects" element={<ProjectsListPage mode="workspace" />} />
                  <Route path="/workspace/projects/:id" element={<ProjectDetailPage mode="workspace" />} />
                  <Route
                    path="/workspace/site-dna"
                    element={
                      <Suspense fallback={<LoadingState label="Loading SiteDNA Visual Biometrics..." />}>
                        <SiteDnaPage />
                      </Suspense>
                    }
                  />
                  <Route path="/workspace/evidence" element={<SatelliteEvidencePage />} />
                  <Route path="/workspace/directory" element={<DirectoryPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
