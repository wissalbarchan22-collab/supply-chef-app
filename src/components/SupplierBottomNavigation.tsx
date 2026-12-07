import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  ClipboardList,
  Tag,
  Users,
  Menu,
  LogOut,
  Store,
  Building,
  HelpCircle,
  Settings,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import logo from '../assets/logo.png';
import logo2 from '../assets/logo-2.png';
import SidebarToggleIcon from './SidebarToggleIcon';

interface SupplierBottomNavigationProps {
  isDesktop: boolean; // ← passed from SupplierLayout, single source of truth
  isExpanded: boolean;
  toggleSidebar: () => void;
  onMoreClick: () => void;
  onLogoutClick: () => void;
}

export default function SupplierBottomNavigation({
  isDesktop,
  isExpanded,
  toggleSidebar,
  onMoreClick,
  onLogoutClick,
}: SupplierBottomNavigationProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const [isLogoHovered, setIsLogoHovered] = useState(false);

  const isActive = (path: string) => {
    if (path.startsWith('/supplier/orders')) {
      return location.pathname.startsWith('/supplier/orders');
    }
    return path === '/supplier/home'
      ? location.pathname === path
      : location.pathname.startsWith(path);
  };

  const mainBusinessItems = [
    { path: '/supplier/home', icon: Home, label: t('navigation.home') },
    { path: '/supplier/orders/upcoming', icon: ClipboardList, label: t('navigation.orders') },
    { path: '/supplier/my-campaigns', icon: Tag, label: t('navigation.marketing') },
    { path: '/supplier/customers', icon: Users, label: t('navigation.customers') },
    { path: '/supplier/my-catalog', icon: Store, label: 'My Catalog' },
    { path: '/supplier/my-company', icon: Building, label: 'My Company' },
  ];

  const secondarySupportItems = [
    { path: '/supplier/help_and_support', icon: HelpCircle, label: 'Help & Support' },
    { path: '/supplier/settings', icon: Settings, label: 'Settings' },
  ];

  const renderNavItem = (item: any) => {
    const className = `flex items-center p-3 rounded-lg relative w-full ${
      isActive(item.path)
        ? 'bg-green-100 text-green-700'
        : 'text-gray-600 hover:bg-gray-100'
    } ${isExpanded ? 'justify-start' : 'justify-center'}`;

    return (
      <Link key={item.path} to={item.path} className={className}>
        <item.icon className="w-6 h-6 flex-shrink-0" />
        {isExpanded ? (
          <span className="ml-3 text-sm font-medium whitespace-nowrap">
            {item.label}
          </span>
        ) : (
          <span className="sr-only">{item.label}</span>
        )}
      </Link>
    );
  };

  // ─── DESKTOP SIDEBAR ───────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <nav
        className={`fixed top-0 left-0 h-full bg-white border-r border-gray-200 z-30 p-4 transition-all duration-300 ease-in-out flex flex-col ${
          isExpanded ? 'w-64' : 'w-20'
        }`}
      >
        <div
          className="relative flex items-center justify-between mb-4 h-10"
          onMouseEnter={() => !isExpanded && setIsLogoHovered(true)}
          onMouseLeave={() => !isExpanded && setIsLogoHovered(false)}
        >
          <div
            className={`absolute top-1/2 -translate-y-1/2 left-0 transition-all duration-300 flex items-center gap-2 ${
              !isExpanded && isLogoHovered ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}
          >
            <img src={logo} alt="Supplier Logo" className="w-10 h-10" />
            <img
              src={logo2}
              alt="Supplier Logo Text"
              className={`h-6 transition-all duration-300 ease-in-out ${
                isExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0'
              }`}
            />
          </div>
          <button
            onClick={toggleSidebar}
            className={`absolute top-1/2 -translate-y-1/2 p-2 rounded-lg transition-all duration-300 ease-in-out
              ${isExpanded ? 'right-0' : 'left-1/2 -translate-x-1/2'}
              ${
                !isExpanded && isLogoHovered
                  ? 'opacity-100 scale-100'
                  : isExpanded
                  ? 'opacity-100'
                  : 'opacity-0 scale-95'
              }`}
          >
            <SidebarToggleIcon isExpanded={isExpanded} />
          </button>
        </div>

        <div className="flex-grow flex flex-col space-y-2">
          {mainBusinessItems.map((item) => renderNavItem(item))}
          <div className="my-1 border-t border-gray-200" />
          {secondarySupportItems.map((item) => renderNavItem(item))}
        </div>

        <div className="mt-auto">
          <div className="my-1 border-t border-gray-200" />
          <button
            onClick={onLogoutClick}
            className={`flex items-center p-3 rounded-lg relative w-full text-red-600 hover:bg-red-50 ${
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

  // ─── MOBILE BOTTOM NAV ─────────────────────────────────────────────────────
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30">
      <div className="flex justify-around">
        {mainBusinessItems.slice(0, 4).map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center p-2 ${
              isActive(item.path) ? 'text-green-600' : 'text-gray-400'
            }`}
          >
            <item.icon className="w-6 h-6" />
            <span className="text-xs mt-1">{item.label}</span>
          </Link>
        ))}
        <button
          onClick={onMoreClick}
          className="flex flex-col items-center p-2 text-gray-400"
        >
          <Menu className="w-6 h-6" />
          <span className="text-xs mt-1">{t('navigation.more')}</span>
        </button>
      </div>
    </nav>
  );
}