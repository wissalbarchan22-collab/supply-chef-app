import { useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';

interface BusinessFormData {
  businessName: string;
  deliveryAddress: string;
  stockLocation: 'business' | 'warehouse';
}

interface AddBusinessProps {
  /** Render inside a parent panel (no full-screen layout, no viewport-fixed footer). */
  embedded?: boolean;
  /** Called when the user cancels or closes the panel. */
  onClose?: () => void;
  /** Called after the business has been saved successfully. */
  onSaved?: () => void;
}

export default function AddBusiness({ embedded = false, onClose, onSaved }: AddBusinessProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { addBusiness } = useBusiness();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<BusinessFormData>({
    businessName: '',
    deliveryAddress: '',
    stockLocation: 'business',
  });

  const handleClose = () => {
    if (embedded && onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  const handleSubmit = async () => {
    if (!formData.businessName || !formData.deliveryAddress) return;

    setLoading(true);
    setError(null);

    try {
      await addBusiness({
        name: formData.businessName,
        address: formData.deliveryAddress,
        stock_location: formData.stockLocation,
        type: 'restaurant',
      });

      if (embedded && onSaved) {
        onSaved();
      } else {
        if (formData.stockLocation === 'warehouse') {
          navigate('/restaurant/warehouse-setup');
        } else {
          navigate('/restaurant/home_screens/HomeScreen');
        }
      }
    } catch (err) {
      console.error('Error creating business:', err);
      setError(err instanceof Error ? err.message : t('addBusiness.errors.creationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const rootClass = embedded
    ? 'flex flex-col h-full bg-white overflow-hidden'
    : 'min-h-screen bg-white flex flex-col';

  const footerClass = embedded
    ? 'shrink-0 p-4 bg-white border-t border-[#E5E7EB]'
    : 'sticky bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB]';

  return (
    <div className={rootClass}>
      {/* Header */}
      <header className="shrink-0 sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={handleClose} className="flex items-center gap-3">
          <ArrowLeft className="w-6 h-6 text-[#181B18]" />
        </button>
        <h1 className="text-[28px] leading-9 font-medium text-[#111827]">{t('addBusiness.title')}</h1>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-8">
        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg">{error}</div>
        )}

        <div className="space-y-2">
          <label className="block text-[14px] leading-5 font-medium text-[#111827]">
            {t('addBusiness.businessNameLabel')}
          </label>
          <input
            type="text"
            value={formData.businessName}
            onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
            placeholder={t('addBusiness.businessNamePlaceholder')}
            className="w-full h-14 px-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-[14px] leading-5 font-medium text-[#111827]">
            {t('addBusiness.deliveryAddressLabel')}
          </label>
          <div className="relative">
            <MapPin className="absolute left-4 top-4 w-6 h-6 text-gray-400" />
            <input
              type="text"
              value={formData.deliveryAddress}
              onChange={(e) => setFormData({ ...formData, deliveryAddress: e.target.value })}
              placeholder={t('addBusiness.deliveryAddressPlaceholder')}
              className="w-full h-14 pl-12 pr-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-medium text-[#111827]">
            {t('addBusiness.stockLocationTitle')}
          </h2>

          <button
            onClick={() => setFormData({ ...formData, stockLocation: 'business' })}
            className={`w-full p-4 rounded-lg border-2 transition-colors ${
              formData.stockLocation === 'business'
                ? 'border-green-500 bg-green-50'
                : 'border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="text-left">
                <h3 className="text-lg font-medium text-[#111827]">{t('addBusiness.stockAtBusinessLabel')}</h3>
                <p className="text-gray-600">{t('addBusiness.stockAtBusinessDescription')}</p>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 ${
                formData.stockLocation === 'business'
                  ? 'border-green-500 bg-green-500'
                  : 'border-gray-300'
              }`} />
            </div>
          </button>

          <button
            onClick={() => setFormData({ ...formData, stockLocation: 'warehouse' })}
            className={`w-full p-4 rounded-lg border-2 transition-colors ${
              formData.stockLocation === 'warehouse'
                ? 'border-green-500 bg-green-50'
                : 'border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="text-left">
                <h3 className="text-lg font-medium text-[#111827]">{t('addBusiness.stockAtWarehouseLabel')}</h3>
                <p className="text-gray-600">{t('addBusiness.stockAtWarehouseDescription')}</p>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 ${
                formData.stockLocation === 'warehouse'
                  ? 'border-green-500 bg-green-500'
                  : 'border-gray-300'
              }`} />
            </div>
          </button>
        </div>
      </div>

      {/* Footer — panel-scoped when embedded, sticky when standalone */}
      <div className={footerClass}>
        <button
          onClick={handleSubmit}
          disabled={!formData.businessName || !formData.deliveryAddress || loading}
          className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            t('addBusiness.addButton')
          )}
        </button>
      </div>
    </div>
  );
}