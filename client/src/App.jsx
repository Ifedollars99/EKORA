import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { AppDataProvider } from './context/AppDataContext';
import { AdminRoute, GuestRoute, ProtectedRoute } from './components/layout/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import AdminLayout from './components/layout/AdminLayout';
import { PageLoader } from './components/ui/Spinner';
import { REGISTRATION_TOKEN_KEY } from './api/client';

const AuthPage = lazy(() => import('./pages/auth/AuthPage'));
const VerifyPage = lazy(() => import('./pages/auth/VerifyPage'));
const OnboardingPage = lazy(() => import('./pages/onboarding/OnboardingPage'));

const DiscoverPage = lazy(() => import('./pages/app/DiscoverPage'));
const MatchesPage = lazy(() => import('./pages/app/MatchesPage'));
const LikesPage = lazy(() => import('./pages/app/LikesPage'));
const MessagesPage = lazy(() => import('./pages/app/MessagesPage'));
const CommunitiesPage = lazy(() => import('./pages/app/CommunitiesPage'));
const CommunityDetailPage = lazy(() => import('./pages/app/CommunityDetailPage'));
const CreateCommunityPage = lazy(() => import('./pages/app/CreateCommunityPage'));
const ManageCommunityPage = lazy(() => import('./pages/app/ManageCommunityPage'));
const ProfilePage = lazy(() => import('./pages/app/ProfilePage'));
const EditProfilePage = lazy(() => import('./pages/app/EditProfilePage'));
const SettingsPage = lazy(() => import('./pages/app/SettingsPage'));
const MembershipPage = lazy(() => import('./pages/app/MembershipPage'));
const GuidelinesPage = lazy(() => import('./pages/app/GuidelinesPage'));
const NotificationsPage = lazy(() => import('./pages/app/NotificationsPage'));
const GiftShopPage = lazy(() => import('./pages/app/GiftShopPage'));
const GiftHistoryPage = lazy(() => import('./pages/app/GiftHistoryPage'));
const WalletPage = lazy(() => import('./pages/app/WalletPage'));

const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage'));
const AdminPhotosPage = lazy(() => import('./pages/admin/AdminPhotosPage'));
const AdminGiftsPage = lazy(() => import('./pages/admin/AdminGiftsPage'));

const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Opening EKORA" />;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (!user.onboardingComplete) return <Navigate to="/onboarding" replace />;
  return <Navigate to="/discover" replace />;
}

function StoriesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/profile${search}`} replace />;
}

function OnboardingGate() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Checking your verification" />;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  if (user?.onboardingComplete) return <Navigate to="/discover" replace />;
  if (!user && !sessionStorage.getItem(REGISTRATION_TOKEN_KEY)) {
    return <Navigate to="/auth" replace />;
  }
  return <OnboardingPage />;
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader label="Loading EKORA" />}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route
          path="/auth"
          element={
            <GuestRoute>
              <AuthPage />
            </GuestRoute>
          }
        />
        <Route
          path="/auth/verify"
          element={
            <GuestRoute>
              <VerifyPage />
            </GuestRoute>
          }
        />
        <Route path="/onboarding" element={<OnboardingGate />} />

        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/stories" element={<StoriesRedirect />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/likes" element={<LikesPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/community/:communityId" element={<MessagesPage />} />
          <Route path="/messages/:conversationId" element={<MessagesPage />} />
          <Route path="/communities" element={<CommunitiesPage />} />
          <Route path="/communities/new" element={<CreateCommunityPage />} />
          <Route path="/communities/:communityId" element={<CommunityDetailPage />} />
          <Route path="/communities/:communityId/manage" element={<ManageCommunityPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/edit" element={<EditProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="/guidelines" element={<GuidelinesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/gifts" element={<GiftShopPage />} />
          <Route path="/gifts/history" element={<GiftHistoryPage />} />
          <Route path="/wallet" element={<WalletPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="photos" element={<AdminPhotosPage />} />
          <Route path="gifts" element={<AdminGiftsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <AppDataProvider>
            <ScrollToTop />
            <AppRoutes />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4200,
                style: {
                  borderRadius: '16px',
                  background: '#0B1B33',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  padding: '12px 16px',
                  boxShadow: '0 24px 70px -28px rgba(11, 27, 51, 0.45)',
                },
                success: { iconTheme: { primary: '#C89B3C', secondary: '#0B1B33' } },
                error: { iconTheme: { primary: '#ef4444', secondary: '#ffffff' } },
              }}
            />
          </AppDataProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
