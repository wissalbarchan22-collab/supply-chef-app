import { Store, Building, HelpCircle, Settings, LogOut, Tag } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { NavigateFunction } from 'react-router-dom';

export const handleLogout = async (navigate: NavigateFunction) => {
  await supabase.auth.signOut();
  navigate('/');
};

export const moreMenuItems = [
  {
    label: 'My Catalog',
    icon: Store,
    path: '/supplier/my-catalog',
  },
  {
    label: 'Marketing',
    icon: Tag,
    path: '/supplier/my-campaigns',
  },
  {
    label: 'My Company',
    icon: Building,
    path: '/supplier/my-company',
  },
  {
    label: 'Help & Support',
    icon: HelpCircle,
    path: '/supplier/help_and_support',
  },
  {
    label: 'Settings',
    icon: Settings,
    path: '/supplier/settings',
  },
  {
    label: 'Log Out',
    icon: LogOut,
    onClick: handleLogout,
  },
];
