import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Plus, Filter, Loader2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import { Supplier } from '../../../lib/services/suppliers';
import { supabase } from '../../../lib/supabase';
import { SUPPLIER_CATEGORIES } from '../../../lib/utils/constants';
import SupplierCard from '../../../components/suppliers/SupplierCard';

interface CategorySuppliersProps {
  embedded?: boolean;
  embeddedCategoryId?: string;
  onNavigate?: (path: string) => void;
}

export default function CategorySuppliers({ embedded = false, embeddedCategoryId, onNavigate }: CategorySuppliersProps = {}) {
  const { t } = useTranslation();
  const routerNavigate = useNavigate();
  const params = useParams<{ categoryId: string }>();

  const categoryId = embeddedCategoryId ?? params.categoryId;
  const navigate   = onNavigate ?? routerNavigate;

  const [searchQuery, setSearchQuery] = useState('');
  const [suppliers,   setSuppliers]   = useState<Supplier[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);

  const category     = SUPPLIER_CATEGORIES.find(cat => cat.id === categoryId);
  const categoryName = category ? t(category.nameKey) : t('categorySuppliers.defaultCategory');

  useEffect(() => {
    const fetchSuppliersForCategory = async () => {
      if (!categoryId) {
        setLoading(false);
        setError(t('categorySuppliers.error.invalidCategory'));
        return;
      }
      setLoading(true);
      try {
        const { data: supplierData, error: supplierError } = await supabase
          .from('suppliers').select('*').eq('is_internal', true).ilike('category', `%${categoryId}%`);
        if (supplierError) throw supplierError;
        setSuppliers(supplierData || []);
      } catch (err: any) {
        console.error('Error fetching suppliers for category:', err.message);
        setError(t('categorySuppliers.error.loadFailed', { category: categoryName }));
      } finally {
        setLoading(false);
      }
    };
    fetchSuppliersForCategory();
  }, [categoryId, categoryName, t]);

  const filteredSuppliers = suppliers.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className={embedded ? '' : 'min-h-screen bg-white pb-20'}>

      {!embedded && (
        <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-gray-200">
          <button onClick={() => navigate(-1 as any)} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-xl font-semibold text-[#111827]">{categoryName}</h1>
        </header>
      )}

      {embedded && (
        <div className="px-4 pt-4 pb-2">
          <h2 className="text-[16px] font-semibold text-[#111827]">{categoryName}</h2>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center h-[calc(100vh-150px)]">
          <Loader2 className="w-8 h-8 animate-spin text-green-500" />
        </div>
      ) : error ? (
        <div className="text-center py-20 px-4">
          <p className="text-red-500">{error}</p>
        </div>
      ) : suppliers.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 pt-16">
          <img src="https://illustrations.popsy.co/white/magnifying-glass.svg" alt={t('categorySuppliers.empty.imgAlt')} className="w-64 h-64 mb-8" />
          <h2 className="text-2xl font-medium text-center text-[#111827] mb-4">{t('categorySuppliers.empty.title')}</h2>
          <p className="text-base text-center text-[#6B7280] mb-32">{t('categorySuppliers.empty.description')}</p>
        </div>
      ) : (
        <div className="p-4">
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
            <input type="text"
              placeholder={t('categorySuppliers.search.placeholder', { category: categoryName })}
              className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500"
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            <button className="absolute right-4 top-1/2 -translate-y-1/2">
              <Filter className="w-5 h-5 text-[#3B403C]" />
            </button>
          </div>

          {filteredSuppliers.length === 0 && searchQuery ? (
            <div className="text-center py-20 px-4">
              <p className="text-gray-500">
                {t('categorySuppliers.search.noResults', { query: searchQuery, category: categoryName })}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredSuppliers.map(supplier => (
                <SupplierCard key={supplier.id} supplier={supplier} navigate={navigate} />
              ))}
            </div>
          )}
        </div>
      )}

      {!embedded && (
        <button onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
          className="fixed right-4 bottom-24 w-14 h-14 bg-green-600 rounded-full flex items-center justify-center shadow-lg z-10">
          <Plus className="w-6 h-6 text-white" />
        </button>
      )}

      {!embedded && <BottomNavigation unreceivedOrders={4} unreadMessages={2} />}
    </div>
  );
}