import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// List of routes where the navigation should be hidden
const HIDDEN_ROUTES = [
  '/restaurant/chat_screens/supplier/',       // hide nav inside chat layout (mobile)
  '/supplier/catalog/',
  '/supplier/add-product',
  '/restaurant/inventory_screens/add-storage',
  '/restaurant/inventory_screens/waste-logging',
  '/orders/',
  '/restaurant/chat_screens/supplier-chat'
];

/**
 * Custom hook to determine if navigation should be shown
 * @returns {boolean} Whether navigation should be shown
 */
export function useNavigation(): boolean {
  const location = useLocation();
  const [showNavigation, setShowNavigation] = useState(true);

  useEffect(() => {
    const shouldHideNavigation = HIDDEN_ROUTES.some(route =>
      location.pathname.includes(route)
    );

    setShowNavigation(!shouldHideNavigation);
  }, [location.pathname]);

  return showNavigation;
}

export default useNavigation;