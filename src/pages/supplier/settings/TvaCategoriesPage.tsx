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
  const [loadingTvaData, setLoadingTvaData] = useState(true);
  const [errorTvaData, setErrorTvaData] = useState<string | null>(null);
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingTva, setEditingTva] = useState<TvaCategory | null>(null);
  const [tvaName, setTvaName] = useState('');
  const [tvaRate, setTvaRate] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const overallLoading = businessLoading || loadingTvaData;

  useEffect(() => {
    if (activeBusiness?.id && !businessLoading) {
      fetchTvaCategories(activeBusiness.id);
    } else if (!activeBusiness?.id && !businessLoading) {
      setLoadingTvaData(false);
      setErrorTvaData(t('tvaCategories.noBusinessError'));
    }
  }, [activeBusiness?.id, businessLoading]);

  const fetchTvaCategories = async (businessId: string) => {
    setLoadingTvaData(true);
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
        const success = await tvaCategoriesService.deleteTvaCategory(id);
        if (success) {
          fetchTvaCategories(activeBusiness.id);
        } else {
          setErrorTvaData(t('tvaCategories.deleteErrorGeneric'));
        }
      } catch (err) {
        console.error("Error deleting TVA category:", err);
        setErrorTvaData(t('tvaCategories.deleteError'));
      } finally {
        setLoadingTvaData(false);
      }
    }
  };

  const handleSubmitAddEdit = async () => {
    if (!activeBusiness?.id) {
      setFormError(t('tvaCategories.noBusinessError'));
      return;
    }
    if (!tvaName.trim() || !tvaRate.trim()) {
      setFormError(t('tvaCategories.emptyFieldsError'));
      return;
    }
    const rate = parseFloat(tvaRate);
    if (isNaN(rate) || rate < 0) {
      setFormError(t('tvaCategories.invalidRateError'));
      return;
    }

    setFormError(null);
    setLoadingTvaData(true);
    let result: TvaCategory | null;

    try {
      if (editingTva) {
        result = await tvaCategoriesService.updateTvaCategory(editingTva.id, { name: tvaName, rate });
      } else {
        result = await tvaCategoriesService.createTvaCategory({ business_id: activeBusiness.id, name: tvaName, rate });
      }

      if (result) {
        setShowAddEditModal(false);
        fetchTvaCategories(activeBusiness.id);
      } else {
        setFormError(t('tvaCategories.saveError'));
      }
    } catch (err) {
      console.error("Error during TVA operation:", err);
      setFormError(t('tvaCategories.saveError'));
    } finally {
      setLoadingTvaData(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center gap-3 shadow-[0px_-1px_12px_0px_#63686326]">
        <button onClick={() => navigate(-1)} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-switzer text-[20px] leading-[28px] font-medium text-[#181B18]">TVA Categories</h1>
      </div>

      <div className="p-4">
        <button 
          onClick={handleAddTva}
          className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium flex items-center justify-center gap-2 mb-6"
          disabled={overallLoading}
        >
          <PlusCircle className="w-5 h-5" /> {t('tvaCategories.addCategory')}
        </button>

        {overallLoading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#22C55E]"></div>
          </div>
        )}
        
        {businessError && <p className="text-red-500 text-center">{businessError}</p>}
        {errorTvaData && <p className="text-red-500 text-center">{errorTvaData}</p>}

        {!overallLoading && tvaCategories.length === 0 && (!businessError && !errorTvaData) && (
          <div className="text-center text-gray-500 mt-12 bg-white p-8 rounded-xl">
            <Receipt className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p>{t('tvaCategories.noCategories')}</p>
          </div>
        )}

        {!overallLoading && tvaCategories.length > 0 && (
          <div className="bg-white rounded-xl overflow-hidden shadow-sm">
            {tvaCategories.map((tva, index) => (
              <div key={tva.id} className={`flex items-center justify-between p-4 ${index !== tvaCategories.length - 1 ? 'border-b border-gray-100' : ''}`}>
                <div>
                  <p className="font-switzer font-semibold text-[#181B18]">{tva.name}</p>
                  <p className="font-switzer text-[14px] text-[#586159]">{tva.rate}%</p>
                </div>
                <div className="flex gap-1">
                  <button 
                    onClick={() => handleEditTva(tva)}
                    className="p-2 text-[#3B403C] hover:bg-gray-100 rounded-full transition-colors"
                  >
                    <Edit className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => handleDeleteTva(tva.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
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
        <div className="p-4 space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
              {formError}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('tvaCategories.categoryName')}
            </label>
            <input
              type="text"
              value={tvaName}
              onChange={(e) => setTvaName(e.target.value)}
              placeholder={t('tvaCategories.namePlaceholder')}
              className="w-full h-12 px-4 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#22C55E] focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('tvaCategories.rate')} (%)
            </label>
            <input
              type="number"
              step="0.01"
              value={tvaRate}
              onChange={(e) => setTvaRate(e.target.value)}
              placeholder={t('tvaCategories.ratePlaceholder')}
              className="w-full h-12 px-4 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#22C55E] focus:border-transparent outline-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowAddEditModal(false)}
              className="flex-1 h-12 border border-gray-200 rounded-xl font-medium text-gray-600"
            >
              {t('general.cancel')}
            </button>
            <button 
              onClick={handleSubmitAddEdit}
              className="flex-1 h-12 bg-[#22C55E] text-white rounded-xl font-medium disabled:opacity-50"
              disabled={overallLoading}
            >
              {overallLoading ? t('general.saving') : (editingTva ? t('general.saveChanges') : t('general.add'))}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// Missing import Receipt for the empty state
import { Receipt } from 'lucide-react';
