import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Filter, Calendar, Download } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InventoryTransactionService, TransactionWithDetails } from '../../../lib/services/inventoryTransactions';
import { format, subDays } from 'date-fns';
import { useBusiness } from '../../../lib/context/BusinessContext';

export default function TransactionHistory() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { itemId } = useParams();
  const { activeBusiness } = useBusiness();
  const [searchQuery, setSearchQuery] = useState('');
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange] = useState<{ startDate: Date; endDate: Date }>({
    startDate: subDays(new Date(), 30),
    endDate: new Date(),
  });
  const [selectedTransactionType, setSelectedTransactionType] = useState<string | null>(null);
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    const fetchTransactions = async () => {
      if (!activeBusiness) return;
      try {
        setLoading(true);
        setError(null);
        const { data, count } = await InventoryTransactionService.getTransactions(activeBusiness.id, {
          itemId:          itemId,
          transactionType: selectedTransactionType || undefined,
          startDate:       dateRange.startDate,
          endDate:         dateRange.endDate,
        });
        setTransactions(data);
        setTotalItems(count);
      } catch (err) {
        console.error('Error fetching transactions:', err);
        setError(t('transactionHistory.errors.loadFailed'));
      } finally {
        setLoading(false);
      }
    };
    fetchTransactions();
  }, [itemId, dateRange, selectedTransactionType, activeBusiness, t]);

  // transaction_type is the correct field (e.g. 'purchase' | 'sale' | 'adjustment' | 'waste' | 'transfer')
  const getSourceTypeLabel = (transactionType: string) => {
    return t(`transactionHistory.sourceTypes.${transactionType.toLowerCase()}`);
  };

  const getSourceTypeColor = (transactionType: string) => {
    switch (transactionType) {
      case 'purchase':    return 'bg-green-100 text-green-800';
      case 'waste':       return 'bg-red-100 text-red-800';
      case 'adjustment':  return 'bg-blue-100 text-blue-800';
      case 'transfer':    return 'bg-purple-100 text-purple-800';
      case 'sale':        return 'bg-orange-100 text-orange-800';
      default:            return 'bg-gray-100 text-gray-800';
    }
  };

  const handleExportCSV = () => {
    const headers = [
      t('transactionHistory.csvHeaders.date'),
      t('transactionHistory.csvHeaders.item'),
      t('transactionHistory.csvHeaders.quantityChange'),
      t('transactionHistory.csvHeaders.sourceType'),
      t('transactionHistory.csvHeaders.notes'),
      t('transactionHistory.csvHeaders.createdBy'),
    ];
    const rows = transactions.map(tx => [
      new Date(tx.created_at).toLocaleString(),
      tx.inventory_item?.name || t('transactionHistory.unknownItem'),
      tx.quantity,
      getSourceTypeLabel(tx.transaction_type),
      tx.notes || '',
      tx.team_member?.name || '',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `inventory-transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredTransactions = transactions.filter(tx => {
    if (!searchQuery) return true;
    const itemName   = tx.inventory_item?.name || '';
    const notes      = tx.notes || '';
    const txType     = getSourceTypeLabel(tx.transaction_type);
    return (
      itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notes.toLowerCase().includes(searchQuery.toLowerCase()) ||
      txType.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  if (loading && transactions.length === 0) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
            {itemId ? t('transactionHistory.itemTitle') : t('transactionHistory.title')}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => {/* Open date picker */}}>
            <Calendar className="w-6 h-6 text-[#111827]" />
          </button>
          <button onClick={handleExportCSV}>
            <Download className="w-6 h-6 text-[#111827]" />
          </button>
        </div>
      </header>

      <div className="p-4">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder={t('transactionHistory.searchPlaceholder')}
            className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <button className="absolute right-4 top-1/2 transform -translate-y-1/2">
            <Filter className="w-5 h-5 text-[#3B403C]" />
          </button>
        </div>

        {/* Filter chips — now keyed on transaction_type values */}
        <div className="flex gap-2 overflow-x-auto pb-4 -mx-4 px-4 mb-6">
          {[
            { value: null,        label: t('transactionHistory.filters.allTypes') },
            { value: 'purchase',  label: t('transactionHistory.filters.deliveries') },
            { value: 'waste',     label: t('transactionHistory.filters.waste') },
            { value: 'adjustment',label: t('transactionHistory.filters.stockCounts') },
            { value: 'transfer',  label: t('transactionHistory.filters.externalSync') },
          ].map(f => (
            <button
              key={f.value ?? 'all'}
              onClick={() => setSelectedTransactionType(f.value)}
              className={`px-4 py-2 rounded-full whitespace-nowrap ${
                selectedTransactionType === f.value
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-[#F6F7F6] text-[#111827]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="bg-[#F6F7F6] p-4 rounded-lg mb-6">
          <div className="flex justify-between items-center">
            <span className="text-[14px] leading-[17.5px] text-[#6B7280]">{t('transactionHistory.dateRange')}</span>
            <span className="text-[14px] leading-[17.5px] font-medium text-[#111827]">
              {format(dateRange.startDate, 'MMM d, yyyy')} - {format(dateRange.endDate, 'MMM d, yyyy')}
            </span>
          </div>
        </div>

        {error ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 mb-4">{error}</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-4">{t('transactionHistory.noTransactions')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredTransactions.map(transaction => (
              <div key={transaction.id} className="bg-white rounded-lg border border-[#E5E7EB] p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[17px] leading-5 font-medium text-[#111827]">
                        {transaction.inventory_item?.name || t('transactionHistory.unknownItem')}
                      </h3>
                      <span className={`px-2 py-1 rounded-full text-xs ${getSourceTypeColor(transaction.transaction_type)}`}>
                        {getSourceTypeLabel(transaction.transaction_type)}
                      </span>
                    </div>
                    <p className="text-[14px] leading-5 text-[#6B7280] mt-1">
                      {transaction.notes || `${t('transactionHistory.transactionId')}: ${transaction.id.substring(0, 8)}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[17px] leading-5 font-medium ${
                      transaction.quantity >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {transaction.quantity >= 0 ? '+' : ''}{transaction.quantity} {transaction.inventory_item?.unit || t('transactionHistory.units')}
                    </p>
                    <p className="text-[12px] leading-4 text-[#6B7280] mt-1">
                      {format(new Date(transaction.created_at), 'MMM d, yyyy h:mm a')}
                    </p>
                  </div>
                </div>
                {transaction.team_member?.name && (
                  <p className="text-[12px] leading-4 text-[#6B7280] mt-2">
                    {t('transactionHistory.recordedBy', { name: transaction.team_member.name })}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {transactions.length < totalItems && (
          <div className="mt-6 text-center">
            <button
              onClick={() => {/* Load more */}}
              className="px-4 py-2 bg-[#F6F7F6] text-[#111827] rounded-lg hover:bg-[#EBEDEC] transition-colors"
            >
              {t('transactionHistory.loadMore')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
