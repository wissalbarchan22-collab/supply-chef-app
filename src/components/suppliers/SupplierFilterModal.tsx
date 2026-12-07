import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFilters: (filters: FilterState) => void;
}

interface FilterState {
  category: string;
  city: string;
  distance: number;
  supplierType: 'all' | 'platform' | 'internal';
  cutoffTime: string;
  rating: number;
  availableNow: boolean;
}

export default function SupplierFilterModal({ isOpen, onClose, onApplyFilters }: FilterModalProps) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<FilterState>({
    category: 'all',
    city: '',
    distance: 50,
    supplierType: 'all',
    cutoffTime: '',
    rating: 0,
    availableNow: false
  });

  const cities = [
    'Nashville', 
    'Memphis', 
    'Knoxville', 
    'Chattanooga', 
    'Clarksville'
  ].map(city => t(`cities.${city.toLowerCase()}`));

  const categories = [
    'all',
    'seafood',
    'bakeryAndPastry',
    'freshProduce',
    'meatAndPoultry',
    'dairyAndEggs',
    'cerealsAndPasta',
    'beverages',
    'frozenFoods',
    'basicProducts',
    'snacksAndAppetizers',
    'stationery'
  ].map(category => t(`supplierCategories.${category}`));

  const handleApplyFilters = () => {
    onApplyFilters(filters);
    onClose();
  };

  const handleClearFilters = () => {
    setFilters({
      category: 'all',
      city: '',
      distance: 50,
      supplierType: 'all',
      cutoffTime: '',
      rating: 0,
      availableNow: false
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      <div className="sticky top-0 bg-white p-4 border-b border-gray-200">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={onClose}>
            <ArrowLeft className="w-6 h-6 text-[#111827]" />
          </button>
          <h1 className="text-[28px] leading-[36px] font-medium text-[#111827]">{t('supplierFilterModal.title')}</h1>
        </div>
      </div>

      <div className="p-4 pb-32 space-y-8">
        {/* Category */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.category.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <button
                key={category}
                className={`px-4 py-2 rounded-full ${
                  filters.category === category
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#F3F4F6] text-[#111827]'
                }`}
                onClick={() => setFilters(prev => ({ ...prev, category }))}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* City */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.city.title')}</h2>
          <select
            value={filters.city}
            onChange={(e) => setFilters(prev => ({ ...prev, city: e.target.value }))}
            className="w-full p-4 rounded-xl bg-[#F3F4F6] appearance-none"
          >
            <option value="">{t('supplierFilterModal.city.all')}</option>
            {cities.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </div>

        {/* Distance */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.distance.title')}</h2>
          <input
            type="range"
            min="0"
            max="100"
            value={filters.distance}
            onChange={(e) => setFilters(prev => ({ ...prev, distance: Number(e.target.value) }))}
            className="w-full"
          />
          <div className="text-right">{t('supplierFilterModal.distance.value', { distance: filters.distance })}</div>
        </div>

        {/* Supplier Type */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.supplierType.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {['all', 'platform', 'internal'].map((type) => (
              <button
                key={type}
                className={`px-4 py-2 rounded-full ${
                  filters.supplierType === type
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#F3F4F6] text-[#111827]'
                }`}
                onClick={() => setFilters(prev => ({ ...prev, supplierType: type as FilterState['supplierType'] }))}
              >
                {t(`supplierFilterModal.supplierType.${type}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Cutoff Time */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.cutoffTime')}</h2>
          <input
            type="time"
            value={filters.cutoffTime}
            onChange={(e) => setFilters(prev => ({ ...prev, cutoffTime: e.target.value }))}
            className="w-full p-4 rounded-xl bg-[#F3F4F6]"
          />
        </div>

        {/* Rating */}
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.rating.title')}</h2>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => setFilters(prev => ({ ...prev, rating: star }))}
              >
                <svg className={`w-8 h-8 ${filters.rating >= star ? 'text-yellow-400' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.448a1 1 0 00-.364 1.118l1.286 3.957c.3.921-.755 1.688-1.54 1.118l-3.368-2.448a1 1 0 00-1.175 0l-3.368 2.448c-.784.57-1.838-.197-1.54-1.118l1.286-3.957a1 1 0 00-.364-1.118L2.064 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69L9.049 2.927z" />
                </svg>
              </button>
            ))}
          </div>
        </div>

        {/* Available Now */}
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('supplierFilterModal.availableNow')}</h2>
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              checked={filters.availableNow}
              onChange={() => setFilters(prev => ({ ...prev, availableNow: !prev.availableNow }))}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
          </label>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB] flex gap-4">
        <button
          onClick={handleClearFilters}
          className="flex-1 py-4 rounded-xl font-medium text-[#111827]"
        >
          {t('supplierFilterModal.clearAll')}
        </button>
        <button
          onClick={handleApplyFilters}
          className="flex-1 py-4 rounded-xl bg-[#22C55E] text-white font-medium"
        >
          {t('supplierFilterModal.applyFilter')}
        </button>
      </div>
    </div>
  );
}
