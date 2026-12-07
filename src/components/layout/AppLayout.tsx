import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import BottomNavigation from '../BottomNavigation';
import ToastContainer from '../ui/ToastContainer';
import { useToast } from '../../lib/hooks/useToast';
import { useNavigation } from '../../context/NavigationContext';
import LogoutConfirmationModal from '../../pages/supplier/more/LogoutConfirmationModal';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import useResponsive from '../../hooks/useResponsive';

interface AppLayoutProps {
  unreceivedOrders?: number;
  unreadMessages?: number;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  unreceivedOrders = 0,
  unreadMessages = 0,
}) => {
  const { toasts, removeToast } = useToast();
  const { showNavigation, showDesktopNav } = useNavigation();
  const [isLogoutModalOpen, setLogoutModalOpen] = useState(false);
  const navigate = useNavigate();

  // Single source of truth — covers desktop AND tablet (md breakpoint = 768px)
  // Make sure useResponsive returns true at >= 768px (md), not just lg/xl
  const isDesktop = useResponsive();

  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    const savedState = localStorage.getItem('restaurant-sidebar-state');
    if (savedState !== null) {
      setIsExpanded(savedState === 'expanded');
    }
  }, []);

  const toggleSidebar = () => {
    const newState = !isExpanded;
    setIsExpanded(newState);
    localStorage.setItem('restaurant-sidebar-state', newState ? 'expanded' : 'compact');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* Desktop/tablet: sidebar always visible. Mobile: follows route-based visibility */}
      {(isDesktop ? showDesktopNav : showNavigation) && (
        <BottomNavigation
          isDesktop={isDesktop}
          isExpanded={isExpanded}
          toggleSidebar={toggleSidebar}
          unreceivedOrders={unreceivedOrders}
          unreadMessages={unreadMessages}
          onLogoutClick={() => setLogoutModalOpen(true)}
        />
      )}

      {/* Main content shifts right on desktop/tablet, up on mobile */}
      <main
        className={`flex-1 min-h-screen transition-all duration-300 ${
          isDesktop
            ? isExpanded
              ? 'pl-64'
              : 'pl-20'
            : showNavigation
            ? 'pb-20'
            : ''
        }`}
      >
        <Outlet />
      </main>

      <ToastContainer toasts={toasts} onClose={removeToast} position="top-right" />

      {isLogoutModalOpen && (
        <LogoutConfirmationModal
          isOpen={isLogoutModalOpen}
          onClose={() => setLogoutModalOpen(false)}
          onConfirm={handleLogout}
        />
      )}
    </div>
  );
};

export default AppLayout;