import React, { useState, useEffect } from 'react';
import { ArrowLeft, Camera, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase/client';

interface BusinessInfoProps {
  /** Render inside a parent panel (no full-screen layout, no viewport-fixed footer). */
  embedded?: boolean;
  /** Called when the user navigates back / closes the panel. */
  onClose?: () => void;
  /** Called after the business info has been saved. */
  onSaved?: () => void;
}

export default function BusinessInfo({ embedded = false, onClose, onSaved }: BusinessInfoProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness, updateBusiness } = useBusiness();
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    logo_url: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeBusiness) {
      setFormData({
        name: activeBusiness.name,
        address: activeBusiness.address || '',
        logo_url: activeBusiness.logo_url || '',
      });
    }
  }, [activeBusiness]);

  const handleClose = () => {
    if (embedded && onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeBusiness) {
      try {
        setLoading(true);
        const fileExt = file.name.split('.').pop();
        const fileName = `${activeBusiness.id}/logo.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('business-logos')
          .upload(fileName, file, { upsert: true });
        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from('business-logos').getPublicUrl(fileName);

        await updateBusiness(activeBusiness.id, { logo_url: publicUrl });
        setFormData((prev) => ({ ...prev, logo_url: publicUrl }));
      } catch (error) {
        console.error('Error uploading logo:', error);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSave = async () => {
    if (!activeBusiness) return;
    try {
      setLoading(true);
      await updateBusiness(activeBusiness.id, {
        name: formData.name,
        address: formData.address,
      });

      if (embedded && onSaved) {
        onSaved();
      } else {
        navigate('/restaurant/my_business_screens/business-preferences');
      }
    } catch (error) {
      console.error('Error updating business:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!activeBusiness) {
    return <div>{t('businessInfo.loading')}</div>;
  }

  const rootClass = embedded
    ? 'flex flex-col h-full bg-white overflow-hidden'
    : 'min-h-screen bg-white flex flex-col';

  return (
    <div className={rootClass}>
      {/* Cover image area */}
      <div className="relative w-full h-[200px] bg-gray-100 shrink-0">
        {/* Back button overlaid on cover */}
        <button
          onClick={handleClose}
          className="absolute top-4 left-4 z-10 w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-lg"
        >
          <ArrowLeft className="w-6 h-6 text-[#111827]" />
        </button>
        <button className="absolute bottom-4 right-4 w-10 h-10 bg-[#30B73A] rounded-full flex items-center justify-center">
          <Camera className="w-6 h-6 text-white" />
        </button>
      </div>

      {/* Avatar */}
      <div className="relative -mt-8 ml-4 shrink-0">
        <div className="relative w-16 h-16">
          {formData.logo_url ? (
            <img
              src={formData.logo_url}
              alt={t('businessInfo.logoAlt')}
              className="w-16 h-16 rounded-full object-cover border-4 border-white"
            />
          ) : (
            <div className="w-16 h-16 bg-gray-200 rounded-full border-4 border-white flex items-center justify-center">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <path
                  d="M26.667 28V25.6C26.667 23.9026 25.9647 22.2748 24.7145 21.0246C23.4643 19.7744 21.8365 19.072 20.1392 19.072H11.8608C10.1635 19.072 8.53571 19.7744 7.28548 21.0246C6.03524 22.2748 5.33333 23.9026 5.33333 25.6V28"
                  stroke="#909891" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                />
                <path
                  d="M16 14.4C19.3137 14.4 22 11.7137 22 8.4C22 5.08629 19.3137 2.4 16 2.4C12.6863 2.4 10 5.08629 10 8.4C10 11.7137 12.6863 14.4 16 14.4Z"
                  stroke="#909891" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            </div>
          )}
          <label className="absolute bottom-0 right-0 w-6 h-6 bg-[#30B73A] rounded-full flex items-center justify-center cursor-pointer">
            <Camera className="w-4 h-4 text-white" />
            <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
          </label>
        </div>
      </div>

      {/* Scrollable form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 mt-4">
        <div>
          <label className="block text-sm font-medium text-[#111827] mb-2">
            {t('businessInfo.businessNameLabel')}
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder={t('businessInfo.businessNamePlaceholder')}
            className="w-full h-14 px-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#111827] mb-2">
            {t('businessInfo.deliveryAddressLabel')}
          </label>
          <div className="relative">
            <MapPin className="absolute left-4 top-4 w-5 h-5 text-[#3B403C]" />
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder={t('businessInfo.deliveryAddressPlaceholder')}
              className="w-full h-14 pl-12 pr-4 rounded-lg border border-[#D7DBD7] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={loading || !formData.name || !formData.address}
          className="w-full h-11 bg-[#22972B] text-white rounded-2xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            t('businessInfo.saveButton')
          )}
        </button>
      </div>
    </div>
  );
}