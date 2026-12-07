
import { useState, useEffect } from 'react';
import { ArrowLeft, Search, ChevronDown, X, Calendar as CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import Calendar from '../Calendar';
import { useBusiness } from '../../lib/context/BusinessContext';
import { SupplierService, Supplier } from '../../lib/services/suppliers';

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFilters: (filters: FilterState) => void;
}

interface FilterState {
  sortBy: 'requested_delivery' | 'order_date';
  supplier: string;
  status: 'all' | 'confirmed' | 'pending' | 'canceled' | 'delivered';
  value: 'all' | 'lowest' | 'highest';
  date: string;
}

export default function FilterModal({ isOpen, onClose, onApplyFilters }: FilterModalProps) {
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const [filters, setFilters] = useState<FilterState>({
    sortBy: 'requested_delivery',
    supplier: '',
    status: 'all',
    value: 'all',
    date: format(new Date(), 'yyyy-MM-dd')
  });

  const [showSupplierSelect, setShowSupplierSelect] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  useEffect(() => {
    const fetchSuppliers = async () => {
      if (activeBusiness) {
        const fetchedSuppliers = await SupplierService.getSuppliersForBusiness(activeBusiness.id);
        setSuppliers(fetchedSuppliers as any);
      }
    };
    fetchSuppliers();
  }, [activeBusiness]);

  const handleApplyFilters = () => {
    onApplyFilters(filters);
    onClose();
  };

  const handleClearFilters = () => {
    setFilters({
      sortBy: 'requested_delivery',
      supplier: '',
      status: 'all',
      value: 'all',
      date: format(new Date(), 'yyyy-MM-dd')
    });
  };

  const handleDateSelect = (slot: { date: string, time: string }) => {
    setFilters(prev => ({ ...prev, date: format(new Date(slot.date), 'yyyy-MM-dd') }));
    setShowCalendar(false);
  };

  if (!isOpen) return null;

  if (showSupplierSelect) {
    return (
      <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
        <div className="sticky top-0 bg-white p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('filterModal.selectSupplier')}</h2>
            <button onClick={() => setShowSupplierSelect(false)}>
              <X className="w-6 h-6 text-[#111827]" />
            </button>
          </div>

          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder={t('filterModal.search')}
              value={supplierSearch}
              onChange={(e) => setSupplierSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-[#F3F4F6] rounded-lg text-[#111827]"
            />
          </div>
        </div>

        <div className="p-4 space-y-4">
          {suppliers
            .filter(s => s.name.toLowerCase().includes(supplierSearch.toLowerCase()))
            .map(supplier => (
              <button
                key={supplier.id}
                className="flex items-center gap-3 w-full p-2 hover:bg-gray-50"
                onClick={() => {
                  setFilters(prev => ({ ...prev, supplier: supplier.name }));
                  setShowSupplierSelect(false);
                }}
              >
                <img src={supplier.logo} alt={supplier.name} className="w-8 h-8 rounded-full" />
                <span className="text-[#111827]">{supplier.name}</span>
              </button>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      <div className="sticky top-0 bg-white p-4 border-b border-gray-200">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={onClose}>
            <ArrowLeft className="w-6 h-6 text-[#111827]" />
          </button>
          <h1 className="text-[28px] leading-[36px] font-medium text-[#111827]">{t('filterModal.title')}</h1>
        </div>
      </div>

      <div className="p-4 pb-32 space-y-8">
        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('filterModal.sortBy.title')}</h2>
          <div className="space-y-2">
            <button
              className={`w-full p-4 rounded-xl border ${
                filters.sortBy === 'requested_delivery' 
                  ? 'border-[#22C55E] bg-[#F0FDF4]' 
                  : 'border-[#E5E7EB] bg-[#F3F4F6]'
              } flex items-center justify-between`}
              onClick={() => setFilters(prev => ({ ...prev, sortBy: 'requested_delivery' }))}
            >
              <span className="text-[#111827]">{t('filterModal.sortBy.requestedDelivery')}</span>
              <div className={`w-6 h-6 rounded-full border-2 ${
                filters.sortBy === 'requested_delivery'
                  ? 'border-[#22C55E] bg-[#22C55E]'
                  : 'border-[#D1D5DB]'
              }`} />
            </button>

            <div className="space-y-2">
              <button
                className={`w-full p-4 rounded-xl border ${
                  filters.sortBy === 'order_date' 
                    ? 'border-[#22C55E] bg-[#F0FDF4]' 
                    : 'border-[#E5E7EB] bg-[#F3F4F6]'
                } flex items-center justify-between`}
                onClick={() => setFilters(prev => ({ ...prev, sortBy: 'order_date' }))}
              >
                <span className="text-[#111827]">{t('filterModal.sortBy.orderDate')}</span>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  filters.sortBy === 'order_date'
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`} />
              </button>

              {filters.sortBy === 'order_date' && (
                <button
                  className="w-full p-4 rounded-xl border border-[#22C55E] flex items-center gap-3"
                  onClick={() => setShowCalendar(true)}
                >
                  <CalendarIcon className="w-6 h-6 text-[#111827]" />
                  <span className="text-[#111827]">
                    {format(new Date(filters.date), 'EEEE, dd MMMM yyyy')}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('filterModal.suppliers')}</h2>
          <button
            className="w-full p-4 rounded-xl bg-[#F3F4F6] flex items-center justify-between"
            onClick={() => setShowSupplierSelect(true)}
          >
            <span className="text-[#111827]">{filters.supplier || t('filterModal.allSuppliers')}</span>
            <ChevronDown className="w-5 h-5 text-[#111827]" />
          </button>
        </div>

        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('filterModal.orderStatus.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {['all', 'confirmed', 'pending', 'canceled', 'delivered'].map((status) => (
              <button
                key={status}
                className={`px-4 py-2 rounded-full ${
                  filters.status === status
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#F3F4F6] text-[#111827]'
                }`}
                onClick={() => setFilters(prev => ({ ...prev, status: status as FilterState['status'] }))}
              >
                {t(`filterModal.orderStatus.${status}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('filterModal.orderValue.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: t('filterModal.orderValue.all') },
              { id: 'lowest', label: t('filterModal.orderValue.lowest') },
              { id: 'highest', label: t('filterModal.orderValue.highest') }
            ].map((option) => (
              <button
                key={option.id}
                className={`px-4 py-2 rounded-full ${
                  filters.value === option.id
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#F3F4F6] text-[#111827]'
                }`}
                onClick={() => setFilters(prev => ({ ...prev, value: option.id as FilterState['value'] }))}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB] flex gap-4">
        <button
          onClick={handleClearFilters}
          className="flex-1 py-4 rounded-xl font-medium text-[#111827]"
        >
          {t('filterModal.clearAll')}
        </button>
        <button
          onClick={handleApplyFilters}
          className="flex-1 py-4 rounded-xl bg-[#22C55E] text-white font-medium"
        >
          {t('filterModal.applyFilter')}
        </button>
      </div>

      <Calendar
        isOpen={showCalendar}
        onClose={() => setShowCalendar(false)}
        onSelect={handleDateSelect}
      />
    </div>
  );
}
