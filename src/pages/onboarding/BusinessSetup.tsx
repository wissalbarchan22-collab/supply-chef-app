import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useTranslation } from 'react-i18next';

export default function BusinessSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [selectedOption, setSelectedOption] = useState<'create' | 'join'>('create');
  const [loading, setLoading] = useState(false);
  const email = location.state?.email;

  // ✅ FIX: read businessType from navigation state first, fallback to localStorage
  const [businessType, setBusinessType] = useState<'restaurant' | 'supplier'>(() => {
    const typeFromState = location.state?.businessType;
    if (typeFromState === 'restaurant' || typeFromState === 'supplier') return typeFromState;
    const stored = localStorage.getItem('businessType');
    if (stored === 'restaurant' || stored === 'supplier') return stored;
    return 'restaurant';
  });

  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setLoading(false);
      if (!session) {
        navigate('/account-setup');
      }
    };

    checkAuth();
  }, [navigate]);

  const handleContinue = async () => {
    if (selectedOption === 'create') {
      setLoading(true);
      const { data: { session }, error } = await supabase.auth.getSession();
      const user = session?.user;
      setLoading(false);

      if (error) {
        console.error("Error refreshing session:", error.message);
        return;
      }

      if (!user?.user_metadata?.full_name) {
        console.error("User's full name is missing. Redirecting to account setup.");
        navigate('/account-setup');
        return;
      }

      localStorage.setItem('businessSetupOption', selectedOption);

      // ✅ FIX: ensure these route paths exist in your router
      if (businessType === 'restaurant') {
        navigate('/restaurant/business-profile', { state: { email } });
      } else {
        navigate('/supplier/business-profile', { state: { email } });
      }
    } else {
      navigate('/join-team');
    }
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 mb-6"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('general.backButton')}
      </button>

      <div className="w-full max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">{t('onboarding.businessSetup.title')}</h1>
        <p className="text-gray-600 mb-8">
          {t('onboarding.businessSetup.description')}
        </p>

        <div className="space-y-4 mb-8">
          <button
            className={`w-full p-4 rounded-lg border-2 ${
              selectedOption === 'create'
                ? 'border-green-500 bg-green-50'
                : 'border-gray-200 hover:border-green-500'
            } transition-colors text-left`}
            onClick={() => setSelectedOption('create')}
          >
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold">{t('onboarding.businessSetup.createOption.label')}</h3>
                <p className="text-sm text-gray-600">
                  {t('onboarding.businessSetup.createOption.description')}
                </p>
              </div>
              {selectedOption === 'create' && (
                <div className="ml-auto w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>
          </button>

          <button
            className={`w-full p-4 rounded-lg border-2 ${
              selectedOption === 'join'
                ? 'border-green-500 bg-green-50'
                : 'border-gray-200 hover:border-green-500'
            } transition-colors text-left`}
            onClick={() => setSelectedOption('join')}
          >
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold">{t('onboarding.businessSetup.joinOption.label')}</h3>
                <p className="text-sm text-gray-600">
                  {t('onboarding.businessSetup.joinOption.description')}
                </p>
              </div>
              {selectedOption === 'join' && (
                <div className="ml-auto w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>
          </button>
        </div>

        <button
          onClick={handleContinue}
          className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors flex items-center justify-center"
          disabled={loading}
        >
          {loading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            t('general.continueButton')
          )}
        </button>
      </div>
    </div>
  );
}