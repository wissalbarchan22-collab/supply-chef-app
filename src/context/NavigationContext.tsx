import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

// Routes where the MOBILE bottom nav should be hidden
const HIDDEN_ROUTES = [
  '/restaurant/chat_screens/add-external-supplier',      // hide nav inside chat layout (mobile)
  '/restaurant/chat_screens/supplier/',
  '/restaurant/home_screens/AddStockCount',
  '/restaurant/home_screens/AddWaste',
  '/restaurant/my_business_screens/assign-roles',
  '/restaurant/my_business_screens/business-info',
  '/restaurant/home_screens/SupportChat',
  '/restaurant/marketplace_screens/filter',
  '/restaurant/my_business_screens/add-business',
  '/restaurant/my_business_screens/add-team-member',
  '/orders/guide',
  '/supplier/catalog/',
  '/supplier/add-product',
  '/orders/send',
  '/orders/',
  '/restaurant/RestaurantProfile',
  '/restaurant/inventory_screens/add-storage',
  '/restaurant/business-profile',
  '/restaurant/home_screens/Waste',
  '/restaurant/home_screens/LowStock',
  '/restaurant/chat_screens/supplier-chat'
];

// Routes where the mobile nav should be explicitly visible (override HIDDEN_ROUTES)
const VISIBLE_ROUTES = [
  '/restaurant/inventory_screens/waste-logging',
  '/orders/past'
];

interface NavigationContextType {
  showNavigation: boolean;
  showDesktopNav: boolean;
  setShowNavigation: (show: boolean) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const location = useLocation();
  const [showNavigation, setShowNavigation] = useState(true);

  const showDesktopNav = true;

  useEffect(() => {
    const isExplicitlyVisible = VISIBLE_ROUTES.some(route =>
      location.pathname.includes(route)
    );

    if (isExplicitlyVisible) {
      setShowNavigation(true);
      return;
    }

    // Special case for OrderDetails page
    if (location.pathname.match(/\/orders\/[a-zA-Z0-9-]+$/)) {
      setShowNavigation(false);
      return;
    }

    const shouldHideNavigation = HIDDEN_ROUTES.some(route =>
      location.pathname.includes(route)
    );

    setShowNavigation(!shouldHideNavigation);
  }, [location.pathname]);

  return (
    <NavigationContext.Provider value={{ showNavigation, showDesktopNav, setShowNavigation }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = (): NavigationContextType => {
  const context = useContext(NavigationContext);
  if (context === undefined) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};