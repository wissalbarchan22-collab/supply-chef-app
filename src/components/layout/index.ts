export { AppLayout } from './AppLayout';
export { AuthLayout } from './AuthLayout';
export { ErrorFallback } from './ErrorFallback';
export { LoadingScreen } from './LoadingScreen';
export { PageHeader } from './PageHeader';
export { ProtectedRoute } from './ProtectedRoute';

// Re-export default exports
import AppLayout from './AppLayout';
import AuthLayout from './AuthLayout';
import ErrorFallback from './ErrorFallback';
import LoadingScreen from './LoadingScreen';
import PageHeader from './PageHeader';
import ProtectedRoute from './ProtectedRoute';

export default {
  AppLayout,
  AuthLayout,
  ErrorFallback,
  LoadingScreen,
  PageHeader,
  ProtectedRoute
};