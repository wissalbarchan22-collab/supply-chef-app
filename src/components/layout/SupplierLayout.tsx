import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import SupplierBottomNavigation from '../SupplierBottomNavigation';
import useResponsive from '../../hooks/useResponsive';
import { useState, useEffect } from 'react';
import MoreMenu from '../../pages/supplier/more/More';
import LogoutConfirmationModal from '../../pages/supplier/more/LogoutConfirmationModal';
import { handleLogout } from '../../pages/supplier/more/menu';

export default function SupplierLayout() {
  const isDesktop = useResponsive(); // ← single source of truth, passed down as prop
  const navigate = useNavigate();
  const location = useLocation();
  const [isMoreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    const savedState = localStorage.getItem('sidebar-state');
    if (savedState !== null) {
      setIsExpanded(savedState === 'expanded');
    }
  }, []);

  const toggleSidebar = () => {
    const newState = !isExpanded;
    setIsExpanded(newState);
    localStorage.setItem('sidebar-state', newState ? 'expanded' : 'compact');
  };

  const onLogoutClick = () => {
    if (isDesktop) {
      setShowLogoutConfirm(true);
    } else {
      setMoreMenuOpen(true);
    }
  };

  const onConfirmLogout = () => {
    handleLogout(navigate);
    setShowLogoutConfirm(false);
  };

  const onCancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const isChatPage = location.pathname.startsWith('/supplier/chat/');

  return (
    <div className="min-h-screen bg-white">
      {!isChatPage || isDesktop ? (
        <SupplierBottomNavigation
          isDesktop={isDesktop} // ← pass down, no second useResponsive() call
          isExpanded={isExpanded}
          toggleSidebar={toggleSidebar}
          onMoreClick={() => setMoreMenuOpen(true)}
          onLogoutClick={onLogoutClick}
        />
      ) : null}
      <main
        className={`transition-all duration-300 ${
          isDesktop
            ? isExpanded
              ? 'pl-64'
              : 'pl-20'
            : 'pb-20'
        }`}
      >
        <Outlet />
      </main>
      <MoreMenu isOpen={isMoreMenuOpen} onClose={() => setMoreMenuOpen(false)} />
      <LogoutConfirmationModal
        isOpen={showLogoutConfirm}
        onClose={onCancelLogout}
        onConfirm={onConfirmLogout}
      />
    </div>
  );
}