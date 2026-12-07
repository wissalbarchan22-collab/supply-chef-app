import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const navigate = useNavigate();

  // Redirect to the home screen
  React.useEffect(() => {
    navigate('/restaurant/home_screens/HomeScreen');
  }, [navigate]);

  // Return a loading state while redirecting
  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}