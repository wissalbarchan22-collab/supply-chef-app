import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  ClipboardList,
  Box,
  MessageSquare,
  Menu,
  LogOut,
  Building2,
  HelpCircle,
  Settings,
  Sparkles,
} from 'lucide-react';
import MoreMenu from './MoreMenu';
import { useNavigation } from '../context/NavigationContext';
import { useTranslation } from 'react-i18next';

interface BottomNavigationProps {
  isDesktop: boolean;
  isExpanded: boolean;
  toggleSidebar: () => void;
  unreceivedOrders?: number;
  unreadMessages?: number;
  onLogoutClick: () => void;
}

export default function BottomNavigation({
  isDesktop,
  isExpanded,
  toggleSidebar,
  unreceivedOrders = 0,
  unreadMessages = 0,
  onLogoutClick,
}: BottomNavigationProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);
  const { showNavigation, showDesktopNav } = useNavigation();
  const { t } = useTranslation();

  // Desktop sidebar always visible; mobile bottom nav follows route-based logic
  if (isDesktop ? !showDesktopNav : !showNavigation) return null;

  const isActive = (path: string) => location.pathname.includes(path);

  // Main nav items — shown on both mobile and desktop sidebar
  const mainNavItems = [
    { path: '/restaurant/home_screens/HomeScreen', icon: Home, label: t('navigation.home'), notification: 0 },
    { path: '/restaurant/chat_screens/suppliers-category', icon: MessageSquare, label: t('navigation.suppliers'), notification: unreadMessages },
    { path: '/orders', icon: Box, label: t('navigation.orders'), notification: unreceivedOrders },
    { path: '/restaurant/inventory_screens/inventory-stock', icon: ClipboardList, label: t('moreMenu.inventory'), notification: 0 },
    { path: '/restaurant/ai', icon: Sparkles, label: t('moreMenu.supplychefAi', 'SupplyChef AI'), notification: 0 },
  ];

  // Secondary items — only shown in desktop sidebar (replaces the MoreMenu sheet)
  const secondaryNavItems = [
    { path: '/restaurant/my_business_screens/business-preferences', icon: Building2, label: t('moreMenu.myBusiness') },
    { path: '/restaurant/help_and_support', icon: HelpCircle, label: t('moreMenu.helpAndSupport') },
    { path: '/settings', icon: Settings, label: t('moreMenu.settings') },
  ];

  const renderMainItem = (item: typeof mainNavItems[0]) => {
    const active = isActive(item.path);
    return (
      <Link
        key={item.path}
        to={item.path}
        className={`flex items-center p-3 rounded-lg w-full relative ${
          active ? 'bg-green-100 text-green-700' : 'text-gray-600 hover:bg-gray-100'
        } ${isExpanded ? 'justify-start' : 'justify-center'}`}
      >
        <div className="relative flex-shrink-0">
          <item.icon className="w-6 h-6" />
          {item.notification > 0 && (
            <span className="absolute -top-2 -right-3 w-4 h-4 flex items-center justify-center bg-[#4169CC] text-white text-[10px] font-medium rounded-full">
              {item.notification}
            </span>
          )}
        </div>
        {isExpanded ? (
          <span className="ml-3 text-sm font-medium whitespace-nowrap">{item.label}</span>
        ) : (
          <span className="sr-only">{item.label}</span>
        )}
      </Link>
    );
  };

  const renderSecondaryItem = (item: typeof secondaryNavItems[0]) => {
    const active = isActive(item.path);
    return (
      <Link
        key={item.path}
        to={item.path}
        className={`flex items-center p-3 rounded-lg w-full relative ${
          active ? 'bg-green-100 text-green-700' : 'text-gray-600 hover:bg-gray-100'
        } ${isExpanded ? 'justify-start' : 'justify-center'}`}
      >
        <item.icon className="w-6 h-6 flex-shrink-0" />
        {isExpanded ? (
          <span className="ml-3 text-sm font-medium whitespace-nowrap">{item.label}</span>
        ) : (
          <span className="sr-only">{item.label}</span>
        )}
      </Link>
    );
  };

  // ─── DESKTOP / TABLET SIDEBAR ──────────────────────────────────────────────
  if (isDesktop) {
    return (
      <nav
        className={`fixed top-0 left-0 h-full bg-white border-r border-gray-200 z-30 p-4 transition-all duration-300 ease-in-out flex flex-col ${
          isExpanded ? 'w-64' : 'w-20'
        }`}
      >
        {/* Logo + toggle */}
        <div className="flex items-center justify-between mb-6 h-10">
          {isExpanded && (
            <span className="text-green-700 font-bold text-lg tracking-tight">Restaurant</span>
          )}
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors ml-auto"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Main nav items */}
        <div className="flex flex-col space-y-1">
          {mainNavItems.map((item) => renderMainItem(item))}
        </div>

        {/* Divider */}
        <div className="my-3 border-t border-gray-200" />

        {/* Secondary / MoreMenu items */}
        <div className="flex flex-col space-y-1">
          {secondaryNavItems.map((item) => renderSecondaryItem(item))}
        </div>

        {/* Logout at bottom */}
        <div className="mt-auto">
          <div className="my-2 border-t border-gray-200" />
          <button
            onClick={onLogoutClick}
            className={`flex items-center p-3 rounded-lg w-full text-red-600 hover:bg-red-50 transition-colors ${
              isExpanded ? 'justify-start' : 'justify-center'
            }`}
          >
            <LogOut className="w-6 h-6 flex-shrink-0" />
            {isExpanded ? (
              <span className="ml-3 text-sm font-medium whitespace-nowrap">Log Out</span>
            ) : (
              <span className="sr-only">Log Out</span>
            )}
          </button>
        </div>
      </nav>
    );
  }

  // ─── MOBILE BOTTOM NAV ONLY ────────────────────────────────────────────────
  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30 md:hidden">
        <div className="flex justify-around">
          {mainNavItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center p-2 ${
                isActive(item.path) ? 'text-green-600' : 'text-gray-400'
              } relative`}
            >
              <div className="relative">
                <item.icon className="w-6 h-6" />
                {item.notification > 0 && (
                  <span className="absolute -top-2 -right-3 w-4 h-4 flex items-center justify-center bg-[#4169CC] text-white text-[10px] font-medium rounded-full">
                    {item.notification}
                  </span>
                )}
              </div>
              <span className="text-xs mt-1">{item.label}</span>
            </Link>
          ))}
          {/* More button — opens sheet with secondary items, mobile only */}
          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className="flex flex-col items-center p-2 text-gray-400"
          >
            <Menu className="w-6 h-6" />
            <span className="text-xs mt-1">{t('navigation.more')}</span>
          </button>
        </div>
      </nav>

      <MoreMenu isOpen={isMoreMenuOpen} onClose={() => setIsMoreMenuOpen(false)} />
    </>
  );
}