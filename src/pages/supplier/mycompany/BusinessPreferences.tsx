import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, MapPin, Globe, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useTranslation } from 'react-i18next';

interface BusinessRow {
  id: string; name: string; address: string; city: string | null;
  region: string | null; country: string | null; logo_url: string | null;
  banner_url: string | null; website_url: string | null;
  type: string; supplier_type: string | null; user_id: string;
}

interface SupplierRow {
  id: string; name: string; logo: string | null; description: string | null;
  category: string; business_id: string; is_internal: boolean;
  min_order_amount: number | null; delivery_fee: number | null;
  website_url: string | null; banner_url: string | null;
  contact_email: string | null; contact_phone: string | null; status: string;
}

interface FormState {
  businessName: string; address: string; city: string; region: string;
  country: string; logoUrl: string; bannerUrl: string; websiteUrl: string;
  description: string; minOrderAmount: string; deliveryFee: string;
}

interface FormErrors { businessName?: string; address?: string; }
interface Toast { message: string; type: 'success' | 'error'; }

const useBusinessProfile = () => {
  const { t } = useTranslation();
  const [business,        setBusiness]        = useState<BusinessRow | null>(null);
  const [supplier,        setSupplier]        = useState<SupplierRow | null>(null);
  const [formState,       setFormState]       = useState<FormState>({
    businessName: '', address: '', city: '', region: '', country: 'US',
    logoUrl: '', bannerUrl: '', websiteUrl: '', description: '', minOrderAmount: '', deliveryFee: '',
  });
  const [formErrors,      setFormErrors]      = useState<FormErrors>({});
  const [loading,         setLoading]         = useState(true);
  const [saving,          setSaving]          = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [logoUploading,   setLogoUploading]   = useState(false);
  const [toast,           setToast]           = useState<Toast | null>(null);
  const [userId,          setUserId]          = useState<string | null>(null);

  const initialFormState = useRef<FormState | null>(null);
  const isDirty = initialFormState.current !== null &&
    JSON.stringify(formState) !== JSON.stringify(initialFormState.current);

  useEffect(() => { loadProfile(); }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), toast.type === 'success' ? 3000 : 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const loadProfile = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      setToast({ message: t('businessPreferences.error.notAuthenticated'), type: 'error' });
      return;
    }
    setUserId(user.id);

    const { data: businessData, error: businessError } = await supabase
      .from('businesses').select('*').eq('user_id', user.id).single();
    if (businessError || !businessData) { setLoading(false); return; }
    setBusiness(businessData);

    const { data: supplierData, error: supplierError } = await supabase
      .from('suppliers').select('*').eq('business_id', businessData.id).single();
    if (supplierError || !supplierData) {
      setLoading(false);
      setToast({ message: t('businessPreferences.error.supplierNotFound'), type: 'error' });
    } else {
      setSupplier(supplierData);
    }

    const loaded: FormState = {
      businessName:   businessData.name || '',
      address:        businessData.address || '',
      city:           businessData.city || '',
      region:         businessData.region || '',
      country:        businessData.country || 'US',
      logoUrl:        businessData.logo_url || '',
      bannerUrl:      businessData.banner_url || '',
      websiteUrl:     businessData.website_url || '',
      description:    supplierData?.description || '',
      minOrderAmount: supplierData?.min_order_amount?.toString() || '',
      deliveryFee:    supplierData?.delivery_fee?.toString() || '',
    };
    setFormState(loaded);
    initialFormState.current = loaded;
    setLoading(false);
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormState(prev => ({ ...prev, [name]: value }));
  };

  const uploadImage = async (file: File, type: 'banner' | 'logo') => {
    if (!userId) { setToast({ message: t('businessPreferences.error.noUserForUpload'), type: 'error' }); return; }
    if (file.size > 5 * 1024 * 1024) { setToast({ message: t('businessPreferences.error.fileTooLarge'), type: 'error' }); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setToast({ message: t('businessPreferences.error.invalidFileType'), type: 'error' }); return;
    }
    const isBanner = type === 'banner';
    if (isBanner) setBannerUploading(true); else setLogoUploading(true);

    const fileExt  = file.name.split('.').pop();
    const filePath = `${userId}/${type}.${fileExt}`;
    const BUCKET   = 'business-logos';

    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, file, { upsert: true });
    if (uploadError) {
      setToast({ message: t('businessPreferences.error.uploadFailed', { msg: uploadError.message }), type: 'error' });
    } else {
      const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
      if (isBanner) setFormState(prev => ({ ...prev, bannerUrl: publicUrl }));
      else setFormState(prev => ({ ...prev, logoUrl: publicUrl }));
    }
    if (isBanner) setBannerUploading(false); else setLogoUploading(false);
  };

  const handleSave = async () => {
    const errors: FormErrors = {};
    if (!formState.businessName.trim()) errors.businessName = t('businessPreferences.error.nameRequired');
    if (!formState.address.trim())      errors.address      = t('businessPreferences.error.addressRequired');
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!userId || !business) {
      setToast({ message: t('businessPreferences.error.cannotSave'), type: 'error' }); return;
    }
    setSaving(true);

    const { data: upsertedBusiness, error: businessError } = await supabase
      .from('businesses').upsert({
        id: business.id, user_id: userId, name: formState.businessName,
        address: formState.address, city: formState.city, region: formState.region,
        country: formState.country, logo_url: formState.logoUrl, banner_url: formState.bannerUrl,
        website_url: formState.websiteUrl, type: business.type, supplier_type: business.supplier_type,
      }).select().single();

    if (businessError) {
      setToast({ message: businessError.message, type: 'error' }); setSaving(false); return;
    }

    if (!supplier) {
      initialFormState.current = { ...formState };
      setToast({ message: t('businessPreferences.toast.savedSuccess'), type: 'success' });
      setSaving(false); return;
    }

    const { error: supplierError } = await supabase.from('suppliers').upsert({
      id: supplier.id, business_id: upsertedBusiness.id, name: formState.businessName,
      logo: formState.logoUrl, description: formState.description,
      min_order_amount: formState.minOrderAmount ? parseFloat(formState.minOrderAmount) : null,
      delivery_fee:     formState.deliveryFee    ? parseFloat(formState.deliveryFee)    : null,
      website_url: formState.websiteUrl, banner_url: formState.bannerUrl,
      category: supplier.category, is_internal: supplier.is_internal,
      status: supplier.status, contact_email: supplier.contact_email, contact_phone: supplier.contact_phone,
    });

    if (supplierError) {
      setToast({ message: supplierError.message, type: 'error' });
    } else {
      initialFormState.current = { ...formState };
      setToast({ message: t('businessPreferences.toast.savedSuccess'), type: 'success' });
    }
    setSaving(false);
  };

  return {
    business, formState, formErrors, loading, saving, isDirty,
    bannerUploading, logoUploading, toast,
    handleFormChange, handleSave, uploadImage,
  };
};

