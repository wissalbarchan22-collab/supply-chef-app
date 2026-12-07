import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next'; // Import useTranslation

export default function BusinessType() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation(); // Use the hook
  const email = location.state?.email;

  const handleSupplierSelect = () => {
    const businessType = 'supplier'; // Assuming 'supplier' is the type/ID you use
    localStorage.setItem('businessType', businessType); // Still store locally if needed elsewhere
    navigate('/business-setup', { state: { businessType: businessType, email: email } }); // Pass businessType in state
  };

  const handleRestaurantSelect = () => {
    const businessType = 'restaurant'; // Assuming 'restaurant' is the type/ID you use
    localStorage.setItem('businessType', businessType); // Still store locally if needed elsewhere
    navigate('/business-setup', { state: { businessType: businessType, email: email } }); // Pass businessType in state
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 mb-6"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('general.backButton')} {/* Use translated back button text */}
      </button>

      <div className="w-full max-w-md mx-auto">
        <div className="space-y-1 mb-8">
          <div className="flex space-x-2">
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-gray-200" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold mb-4">{t('onboarding.businessType.title')}</h1> {/* Translated title */}
        <p className="text-gray-600 mb-8">
          {t('onboarding.businessType.description')} {/* Translated description */}
        </p>

        <div className="space-y-4 mb-8">
          <button
            className="w-full p-4 rounded-lg border-2 border-gray-200 hover:border-green-500 transition-colors text-left"
            onClick={handleSupplierSelect}
          >
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold">{t('onboarding.businessType.supplierOption.label')}</h3> {/* Translated label */}
                <p className="text-sm text-gray-600">
                  {t('onboarding.businessType.supplierOption.description')} {/* Translated description */}
                </p>
              </div>
            </div>
          </button>

          <button
            className="w-full p-4 rounded-lg border-2 border-gray-200 hover:border-green-500 transition-colors text-left"
            onClick={handleRestaurantSelect}
          >
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold">{t('onboarding.businessType.restaurantOption.label')}</h3> {/* Translated label */}
                <p className="text-sm text-gray-600">
                  {t('onboarding.businessType.restaurantOption.description')} {/* Translated description */}
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
