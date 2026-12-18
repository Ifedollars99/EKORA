import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../ui/Spinner';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Opening your EKORA" />;
  if (!user) return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (!user.onboardingComplete) return <Navigate to="/onboarding" replace />;
  return children;
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Opening the admin console" />;
  if (!user) return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  if (user.role !== 'admin') return <Navigate to="/discover" replace />;
  return children;
}

export function GuestRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <PageLoader label="Checking your session" />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/discover'} replace />;
  return children;
}
