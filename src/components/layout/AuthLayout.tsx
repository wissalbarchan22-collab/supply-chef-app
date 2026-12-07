import React from 'react';
import { Outlet } from 'react-router-dom';
import ToastContainer from '../ui/ToastContainer';
import { useToast } from '../../lib/hooks/useToast';

export const AuthLayout: React.FC = () => {
  const { toasts, removeToast } = useToast();

  return (
    <div className="min-h-screen bg-white">
      <main>
        <Outlet />
      </main>
      
      <ToastContainer 
        toasts={toasts} 
        onClose={removeToast} 
        position="top-right" 
      />
    </div>
  );
};

export default AuthLayout;