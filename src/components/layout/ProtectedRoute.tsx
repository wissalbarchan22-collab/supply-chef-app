import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/context/AuthContext';
import Spinner from '../ui/Spinner';
import { useBusiness } from '../../lib/context/BusinessContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRoles = []
}) => {
  const { user, loading } = useAuth();
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const location = useLocation();

  // Check if user has required roles
  const hasRequiredRoles = () => {
    if (requiredRoles.length === 0) return true;
    
    const userRoles = user?.user_metadata?.roles || [];
    return requiredRoles.some(role => userRoles.includes(role));
  };

  // If still loading auth or business context, show spinner
  if (loading || businessLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // If not authenticated, redirect to login
  if (!user) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  // If authenticated but no active business, and not on a business setup page, redirect to business setup
  if (
    user && 
    !activeBusiness && 
    !location.pathname.startsWith('/business-setup') && 
    !location.pathname.startsWith('/business-type') && 
    !location.pathname.startsWith('/business-success') && 
    !location.pathname.startsWith('/country-selector') && 
    !location.pathname.startsWith('/account-setup') &&
    !location.pathname.startsWith('/restaurant/business-profile') &&
    !location.pathname.startsWith('/supplier/business-profile')
  ) {
    return <Navigate to="/business-type" replace />;
  }

  // If user doesn't have required roles, redirect to default authenticated route
  if (!hasRequiredRoles()) {
    return <Navigate to="/restaurant/home_screens/HomeScreen" replace />;
  }

  // If authenticated and has required roles and active business, render children
  return <>{children}</>;
};

export default ProtectedRoute;