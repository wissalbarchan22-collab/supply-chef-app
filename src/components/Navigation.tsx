import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, ClipboardList, Store, MessageSquare, Menu } from 'lucide-react';
import MoreMenu from './MoreMenu';

interface NavigationProps {
  unreceivedOrders?: number;
  unreadMessages?: number;
}

// List of routes where the navigation should be hidden
const HIDDEN_ROUTES = [
  '/restaurant/chat_screens/supplier/',  // hide nav when inside chat layout
  '/supplier/catalog/',
  '/supplier/add-product',
  '/restaurant/inventory_screens/add-storage',
  '/restaurant/inventory_screens/waste-logging',
  '/orders/',
  '/restaurant/chat_screens/supplier-chat'
];

export default function Navigation({ unreceivedOrders = 0, unreadMessages = 0 }: NavigationProps) {
  const location = useLocation();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const { t } = useTranslation();

  const shouldHideNavigation = () => {
    return HIDDEN_ROUTES.some(route => location.pathname.includes(route));
  };

  if (shouldHideNavigation()) {
    return null;
  }

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 bg-[#F6F7F6] shadow-[0px_-1px_12px_0px_#63686326] z-40">
        <div className="grid grid-cols-5 gap-1 p-2">
          <Link
            to="/restaurant/home_screens/HomeScreen"
            className={`flex flex-col items-center p-2 ${
              location.pathname.includes('/home_screens') ? 'text-green-600' : 'text-gray-400'
            }`}
          >
            <Home className="w-6 h-6" />
            <span className="text-xs mt-1">{t('navigation.home')}</span>
          </Link>
          <Link
            to="/orders"
            className={`flex flex-col items-center p-2 ${
              location.pathname === '/orders' ? 'text-green-600' : 'text-gray-400'
            } relative`}
          >
            <div className="relative">
              <ClipboardList className="w-6 h-6" />
              {unreceivedOrders > 0 && (
                <span className="absolute -top-2 -right-3 w-4 h-4 flex items-center justify-center bg-[#4169CC] text-white text-[10px] font-medium rounded-full">
                  {unreceivedOrders}
                </span>
              )}
            </div>
            <span className="text-xs mt-1">{t('navigation.orders')}</span>
          </Link>
          <Link
            to="/restaurant/marketplace_screens/marketplace"
            className={`flex flex-col items-center p-2 ${
              location.pathname.includes('/marketplace_screens') ? 'text-green-600' : 'text-gray-400'
            }`}
          >
            <Store className="w-6 h-6" />
            <span className="text-xs mt-1">{t('navigation.market')}</span>
          </Link>
          <Link
            to="/restaurant/chat_screens/suppliers-category"
            className={`flex flex-col items-center p-2 ${
              location.pathname.includes('/chat_screens') && !location.pathname.includes('/chat_screens/supplier/') ? 'text-green-600' : 'text-gray-400'
            } relative`}
          >
            <div className="relative">
              <MessageSquare className="w-6 h-6" />
              {unreadMessages > 0 && (
                <span className="absolute -top-2 -right-3 w-4 h-4 flex items-center justify-center bg-[#4169CC] text-white text-[10px] font-medium rounded-full">
                  {unreadMessages}
                </span>
              )}
            </div>
            <span className="text-xs mt-1">{t('navigation.suppliers')}</span>
          </Link>
          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className="flex flex-col items-center p-2 text-gray-400"
          >
            <Menu className="w-6 h-6" />
            <span className="text-xs mt-1">{t('navigation.more')}</span>
          </button>
        </div>
      </nav>

      <MoreMenu
        isOpen={isMoreMenuOpen}
        onClose={() => setIsMoreMenuOpen(false)}
      />
    </>
  );
}