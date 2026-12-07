import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, Search } from 'lucide-react';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { PRODUCT_CATEGORIES_T, getCategoryEmoji } from '../../../lib/utils/constants';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { useToast } from '../../../lib/hooks/useToast';

interface AddNewCategoryProps {
  isEmbedded?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function AddNewCategory({
  isEmbedded = false,
  onSuccess,
  onCancel,
}: AddNewCategoryProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const toast = useToast();

  const [searchQuery, setSearchQuery]               = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [existingCategoryIds, setExistingCategoryIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting]             = useState(false);
  const [isLoading, setIsLoading]                   = useState(true);

  useEffect(() => {
    const fetchExistingCategories = async () => {
      if (!activeBusiness) return;
      try {
        const { data: supplier, error } = await supabase
          .from('suppliers')
          .select('category')
          .eq('business_id', activeBusiness.id)
          .eq('is_internal', true)
          .single();

        if (error) throw error;
        if (supplier && supplier.category) {
          let current: string[] = [];
          if (typeof supplier.category === 'string') {
            try { current = JSON.parse(supplier.category); } catch {}
          } else if (Array.isArray(supplier.category)) {
            current = supplier.category;
          }
          setExistingCategoryIds(current);
          setSelectedCategoryIds(current);
        }
      } catch (err) {
        console.error('Error fetching existing categories:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchExistingCategories();
  }, [activeBusiness]);

  const filteredCategories = PRODUCT_CATEGORIES_T.filter((cat) =>
    t(cat.tKey).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((catId) => catId !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (selectedCategoryIds.length === 0) {
      toast.error(t('addNewCategory.error.selectAtLeastOne'));
      return;
    }
    if (!activeBusiness) {
      toast.error(t('addNewCategory.error.businessSessionNotFound'));
      return;
    }

    setIsSubmitting(true);

    try {
      const { data: supplier, error: supplierError } = await supabase
        .from('suppliers')
        .select('id')
        .eq('business_id', activeBusiness.id)
        .eq('is_internal', true)
        .single();

      if (supplierError || !supplier)
        throw new Error('Internal supplier record not found for your business.');

      const categoryJsonString = JSON.stringify(selectedCategoryIds);

      const { error: updateError } = await supabase
        .from('suppliers')
        .update({ category: categoryJsonString })
        .eq('id', supplier.id);

      if (updateError) throw updateError;

      toast.success(t('addNewCategory.success.updated'));

      if (isEmbedded) {
        onSuccess?.();
      } else {
        navigate('/supplier/my-catalog');
      }
    } catch (err) {
      console.error('Error updating categories:', err);
      toast.error(err instanceof Error ? err.message : t('error.unexpected'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (businessLoading || isLoading) {
    return (
      <div className="flex justify-center items-center py-16">
        <Loader2 className="w-7 h-7 animate-spin text-green-600" />
      </div>
    );
  }

  const mainContent = (
    <div className="px-4 pt-4 pb-24 max-w-2xl mx-auto">
      {/* Search */}
      <div className="relative mb-5">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
        <input
          type="text"
          placeholder={t('addNewCategory.searchPlaceholder')}
          className="w-full pl-11 pr-4 py-3 bg-gray-100 border-0 rounded-2xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400 transition-all"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category grid */}
      <div className="space-y-2.5">
        {filteredCategories.map((cat) => {
          const isSelected  = selectedCategoryIds.includes(cat.id);
          const wasExisting = existingCategoryIds.includes(cat.id);
          return (
            <div
              key={cat.id}
              onClick={() => handleToggleCategory(cat.id)}
              className={`p-3.5 rounded-2xl flex justify-between items-center cursor-pointer transition-all border ${
                isSelected
                  ? 'bg-blue-50 border-blue-200 shadow-sm'
                  : 'bg-gray-50 border-transparent hover:bg-white hover:border-gray-200 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">{getCategoryEmoji(cat.id)}</span>
                <div>
                  <span className="text-sm font-semibold text-gray-900">{t(cat.tKey)}</span>
                  {wasExisting && isSelected && (
                    <span className="ml-2 text-xs text-blue-500 font-medium">
                      ({t('addNewCategory.active')})
                    </span>
                  )}
                </div>
              </div>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all ${
                isSelected ? 'bg-blue-500 border-blue-500 shadow-sm' : 'border-gray-300'
              }`}>
                {isSelected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selection summary */}
      {selectedCategoryIds.length > 0 && (
        <div className="mt-5 p-3.5 bg-blue-50 border border-blue-100 rounded-2xl">
          <p className="text-xs text-blue-600 font-semibold text-center">
            {t('addNewCategory.categoriesSelected', { count: selectedCategoryIds.length })}
          </p>
        </div>
      )}
    </div>
  );

  const saveButton = (
    <button
      onClick={handleSubmit}
      disabled={isSubmitting || selectedCategoryIds.length === 0}
      className="w-full bg-blue-500 text-white py-3.5 rounded-2xl text-sm font-bold hover:bg-blue-600 transition-all disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
    >
      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
      {isSubmitting ? t('addNewCategory.saving') : t('addNewCategory.saveCategories')}
    </button>
  );

  if (isEmbedded) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto">{mainContent}</div>
        <div className="sticky bottom-0 px-4 pb-4 pt-2 bg-white border-t border-gray-100">
          {saveButton}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
            <ArrowLeft className="w-6 h-6 text-gray-900" />
          </button>
          <h1 className="text-xl font-semibold text-gray-900">{t('addNewCategory.title')}</h1>
        </div>
      </header>

      <main className="relative">
        {mainContent}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-100">
          <div className="max-w-2xl mx-auto">{saveButton}</div>
        </div>
      </main>
    </div>
  );
}