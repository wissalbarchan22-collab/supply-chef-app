import { useState, useEffect } from 'react';
import { ArrowLeft, PlusCircle, Trash2, Edit } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { tvaCategoriesService } from '../../../lib/services/tvaCategories';
import { TvaCategory } from '../../../types/Tva';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import { useBusiness } from '../../../lib/context/BusinessContext';

export default function TvaCategoriesPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness, loading: businessLoading, error: businessError } = useBusiness();

  const [tvaCategories, setTvaCategories] = useState<TvaCategory[]>([]);
  const [loadingTvaData, setLoadingTvaData] = useState(true); // Internal loading for TVA operations
  const [errorTvaData, setErrorTvaData] = useState<string | null>(null); // Internal error for TVA operations
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingTva, setEditingTva] = useState<TvaCategory | null>(null);
  const [tvaName, setTvaName] = useState('');
  const [tvaRate, setTvaRate] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Combine loading states: if business context is loading, the page is also loading
  const overallLoading = businessLoading || loadingTvaData;

  console.log("TvaCategoriesPage rendered. Overall Loading:", overallLoading, "Business Loading:", businessLoading, "TVA Data Loading:", loadingTvaData, "Current Business ID:", activeBusiness?.id);

  useEffect(() => {
    console.log("TvaCategoriesPage useEffect triggered. Business ID in useEffect:", activeBusiness?.id, "Business Loading:", businessLoading);

    // Only fetch TVA categories if business ID is available and business context is not loading
    if (activeBusiness?.id && !businessLoading) {
      fetchTvaCategories(activeBusiness.id);
    } else if (!activeBusiness?.id && !businessLoading) {
      // If business ID is not available after business context has finished loading,
      // it means there's no active business or an issue with business selection.
      setLoadingTvaData(false); // Ensure internal loading is false
      setErrorTvaData(t('tvaCategories.noBusinessError')); 
      console.error("No active business ID found in context after business loading.");
    }
  }, [activeBusiness?.id, businessLoading]);

  const fetchTvaCategories = async (businessId: string) => {
    setLoadingTvaData(true); // Use internal loading for this specific fetch operation
    setErrorTvaData(null);
    try {
      const data = await tvaCategoriesService.getTvaCategories(businessId);
      if (data) {
        setTvaCategories(data);
      } else {
        setErrorTvaData(t('general.errorFetchingData'));
      }
    } catch (err) {
      console.error("Error fetching TVA categories:", err);
      setErrorTvaData(t('general.errorFetchingData'));
    } finally {
      setLoadingTvaData(false);
    }
  };

  const handleAddTva = () => {
    setEditingTva(null);
    setTvaName('');
    setTvaRate('');
    setFormError(null);
    setShowAddEditModal(true);
  };

  const handleEditTva = (tva: TvaCategory) => {
    setEditingTva(tva);
    setTvaName(tva.name);
    setTvaRate(tva.rate.toString());
    setFormError(null);
    setShowAddEditModal(true);
  };

  const handleDeleteTva = async (id: string) => {
    if (window.confirm(t('tvaCategories.confirmDelete')) && activeBusiness?.id) {
      setLoadingTvaData(true);
      try {
        console.log(`Attempting to delete TVA category with ID: ${id}`);
        const success = await tvaCategoriesService.deleteTvaCategory(id);
        console.log(`Deletion attempt for ID ${id} successful: ${success}`);
        if (success) {
          fetchTvaCategories(activeBusiness.id);
        } else {
          setErrorTvaData(t('tvaCategories.deleteErrorGeneric'));
          console.error(`TVA category deletion failed for ID ${id}. Service returned false.`);
        }
      } catch (err) {
        console.error("Error deleting TVA category:", err);
        setErrorTvaData(t('tvaCategories.deleteError') + ": " + (err as Error).message);
      } finally {
        setLoadingTvaData(false);
      }
    }
  };

  const handleSubmitAddEdit = async () => {
    console.log("Attempting to submit form...");
    console.log("Business ID:", activeBusiness?.id);
    console.log("TVA Name:", tvaName);
    console.log("TVA Rate:", tvaRate);

    if (!activeBusiness?.id) {
      setFormError(t('tvaCategories.noBusinessError'));
      console.log("Form Error: No business ID");
      return;
    }
    if (!tvaName.trim() || !tvaRate.trim()) {
      setFormError(t('tvaCategories.emptyFieldsError'));
      console.log("Form Error: Empty fields");
      return;
    }
    const rate = parseFloat(tvaRate);
    if (isNaN(rate) || rate < 0) {
      setFormError(t('tvaCategories.invalidRateError'));
      console.log("Form Error: Invalid rate");
      return;
    }

    setFormError(null);
    setLoadingTvaData(true);
    let result: TvaCategory | null;

    try {
      if (editingTva) {
        console.log("Updating TVA category:", editingTva.id, { name: tvaName, rate });
        result = await tvaCategoriesService.updateTvaCategory(editingTva.id, { name: tvaName, rate });
      } else {
        console.log("Creating new TVA category:", { business_id: activeBusiness.id, name: tvaName, rate });
        result = await tvaCategoriesService.createTvaCategory({ business_id: activeBusiness.id, name: tvaName, rate });
      }

      if (result) {
        console.log("TVA operation successful:", result);
        setShowAddEditModal(false);
        fetchTvaCategories(activeBusiness.id);
      } else {
        setFormError(t('tvaCategories.saveError'));
        console.log("TVA operation failed: No result returned.");
      }
    } catch (err) {
      console.error("Error during TVA operation:", err);
      setFormError(t('tvaCategories.saveError') + ": " + (err as Error).message);
    } finally {
      setLoadingTvaData(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-switzer text-[28px] leading-9 font-medium text-[#181B18]">{t('tvaCategories.title')}</h1>
      </div>

      <div className="p-4">
        <Button 
          onClick={handleAddTva}
          className="w-full flex items-center justify-center gap-2 mb-4"
          disabled={overallLoading} // Disable if overall loading
        >
          <PlusCircle className="w-5 h-5" /> {t('tvaCategories.addCategory')}
        </Button>

        {overallLoading && <p>{t('general.loading')}</p>}
        {businessError && <p className="text-red-500">{businessError}</p>}
        {errorTvaData && <p className="text-red-500">{errorTvaData}</p>}

        {!overallLoading && tvaCategories.length === 0 && (!businessError && !errorTvaData) && (
          <div className="text-center text-gray-500 mt-8">
            {t('tvaCategories.noCategories')}
          </div>
        )}

        {!overallLoading && tvaCategories.length > 0 && (
          <div className="bg-white rounded-lg shadow">
            {tvaCategories.map((tva) => (
              <div key={tva.id} className="flex items-center justify-between p-4 border-b border-gray-200 last:border-b-0">
                <div>
                  <p className="font-semibold">{tva.name}</p>
                  <p className="text-gray-600">{tva.rate}%</p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleEditTva(tva)}
                    className="text-blue-600 hover:text-blue-800 p-2 rounded-full hover:bg-gray-100"
                    aria-label={t('tvaCategories.edit')}
                  >
                    <Edit className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => handleDeleteTva(tva.id)}
                    className="text-red-600 hover:text-red-800 p-2 rounded-full hover:bg-gray-100"
                    aria-label={t('tvaCategories.delete')}
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={showAddEditModal}
        onClose={() => setShowAddEditModal(false)}
        title={editingTva ? t('tvaCategories.editCategory') : t('tvaCategories.addCategory')}
      >
        <div className="p-4">
          {formError && <p className="text-red-500 mb-4">{formError}</p>}
          <Input
            label={t('tvaCategories.categoryName')}
            value={tvaName}
            onChange={(e) => setTvaName(e.target.value)}
            placeholder={t('tvaCategories.namePlaceholder')}
            className="mb-4"
          />
          <Input
            label={t('tvaCategories.rate')}
            value={tvaRate}
            onChange={(e) => setTvaRate(e.target.value)}
            placeholder={t('tvaCategories.ratePlaceholder')}
            type="number"
            step="0.01"
            className="mb-6"
          />
          <Button 
            onClick={handleSubmitAddEdit}
            className="w-full"
            disabled={overallLoading} // Disable submit button if overall loading
          >
            {overallLoading ? t('general.saving') : (editingTva ? t('general.saveChanges') : t('general.add'))}
          </Button>
        </div>
      </Modal>
    </div>
  );
}