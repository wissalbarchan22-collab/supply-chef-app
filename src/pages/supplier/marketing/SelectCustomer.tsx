import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MarketingService } from '../../../lib/services/marketing';
import { CustomerRelationship, Product, Campaign } from '../../../lib/types';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Spinner from '../../../components/ui/Spinner';
import CampaignPreviewOverlay from '../../../components/marketing/CampaignPreviewOverlay';
import { isFuture } from 'date-fns';
import { supabase } from '../../../lib/supabase';
import { Eye, ArrowLeft, X } from 'lucide-react';
import CampaignSuccessScreen from '../../../components/marketing/CampaignSuccessScreen';
import { useTranslation } from 'react-i18next';

interface Props {
  embedded?: boolean;
  campaignData?: Omit<Campaign, 'id' | 'created_at' | 'updated_at'>;
  selectedProductIds?: string[];
  campaignId?: string;
  onClose?: () => void;
  onSent?: () => void;
}

const SelectCustomer = ({ embedded = false, campaignData: propCampaignData, selectedProductIds: propProductIds, campaignId: propCampaignId, onClose, onSent }: Props = {}) => {
  const { t } = useTranslation();
  const [allCustomers, setAllCustomers]           = useState<CustomerRelationship[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<CustomerRelationship[]>([]);
  const [selectedCustomers, setSelectedCustomers] = useState<string[]>([]);
  const [selectedProducts, setSelectedProducts]   = useState<Product[]>([]);
  const [activeCategory, setActiveCategory]       = useState(() => t('selectCustomer.categoryAll'));
  const [searchQuery, setSearchQuery]             = useState('');
  const [isLoading, setIsLoading]                 = useState(true);
  const [isSending, setIsSending]                 = useState(false);
  const [showSuccess, setShowSuccess]             = useState(false);
  const [error, setError]                         = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen]         = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { activeBusiness } = useBusiness();

  const campaignData = propCampaignData ?? location.state?.campaignData;
  const selectedProductIds: string[] = propProductIds ?? location.state?.selectedProductIds ?? [];
  const campaignId = propCampaignId ?? location.state?.campaignId as string | undefined;

  const categories = [
    t('selectCustomer.categoryAll'),
    t('selectCustomer.categoryTransactional'),
    t('selectCustomer.categoryInvited'),
  ];

  // Maps translated category labels to the English status values stored in the DB
  const categoryStatusMap: Record<string, string> = {
    [t('selectCustomer.categoryTransactional')]: 'Transactional',
    [t('selectCustomer.categoryInvited')]: 'Invited',
  };

  useEffect(() => {
    if (!campaignData) {
      if (!embedded) { alert(t('selectCustomer.error.noCampaignData')); navigate('/supplier/new-campaign'); }
      return;
    }
    const fetchData = async () => {
      if (!activeBusiness?.id) {
        setError(t('selectCustomer.error.noActiveBusiness'));
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        if (selectedProductIds.length > 0) {
          const { data: productsData } = await supabase.from('items').select('id, name, category, price, unit, image').in('id', selectedProductIds);
          setSelectedProducts((productsData ?? []).map(item => ({ id: item.id, name: item.name, category: item.category, price: item.price, unit: item.unit, image_url: item.image })));
        }
        const { data: relationships, error: relError } = await supabase
          .from('supplier_customer_relationships').select('customer_business_id, relationship').eq('supplier_business_id', activeBusiness.id);
        if (relError) {
          if (relError.code === 'PGRST116') { setAllCustomers([]); setFilteredCustomers([]); return; }
          throw relError;
        }
        const customerIds = relationships ? relationships.map(r => r.customer_business_id) : [];
        if (customerIds.length === 0) { setAllCustomers([]); setFilteredCustomers([]); return; }
        const { data: businesses } = await supabase.from('businesses').select('id, name, logo_url, type').in('id', customerIds);
        const customers: CustomerRelationship[] = (businesses ?? []).map(biz => {
          const rel = relationships?.find(r => r.customer_business_id === biz.id);
          return {
            id: biz.id, name: biz.name, logo_url: biz.logo_url, type: biz.type,
            relationship_status: rel?.relationship
              ? (rel.relationship.charAt(0).toUpperCase() + rel.relationship.slice(1)) as 'Transactional' | 'Invited'
              : undefined
          };
        });
        setAllCustomers(customers);
        setFilteredCustomers(customers);
      } catch (err) {
        setError(t('selectCustomer.error.failedToLoad'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness?.id, campaignData, navigate, embedded, t]);

  useEffect(() => {
    let results = allCustomers;
    if (activeCategory !== t('selectCustomer.categoryAll')) {
      const statusFilter = categoryStatusMap[activeCategory];
      results = results.filter(c => c.relationship_status === statusFilter);
    }
    if (searchQuery.trim()) results = results.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()));
    setFilteredCustomers(results);
  }, [searchQuery, activeCategory, allCustomers, t]);

  useEffect(() => {
    if (!campaignId) return;
    supabase.from('campaign_targets').select('customer_business_id').eq('campaign_id', campaignId)
      .then(({ data }) => { if (data?.length) setSelectedCustomers(data.map(d => d.customer_business_id)); });
  }, [campaignId]);

  const handleSend = async () => {
    if (!campaignData || selectedCustomers.length === 0) return;
    setIsSending(true);
    try {
      let finalId: string;
      if (campaignId) {
        finalId = campaignId;
        await supabase.from('campaign_products').delete().eq('campaign_id', campaignId);
        await supabase.from('campaign_targets').delete().eq('campaign_id', campaignId);
      } else {
        const newCampaign = await MarketingService.createCampaign(campaignData);
        finalId = newCampaign.id;
      }
      if (selectedProductIds.length > 0) await MarketingService.addProductsToCampaign(finalId, selectedProductIds);
      await MarketingService.targetCustomersForCampaign(finalId, selectedCustomers);
      const status = isFuture(new Date(campaignData.start_date)) ? 'scheduled' : 'active';
      await MarketingService.updateCampaignStatus(finalId, status);
      setShowSuccess(true);
      setTimeout(() => {
        if (embedded && onSent) onSent();
        else navigate('/supplier/my-campaigns', { replace: true });
      }, 2000);
    } catch {
      alert(t('selectCustomer.error.failedToSend'));
    } finally {
      setIsSending(false);
    }
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  if (isLoading) return <div className={`flex items-center justify-center ${embedded ? 'h-full' : 'min-h-screen'}`}><Spinner /></div>;
  if (error) return <div className="text-center py-10">{error}</div>;
  if (showSuccess) return <CampaignSuccessScreen title={campaignData?.title} />;

  return (
    <div className={`bg-white font-sans ${embedded ? 'flex flex-col h-full' : 'min-h-screen'}`}>
      {/* Header */}
      <div className={`p-4 border-b ${embedded ? 'flex-shrink-0' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-gray-900" />
            </button>
            <div>
              <h1 className={`font-bold ${embedded ? 'text-base' : 'text-xl'}`}>
                {t('selectCustomer.title')}
              </h1>
              <p className="text-sm text-gray-500">{t('selectCustomer.subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPreviewOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full border border-green-600 text-green-600 text-sm font-semibold hover:bg-green-50 transition-colors"
            >
              <Eye size={14} strokeWidth={2} />{t('selectCustomer.preview')}
            </button>
            {embedded && onClose && (
              <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={`p-4 ${embedded ? 'flex-1 overflow-y-auto' : ''} pb-24`}>
        <div className="w-full bg-gray-200 rounded-full h-1.5 mb-4">
          <div className="bg-green-600 h-1.5 rounded-full w-full" />
        </div>

        <div className="relative mb-4">
          <input
            type="text"
            placeholder={t('selectCustomer.searchPlaceholder')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full p-3 pl-10 border rounded-full bg-gray-100"
          />
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 112 8z" clipRule="evenodd" />
          </svg>
        </div>

        <div className="flex space-x-2 mb-4 overflow-x-auto">
          {categories.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap ${activeCategory === cat ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
              {cat}
            </button>
          ))}
        </div>

        <div className="flex justify-between items-center mb-4">
          <p className="text-sm text-gray-600">
            {t('selectCustomer.selectedCount', { count: selectedCustomers.length })}
          </p>
          <div className="flex items-center">
            <label htmlFor="selectAllCust" className="mr-2 text-sm font-medium text-gray-700">
              {t('selectCustomer.selectAll')}
            </label>
            <input type="checkbox" id="selectAllCust"
              className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500"
              checked={filteredCustomers.length > 0 && selectedCustomers.length === filteredCustomers.length}
              onChange={() => setSelectedCustomers(
                filteredCustomers.length > 0 && selectedCustomers.length === filteredCustomers.length
                  ? [] : filteredCustomers.map(c => c.id)
              )}
            />
          </div>
        </div>

        <div className="space-y-3 pb-4">
          {filteredCustomers.length === 0 && (
            <p className="text-center text-gray-400 py-10">{t('selectCustomer.noCustomers')}</p>
          )}
          {filteredCustomers.map(customer => (
            <div key={customer.id}
              onClick={() => setSelectedCustomers(prev => prev.includes(customer.id) ? prev.filter(id => id !== customer.id) : [...prev, customer.id])}
              className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${selectedCustomers.includes(customer.id) ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:bg-gray-50'}`}>
              <div className="flex items-center">
                <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mr-3 overflow-hidden flex-shrink-0">
                  {customer.logo_url ? (
                    <img src={customer.logo_url} alt={customer.name} className="w-full h-full object-cover" />
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D1D5DB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4Z"/><path d="M17 9H7"/><path d="M7 13h4"/></svg>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{customer.name}</p>
                  {customer.type && <p className="text-xs text-gray-500">{customer.type}</p>}
                  {customer.relationship_status && (
                    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full mt-0.5 ${customer.relationship_status === 'Transactional' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                      {customer.relationship_status}
                    </span>
                  )}
                </div>
              </div>
              <input type="checkbox"
                className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 flex-shrink-0"
                checked={selectedCustomers.includes(customer.id)}
                onChange={() => setSelectedCustomers(prev => prev.includes(customer.id) ? prev.filter(id => id !== customer.id) : [...prev, customer.id])}
                onClick={e => e.stopPropagation()}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className={`${embedded ? 'p-4 border-t bg-white flex-shrink-0' : 'fixed bottom-0 left-0 right-0 p-4 bg-white border-t z-40'} flex justify-between items-center gap-4`}>
        <p className="text-sm text-gray-500">
          {selectedCustomers.length > 0
            ? t('selectCustomer.footerSelected', { count: selectedCustomers.length })
            : t('selectCustomer.footerNone')}
        </p>
        <div className="flex gap-3">
          <button onClick={handleBack} className="px-5 py-2.5 rounded-full font-semibold border border-gray-300 text-gray-700 text-sm">
            {t('selectCustomer.cancel')}
          </button>
          <button
            onClick={handleSend}
            className="px-6 py-2.5 bg-green-600 text-white rounded-full font-semibold text-sm flex items-center disabled:bg-green-300 disabled:cursor-not-allowed"
            disabled={isSending || selectedCustomers.length === 0}
          >
            {isSending && <Spinner className="w-4 h-4 mr-2" />}
            {isSending
              ? (campaignId ? t('selectCustomer.saving') : t('selectCustomer.sending'))
              : (campaignId ? t('selectCustomer.saveChanges') : t('selectCustomer.sendCampaign'))
            }
          </button>
        </div>
      </div>

      {campaignData && (
        <CampaignPreviewOverlay
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          campaign={campaignData}
          selectedProducts={selectedProducts}
        />
      )}
    </div>
  );
};

export default SelectCustomer;