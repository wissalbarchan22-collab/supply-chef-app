import { useState } from 'react';
import { ArrowLeft, MapPin, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface WarehouseData {
  warehouseName: string;
  warehouseLocation: string;
  deliverToLocation: boolean;
}

export default function WarehouseSetup() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState<WarehouseData>({
    warehouseName: '', warehouseLocation: '', deliverToLocation: true,
  });

  const handleContinue = () => {
    localStorage.setItem('warehouseData', JSON.stringify(formData));
    navigate('/business-success');
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <button onClick={() => navigate(-1)} className="flex items-center text-gray-600 mb-6">
        <ArrowLeft className="w-5 h-5 mr-2" />
        {t('general.backButton')}
      </button>

      <div className="w-full max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">{t('warehouseSetup.title')}</h1>
        <p className="text-gray-600 mb-8">{t('warehouseSetup.description')}</p>

        <div className="space-y-6 mb-8">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('warehouseSetup.form.warehouseName.label')}
            </label>
            <input type="text" placeholder={t('warehouseSetup.form.warehouseName.placeholder')}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.warehouseName} onChange={e => setFormData({ ...formData, warehouseName: e.target.value })} required />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('warehouseSetup.form.warehouseLocation.label')}
            </label>
            <div className="relative">
              <input type="text" placeholder={t('warehouseSetup.form.warehouseLocation.placeholder')}
                className="w-full px-4 py-3 pl-10 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.warehouseLocation} onChange={e => setFormData({ ...formData, warehouseLocation: e.target.value })} required />
              <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-4">{t('warehouseSetup.form.deliverToLocation.title')}</h3>
            <div className="flex space-x-4">
              <button type="button"
                className={`px-6 py-3 rounded-full ${formData.deliverToLocation ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700'}`}
                onClick={() => setFormData({ ...formData, deliverToLocation: true })}>
                {t('general.yes')}
              </button>
              <button type="button"
                className={`px-6 py-3 rounded-full ${!formData.deliverToLocation ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700'}`}
                onClick={() => setFormData({ ...formData, deliverToLocation: false })}>
                {t('general.no')}
              </button>
            </div>
          </div>
        </div>

        <button className="w-full border-2 border-gray-300 text-gray-700 py-4 rounded-lg font-semibold hover:border-green-500 transition-colors flex items-center justify-center mb-6">
          <Plus className="w-5 h-5 mr-2" />
          {t('warehouseSetup.addMoreBusiness')}
        </button>

        <button onClick={handleContinue}
          className="w-full bg-green-500 text-white py-4 rounded-lg font-semibold hover:bg-green-600 transition-colors"
          disabled={!formData.warehouseName || !formData.warehouseLocation}>
          {t('warehouseSetup.createBusiness')}
        </button>
      </div>
    </div>
  );
}