interface BusinessPreferencesProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function BusinessPreferences({ embedded = false, onBack }: BusinessPreferencesProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    business, formState, formErrors, loading, saving, isDirty,
    bannerUploading, logoUploading, toast,
    handleFormChange, handleSave, uploadImage,
  } = useBusinessProfile();

  const handleBack = onBack ?? (() => navigate(-1));
  const bannerFileRef = useRef<HTMLInputElement>(null);
  const logoFileRef   = useRef<HTMLInputElement>(null);

  const handleFileTrigger = (ref: React.RefObject<HTMLInputElement>) => ref.current?.click();
  const handleFileChange  = (e: React.ChangeEvent<HTMLInputElement>, type: 'banner' | 'logo') => {
    const file = e.target.files?.[0];
    if (file) uploadImage(file, type);
    e.target.value = '';
  };

  if (loading) {
    return (
      <div className={embedded ? '' : 'min-h-screen bg-white'}>
        <div className="max-w-4xl mx-auto animate-pulse">
          <div className="relative">
            <div className="h-48 md:h-64 bg-gray-200 rounded-lg" />
            <div className="absolute -bottom-8 left-4">
              <div className="w-16 h-16 md:w-20 rounded-full bg-gray-300 p-1" />
            </div>
          </div>
          <div className="pt-12 px-4 pb-6">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-6" />
            <div className="h-12 bg-gray-200 rounded w-full mb-6" />
            <div className="h-12 bg-gray-200 rounded w-full mb-6" />
            <div className="h-32 bg-gray-200 rounded w-full mb-6" />
          </div>
        </div>
      </div>
    );
  }

  if (!business && !loading) {
    return (
      <div className={embedded ? '' : 'min-h-screen bg-white'}>
        <div className="flex flex-col items-center justify-center h-64">
          <p className="text-xl text-gray-600">{t('businessPreferences.error.businessNotFound')}</p>
          <button onClick={handleBack} className="mt-4 text-green-600 hover:underline">
            {t('general.backButton')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? 'h-full overflow-y-auto' : 'min-h-screen bg-white'}>
      <div className="max-w-4xl mx-auto">

        {/* HEADER & IMAGES */}
        <div className="relative">
          {!embedded && (
            <button
              onClick={handleBack}
              className="absolute top-3 left-3 z-10 w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-md hover:bg-gray-50"
            >
              <ArrowLeft className="w-4 h-4 text-gray-900" />
            </button>
          )}

          {/* Banner */}
          <div className="relative h-48 md:h-64 bg-gray-200 overflow-hidden">
            {formState.bannerUrl && (
              <img src={formState.bannerUrl} alt={t('businessPreferences.banner.alt')} className="w-full h-full object-cover" />
            )}
            <button
              onClick={() => handleFileTrigger(bannerFileRef)}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-green-600 rounded-full flex items-center justify-center shadow-lg hover:bg-green-700"
            >
              <Camera className="w-5 h-5 text-white" />
            </button>
            {bannerUploading && (
              <div className="absolute inset-0 bg-black bg-opacity-30 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-white animate-spin" />
              </div>
            )}
          </div>

          {/* Logo */}
          <div className="absolute -bottom-8 left-4">
            <div className="relative w-16 md:w-20 h-16 md:h-20 rounded-full bg-white p-1 shadow-lg">
              <div className="w-full h-full rounded-full bg-orange-100 flex items-center justify-center overflow-hidden">
                {formState.logoUrl ? (
                  <img src={formState.logoUrl} alt={t('businessPreferences.logo.alt')} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-orange-800 text-xs font-medium text-center leading-tight">
                    {t('businessPreferences.logo.placeholder')}
                  </span>
                )}
              </div>
              {logoUploading && (
                <div className="absolute inset-1 rounded-full bg-black bg-opacity-30 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                </div>
              )}
              <button
                onClick={() => handleFileTrigger(logoFileRef)}
                className="absolute -bottom-1 -right-1 w-7 h-7 bg-green-600 rounded-full flex items-center justify-center shadow-md hover:bg-green-700"
              >
                <Camera className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>

          <input type="file" accept="image/*" ref={bannerFileRef} onChange={(e) => handleFileChange(e, 'banner')} className="hidden" />
          <input type="file" accept="image/*" ref={logoFileRef}   onChange={(e) => handleFileChange(e, 'logo')}   className="hidden" />
        </div>

        {/* FORM */}
        <div className="pt-12 px-4 md:px-6 pb-8">
          <div className="space-y-4 md:space-y-6">

            <div>
              <label className="block text-gray-600 text-xs md:text-sm mb-1">
                {t('businessPreferences.form.companyName')}
              </label>
              <input name="businessName" type="text" value={formState.businessName} onChange={handleFormChange}
                className={`w-full px-3 py-2.5 border rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 ${formErrors.businessName ? 'border-red-500' : 'border-gray-300'}`} />
              {formErrors.businessName && <p className="text-red-500 text-xs mt-1">{formErrors.businessName}</p>}
            </div>

            <div>
              <label className="block text-gray-600 text-xs md:text-sm mb-1">
                {t('businessPreferences.form.companyAddress')}
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input name="address" type="text" placeholder={t('businessPreferences.form.addressPlaceholder')}
                  value={formState.address} onChange={handleFormChange}
                  className={`w-full pl-10 pr-3 py-2.5 border rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 ${formErrors.address ? 'border-red-500' : 'border-gray-300'}`} />
              </div>
              {formErrors.address && <p className="text-red-500 text-xs mt-1">{formErrors.address}</p>}
            </div>

            <div>
              <label className="block text-gray-600 text-xs md:text-sm mb-1">
                {t('businessPreferences.form.description')} <span className="text-gray-400">({t('general.optional')})</span>
              </label>
              <textarea name="description" value={formState.description} onChange={handleFormChange}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 resize-none" rows={5} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-600 text-xs md:text-sm mb-1">
                  {t('businessPreferences.form.minOrder')}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <input name="minOrderAmount" type="number" min="0" placeholder="0"
                    value={formState.minOrderAmount} onChange={handleFormChange}
                    className="w-full pl-6 pr-3 py-2.5 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500" />
                </div>
              </div>
              <div>
                <label className="block text-gray-600 text-xs md:text-sm mb-1">
                  {t('businessPreferences.form.deliveryFee')}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <input name="deliveryFee" type="number" min="0" placeholder="0"
                    value={formState.deliveryFee} onChange={handleFormChange}
                    className="w-full pl-6 pr-3 py-2.5 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-gray-600 text-xs md:text-sm mb-1">
                {t('businessPreferences.form.website')}
              </label>
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input name="websiteUrl" type="text" placeholder={t('businessPreferences.form.websitePlaceholder')}
                  value={formState.websiteUrl} onChange={handleFormChange}
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500" />
              </div>
            </div>
          </div>

          <button onClick={handleSave} disabled={saving || !isDirty}
            className="w-full mt-8 bg-green-600 text-white rounded-full py-3 md:py-4 text-base md:text-lg font-medium hover:bg-green-700 shadow-lg transition-colors flex items-center justify-center disabled:bg-gray-300 disabled:text-gray-400 disabled:shadow-none disabled:cursor-not-allowed">
            {saving ? (
              <><Loader2 className="w-6 h-6 mr-2 animate-spin" />{t('businessPreferences.saving')}</>
            ) : (
              t('businessPreferences.save')
            )}
          </button>
        </div>
      </div>

      {toast && (
        <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full px-6 py-3 shadow-lg z-50 text-white text-sm font-medium ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}