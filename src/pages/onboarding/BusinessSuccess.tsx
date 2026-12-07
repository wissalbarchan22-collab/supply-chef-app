import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';

export default function BusinessSuccess() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/');
    }, 3000);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-500 to-green-600 flex items-center justify-center p-6">
      <div className="text-center text-white">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6">
          <Check className="w-12 h-12 text-green-500" />
        </div>
        <h1 className="text-3xl font-bold mb-4">Your business has been created</h1>
        <p className="text-lg opacity-90 mb-6">Redirecting to login...</p>
        <div className="w-16 h-1 bg-white/30 rounded-full mx-auto relative overflow-hidden">
          <div className="absolute top-0 left-0 h-full bg-white animate-[progress_3s_linear]"></div>
        </div>
      </div>
    </div>
  );
}
