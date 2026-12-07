import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import SupplierBottomNav from '../../../components/SupplierBottomNavigation';
import { useTranslation } from 'react-i18next';

interface CustomerEditData {
  businessName: string;
  deliveryAddress: string;
  accountNumber: string;
  description: string;
  tag: string;
}

const EditCustomerProfile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { customerId } = useParams<{ customerId: string }>();
  const { activeBusiness } = useBusiness();

  const tags = [
    t('editCustomerProfile.tags.newCustomer'),
    t('editCustomerProfile.tags.loyalCustomer'),
    t('editCustomerProfile.tags.atRiskCustomer'),
    t('editCustomerProfile.tags.preferredCustomer'),
    t('editCustomerProfile.tags.nearbyCustomer'),
    t('editCustomerProfile.tags.highlyEngaged'),
    t('editCustomerProfile.tags.inactiveCustomer'),
    t('editCustomerProfile.tags.reactivatedCustomer'),
  ];

  const [formData,    setFormData]    = useState<CustomerEditData | null>(null);
  const [initialData, setInitialData] = useState<CustomerEditData | null>(null);
  const [isChanged,   setIsChanged]   = useState(false);
  const [isSaving,    setIsSaving]    = useState(false);
  const [isLoading,   setIsLoading]   = useState(true);
  const [error,       setError]       = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!customerId || !activeBusiness?.id) return;
    setIsLoading(true); setError(null);
    try {
      const { data, error } = await supabase
        .from('supplier_customer_relationships')
        .select(`
          account_number, tag, description,
          businesses!supplier_customer_relationships_customer_business_id_fkey (name, address)
        `)
        .eq('supplier_business_id', activeBusiness.id)
        .eq('customer_business_id', customerId)
        .single();

      if (error) throw error;
      if (!data) throw new Error('Customer not found or permission denied.');

      const businessInfo = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
      if (!businessInfo) throw new Error('Could not retrieve customer business details.');

      const fetchedData: CustomerEditData = {
        businessName:    businessInfo.name,
        deliveryAddress: businessInfo.address || t('editCustomerProfile.addressNotAvailable'),
        accountNumber:   data.account_number || '',
        description:     data.description || '',
        tag:             data.tag || '',
      };

      setFormData(fetchedData);
      setInitialData(fetchedData);
    } catch (err: any) {
      console.error('Error fetching customer data:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [customerId, activeBusiness, t]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (formData && initialData) {
      const hasChanged =
        formData.accountNumber !== initialData.accountNumber ||
        formData.tag !== initialData.tag ||
        formData.description !== initialData.description;
      setIsChanged(hasChanged);
    }
  }, [formData, initialData]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData(prev => (prev ? { ...prev, [id]: value } : null));
  };

  const handleTagClick = (tag: string) => {
    setFormData(prev => (prev ? { ...prev, tag } : null));
  };

  const handleSave = async () => {
    if (!customerId || !formData || !isChanged) return;
    setIsSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('supplier_customer_relationships')
        .update({ account_number: formData.accountNumber, tag: formData.tag, description: formData.description })
        .eq('supplier_business_id', activeBusiness.id)
        .eq('customer_business_id', customerId);

      if (updateError) throw updateError;
      setInitialData(formData); setIsChanged(false);
      navigate(-1);
    } catch (err: any) {
      console.error('Error saving data:', err);
      setError(t('editCustomerProfile.error.failedToSave'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <p className="text-red-500 mb-4">{t('editCustomerProfile.error.prefix')}{error}</p>
        <button onClick={() => navigate(-1)} className="px-4 py-2 bg-gray-200 rounded-md hover:bg-gray-300">
          {t('editCustomerProfile.goBack')}
        </button>
      </div>
    );
  }

  if (!formData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <p className="text-gray-500 mb-4">{t('editCustomerProfile.noData')}</p>
        <button onClick={() => navigate(-1)} className="px-4 py-2 bg-gray-200 rounded-md hover:bg-gray-300">
          {t('editCustomerProfile.goBack')}
        </button>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "''SF Pro Text'', sans-serif" }} className="max-w-4xl mx-auto bg-white min-h-screen">
      {/* Header */}
      <div className="sticky top-0 bg-white z-10">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <button onClick={() => navigate(-1)}>
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-lg font-semibold">{t('editCustomerProfile.title')}</h1>
          <button
            onClick={handleSave}
            disabled={!isChanged || isSaving}
            className={`font-semibold text-lg ${isChanged && !isSaving ? 'text-green-600' : 'text-gray-400'}`}
          >
            {isSaving ? t('editCustomerProfile.saving') : t('editCustomerProfile.save')}
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6 pb-24">
        {/* Customer Avatar & Name */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center text-2xl font-bold">
            {formData.businessName.charAt(0)}
          </div>
          <div>
            <p className="text-2xl font-bold">{formData.businessName}</p>
            <p className="text-sm text-gray-500">{formData.deliveryAddress}</p>
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-6 mb-8">
          <div className="relative">
            <label htmlFor="accountNumber" className="absolute -top-2 left-3 text-xs bg-white px-1 text-gray-500">
              {t('editCustomerProfile.form.accountNumber')}
            </label>
            <input
              type="text" id="accountNumber"
              value={formData.accountNumber} onChange={handleInputChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:border-green-500"
            />
          </div>
          <div className="relative">
            <label htmlFor="description" className="absolute -top-2 left-3 text-xs bg-white px-1 text-gray-500">
              {t('editCustomerProfile.form.description')}
            </label>
            <textarea
              id="description" value={formData.description} onChange={handleInputChange} rows={4}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:border-green-500"
            />
          </div>
        </div>

        {/* Tags Section */}
        <div>
          <h2 className="text-xs uppercase text-gray-500 font-semibold mb-3">
            {t('editCustomerProfile.tagsTitle')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {tags.map(tag => (
              <button key={tag} onClick={() => handleTagClick(tag)}
                className={`px-3 py-1.5 text-sm font-medium rounded-full border ${
                  formData.tag === tag ? 'bg-green-100 text-green-700 border-green-200' : 'bg-gray-100 text-gray-700 border-gray-200'
                }`}>
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>
      <SupplierBottomNav />
    </div>
  );
};

export default EditCustomerProfile;