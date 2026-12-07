import { useState, useEffect } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../lib/context/BusinessContext';

interface BusinessProfileData {
  businessName: string;
  deliveryAddress: string;
  stockLocation: 'business' | 'warehouse';
}

export default function RestaurantProfile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { user: authUser, loading: authLoading } = useSupabaseAuth();
  const { addBusiness, setActiveBusiness, loading: businessLoading } = useBusiness();
  const email = location.state?.email;

  const [formData, setFormData] = useState<BusinessProfileData>({
    businessName: '', deliveryAddress: '', stockLocation: 'business',
  });
  const [error,       setError]       = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!authUser) navigate('/account-setup');
  }, [authUser, authLoading, navigate]);

  const handleContinue = async () => {
    setError(null); setFormLoading(true);
    if (!authUser) { setError(t('restaurantProfile.error.authMissing')); setFormLoading(false); return; }
    try {
      const newBusiness = await addBusiness({
        name: formData.businessName, address: formData.deliveryAddress,
        stock_location: formData.stockLocation, type: 'restaurant',
      });
      if (!newBusiness) throw new Error(t('restaurantProfile.error.createBusinessFailed'));
      const { error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) throw refreshError;
      await setActiveBusiness(newBusiness);
      navigate('/business-success', { state: { email } });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.unexpected'));
      console.error('Error during business setup:', err);
    } finally { setFormLoading(false); }
  };

  const isContinueDisabled = !formData.businessName || !formData.deliveryAddress || formLoading || authLoading || businessLoading;

  return (
    <div className="min-h-screen bg-white p-6">
      <button onClick={() => navigate(-1)} className="flex items-center text-gray-600 mb-6">
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('general.backButton')}
      </button>

      <div className="w-full max-w-md mx-auto">
        <div className="space-y-1 mb-8">
          <div className="flex space-x-2">
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-green-500" />
            <div className="h-1 flex-1 rounded bg-green-500" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold mb-4">{t('restaurantProfile.title')}</h1>
        <p className="text-gray-600 mb-8">{t('restaurantProfile.description')}</p>

        {error && <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6">{error}</div>}

        <div className="space-y-6 mb-8">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('restaurantProfile.form.restaurantName.label')}
            </label>
            <input type="text" placeholder={t('restaurantProfile.form.restaurantName.placeholder')}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.businessName} onChange={e => setFormData({ ...formData, businessName: e.target.value })} required />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('restaurantProfile.form.deliveryAddress.label')}
            </label>
            <div className="relative">
              <input type="text" placeholder={t('restaurantProfile.form.deliveryAddress.placeholder')}
                className="w-full px-4 py-3 pl-10 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.deliveryAddress} onChange={e => setFormData({ ...formData, deliveryAddress: e.target.value })} required />
              <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-4">{t('restaurantProfile.form.stockLocation.title')}</h3>
            <div className="space-y-3">
              {[
                { key: 'business',  labelKey: 'restaurantProfile.form.stockLocation.restaurant.label', descKey: 'restaurantProfile.form.stockLocation.restaurant.description' },
                { key: 'warehouse', labelKey: 'restaurantProfile.form.stockLocation.warehouse.label',  descKey: 'restaurantProfile.form.stockLocation.warehouse.description' },
              ].map(opt => (
                <button key={opt.key} type="button"
                  className={`w-full p-4 rounded-lg border-2 ${formData.stockLocation === opt.key ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-green-500'} transition-colors text-left`}
                  onClick={() => setFormData({ ...formData, stockLocation: opt.key as 'business' | 'warehouse' })}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">{t(opt.labelKey)}</h4>
                      <p className="text-sm text-gray-600">{t(opt.descKey)}</p>
                    </div>
                    {formData.stockLocation === opt.key && (
                      <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <button onClick={handleContinue} disabled={isContinueDisabled}
          className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center">
          {formLoading || authLoading || businessLoading
            ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : t('restaurantProfile.button.createRestaurant')}
        </button>
      </div>
    </div>
  );
}