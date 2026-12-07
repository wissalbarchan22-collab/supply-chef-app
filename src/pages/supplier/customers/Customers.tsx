import { useState, useRef, useEffect } from 'react';
import {
  Search, Plus, Filter, MapPin, MoreVertical, X, ArrowLeft,
  MessageCircle, ClipboardList, BarChart2, BookOpen, User, Mail,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CustomerCardMenuOverlay from '../../../components/customers/CustomerCardMenuOverlay';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';

import CustomerProfile      from './CustomerProfile';
import CustomerOrderHistory from '../chat/CustomerOrderHistory';
import ChatScreen           from '../chat/ChatScreen';
import CustomerOrders       from './CustomerOrders';
import OrderGuide           from '../OrderGuide';
import InvitedCustomers     from './InvitedCustomers';

interface Business {
  id:            string;
  name:          string;
  address:       string | null;
  logo_url:      string | null;
  type:          string;
  user_id:       string;
  created_at:    string;
  stock_location: string | null;
  supplier_type:  string | null;
  [key: string]: unknown;
}

interface Customer extends Business {
  ordersPlaced:   number;
  totalRevenue:   number;
  lastOrdered:    string;
  isNewCustomer:  boolean;
  conversationId: string | null;
}

type RightPanel = 'profile' | 'order-guide' | 'order-history' | 'chat' | 'order-analytics' | null;
type ActiveTab  = 'Customers' | 'Invitations' | 'Chat';

const formatLastOrdered = (dateString: string | null): string => {
  if (!dateString) return 'N/A';
  const d = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

const formatRevenue = (value: number, currencyId: string): string => {
  const symbol = CURRENCY_SYMBOLS[currencyId] ?? currencyId;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const SkeletonCard = () => (
  <div className="bg-white rounded-2xl p-4 mb-3 border border-gray-100 animate-pulse shadow-sm">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-12 h-12 rounded-full bg-gray-200 flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-gray-200 rounded w-32" />
        <div className="h-3 bg-gray-100 rounded w-20" />
      </div>
    </div>
    <div className="grid grid-cols-3 gap-2 mb-3">
      {[1, 2, 3].map(i => <div key={i} className="h-10 bg-gray-100 rounded-xl" />)}
    </div>
    <div className="grid grid-cols-4 gap-0 border-t border-gray-100 pt-2">
      {[1, 2, 3, 4].map(i => <div key={i} className="h-8 bg-gray-100 mx-1 rounded-lg" />)}
    </div>
  </div>
);

interface CardProps {
  customer:      Customer;
  isSelected:    boolean;
  activePanel:   RightPanel;
  onActionClick: (customer: Customer, panel: RightPanel) => void;
}

const CustomerCard: React.FC<CardProps> = ({ customer, isSelected, activePanel, onActionClick }) => {
  const { t } = useTranslation();
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const navigate = useNavigate();
  const selectedCurrencyId = useSelector((s: RootState) => s.currency.selectedCurrency);
  const isMobile = () => window.innerWidth < 768;

  const logo =
    (customer.logo_url as string) ||
    'https://static.vecteezy.com/system/resources/previews/005/337/799/original/icon-image-not-found-free-vector.jpg';

  const actionButtons: {
    panel: NonNullable<RightPanel>;
    icon: React.ElementType;
    labelKey: string;
    mobilePath: string;
    activeColor: string;
    inactiveColor: string;
  }[] = [
    {
      panel: 'order-history', icon: ClipboardList,
      labelKey: 'customers.card.orders',
      mobilePath: customer.conversationId
        ? `/supplier/chat/${customer.conversationId}/order-history`
        : `/supplier/customers/${customer.id}/order-history`,
      activeColor: 'bg-blue-600 text-white', inactiveColor: 'text-blue-600 hover:bg-blue-50',
    },
    {
      panel: 'order-analytics', icon: BarChart2,
      labelKey: 'customers.card.analytics',
      mobilePath: `/supplier/customers/${customer.id}/orders`,
      activeColor: 'bg-purple-600 text-white', inactiveColor: 'text-purple-600 hover:bg-purple-50',
    },
    {
      panel: 'chat', icon: MessageCircle,
      labelKey: 'customers.card.chat',
      mobilePath: customer.conversationId
        ? `/supplier/chat/${customer.conversationId}`
        : '/supplier/customers/chat',
      activeColor: 'bg-green-600 text-white', inactiveColor: 'text-green-600 hover:bg-green-50',
    },
    {
      panel: 'order-guide', icon: BookOpen,
      labelKey: 'customers.card.orderGuide',
      mobilePath: `/supplier/customers/${customer.id}/order-guide`,
      activeColor: 'bg-orange-500 text-white', inactiveColor: 'text-orange-500 hover:bg-orange-50',
    },
  ];

  return (
    <div className={`bg-white rounded-2xl mb-3 border transition-all duration-200 shadow-sm overflow-hidden
      ${isSelected ? 'border-green-400 ring-2 ring-green-100 shadow-md' : 'border-gray-100 hover:border-gray-200 hover:shadow-md'}`}
    >
      <div
        className="flex items-center gap-3 px-4 pt-4 pb-3 cursor-pointer active:bg-gray-50 transition-colors"
        onClick={() => {
          if (isMobile()) navigate(`/supplier/customers/${customer.id}/profile`);
          else onActionClick(customer, 'profile');
        }}
      >
        <div className="relative flex-shrink-0">
          <img src={logo} alt={customer.name} className="w-12 h-12 rounded-full object-cover ring-2 ring-gray-100" />
          {customer.isNewCustomer && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-blue-500 rounded-full border-2 border-white" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-gray-900 truncate leading-tight">{customer.name}</h3>
          {customer.isNewCustomer ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-600 mt-0.5">
              {t('customers.card.newCustomer')}
            </span>
          ) : customer.address ? (
            <div className="flex items-center gap-1 text-gray-400 text-xs mt-0.5">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{customer.address}</span>
            </div>
          ) : null}
        </div>

        <div className="relative flex-shrink-0">
          <button
            onClick={e => { e.stopPropagation(); setShowMoreMenu(v => !v); }}
            className="p-1.5 rounded-full hover:bg-gray-100"
          >
            <MoreVertical className="w-4 h-4 text-gray-400" />
          </button>
          {showMoreMenu && (
            <CustomerCardMenuOverlay
              customerId={customer.id}
              onClose={() => setShowMoreMenu(false)}
              onChat={(customerId) => { navigate(`/supplier/customers/${customerId}/chat`); setShowMoreMenu(false); }}
              onDelete={() => { console.log('Delete', customer.name); setShowMoreMenu(false); }}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 text-center mx-4 mb-3 border border-gray-100 rounded-xl overflow-hidden">
        <div className="py-2 px-2 border-r border-gray-100">
          <p className="text-gray-400 text-[10px] font-medium mb-0.5">{t('customers.card.ordersLabel')}</p>
          <p className="font-bold text-gray-900 text-sm">{customer.ordersPlaced}</p>
        </div>
        <div className="py-2 px-2 border-r border-gray-100">
          <p className="text-gray-400 text-[10px] font-medium mb-0.5">{t('customers.card.revenueLabel')}</p>
          <p className="font-bold text-gray-900 text-xs leading-tight">
            {formatRevenue(customer.totalRevenue, selectedCurrencyId)}
          </p>
        </div>
        <div className="py-2 px-2">
          <p className="text-gray-400 text-[10px] font-medium mb-0.5">{t('customers.card.lastOrderLabel')}</p>
          <p className="font-bold text-gray-900 text-xs leading-tight">{customer.lastOrdered}</p>
        </div>
      </div>

      <div className="grid grid-cols-4 border-t border-gray-100">
        {actionButtons.map(btn => {
          const Icon     = btn.icon;
          const isActive = isSelected && activePanel === btn.panel;
          return (
            <button
              key={btn.panel}
              title={t(btn.labelKey)}
              onClick={e => {
                e.stopPropagation();
                if (isMobile()) navigate(btn.mobilePath);
                else onActionClick(customer, btn.panel);
              }}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium
                border-r last:border-r-0 border-gray-100 transition-all duration-150
                ${isActive ? btn.activeColor : btn.inactiveColor}`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px]">{t(btn.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default function Customers() {
  const { t }           = useTranslation();
  const navigate        = useNavigate();
  const { activeBusiness } = useBusiness();

  const [customers,        setCustomers]        = useState<Customer[]>([]);
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState<string | null>(null);
  const [searchQuery,      setSearchQuery]      = useState('');
  const [activeTab,        setActiveTab]        = useState<ActiveTab>('Customers');
  const [isSearching,      setIsSearching]      = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [activePanel,      setActivePanel]      = useState<RightPanel>(null);
  // badge count for pending invitations
  const [pendingCount,     setPendingCount]     = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeBusiness) {
      fetchCustomers();
      fetchPendingCount();
    }
  }, [activeBusiness]);

  // Fetch just the count for the badge on the Invitations tab
  const fetchPendingCount = async () => {
    if (!activeBusiness) return;
    const { count } = await supabase
      .from('business_invitations')
      .select('id', { count: 'exact', head: true })
      .eq('inviter_business_id', activeBusiness.id)
      .eq('direction', 'supplier_invites_restaurant')
      .eq('status', 'pending');
    setPendingCount(count ?? 0);
  };

  const fetchCustomers = async () => {
    setLoading(true); setError(null);
    try {
      const { data: supplierRow, error: supplierError } = await supabase
        .from('suppliers').select('id').eq('business_id', activeBusiness!.id).single();
      if (supplierError || !supplierRow) throw new Error('Could not resolve supplier.');
      const supplierId = supplierRow.id;

      const { data: relationships, error: relError } = await supabase
        .from('supplier_customer_relationships')
        .select('customer_business_id, relationship_origin')
        .eq('supplier_business_id', activeBusiness!.id);
      if (relError) throw relError;
      if (!relationships || relationships.length === 0) { setCustomers([]); setLoading(false); return; }

      const customerIds = relationships.map(r => r.customer_business_id);

      const [bizRes, ordersRes, convsRes] = await Promise.all([
        supabase.from('businesses').select('*').in('id', customerIds),
        supabase.from('orders')
          .select('id, business_id, total, created_at, status')
          .eq('supplier_id', supplierId).in('business_id', customerIds)
          .in('status', ['delivered', 'invoiced', 'paid']),
        supabase.from('conversations').select('id, business_id').in('business_id', customerIds),
      ]);
      if (bizRes.error)    throw bizRes.error;
      if (ordersRes.error) throw ordersRes.error;

      const ordersByCustomer: Record<string, typeof ordersRes.data> = {};
      (ordersRes.data ?? []).forEach(o => {
        if (!ordersByCustomer[o.business_id]) ordersByCustomer[o.business_id] = [];
        ordersByCustomer[o.business_id]!.push(o);
      });

      const convByCustomer: Record<string, string> = {};
      (convsRes.data ?? []).forEach(c => { convByCustomer[c.business_id] = c.id; });

      const result: Customer[] = (bizRes.data ?? []).map(business => {
        const orders       = ordersByCustomer[business.id] ?? [];
        const ordersPlaced = orders.length;
        const totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
        let lastOrdered = 'N/A';
        if (orders.length > 0) {
          const latest = orders.reduce((a, b) => new Date(a.created_at) > new Date(b.created_at) ? a : b);
          lastOrdered = formatLastOrdered(latest.created_at);
        }
        const rel = relationships.find(r => r.customer_business_id === business.id);
        return {
          ...business, ordersPlaced, totalRevenue, lastOrdered,
          isNewCustomer: rel?.relationship_origin === 'supplier_invited',
          conversationId: convByCustomer[business.id] ?? null,
        };
      });

      result.sort((a, b) => b.ordersPlaced - a.ordersPlaced);
      setCustomers(result);
    } catch (err: unknown) {
      console.error(err);
      setError(t('customers.error.loadFailed'));
    } finally { setLoading(false); }
  };

  const handleActionClick = (customer: Customer, panel: RightPanel) => {
    if (selectedCustomer?.id === customer.id && activePanel === panel) {
      setActivePanel(null); setSelectedCustomer(null);
    } else {
      setSelectedCustomer(customer); setActivePanel(panel);
    }
  };

  const handlePanelClose = () => { setActivePanel(null); setSelectedCustomer(null); };

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderRightPanel = () => {
    if (!selectedCustomer || !activePanel) return null;
    switch (activePanel) {
      case 'profile':
        return <CustomerProfile embedded customerId={selectedCustomer.id} onClose={handlePanelClose} />;
      case 'order-guide':
        return (
          <OrderGuide
            embedded
            onClose={handlePanelClose}
            supplierBusinessId={activeBusiness!.id}
            customerBusinessId={selectedCustomer.id}
            isSupplierView={true}
          />
        );
      case 'order-history':
        return <CustomerOrderHistory embedded customerId={selectedCustomer.id} onClose={handlePanelClose} />;
      case 'chat':
        return <ChatScreen embedded customerId={selectedCustomer.id} conversationId={selectedCustomer.conversationId ?? undefined} onClose={handlePanelClose} />;
      case 'order-analytics':
        return <CustomerOrders embedded customerId={selectedCustomer.id} onClose={handlePanelClose} />;
    }
  };

  const renderList = () => {
    if (loading) return <div>{[1,2,3].map(i => <SkeletonCard key={i} />)}</div>;

    if (error) return (
      <div className="text-center py-20">
        <p className="text-red-500 mb-3">{error}</p>
        <button onClick={fetchCustomers} className="px-4 py-2 bg-green-600 text-white rounded-full text-sm font-medium">
          {t('customers.retry')}
        </button>
      </div>
    );

    if (customers.length === 0) return (
      <div className="flex flex-col items-center justify-center text-center mt-10 px-4">
        <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <Plus className="w-8 h-8 text-gray-300" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-gray-900">{t('customers.empty.title')}</h2>
        <p className="text-gray-500 text-sm max-w-xs">{t('customers.empty.description')}</p>
      </div>
    );

    if (searchQuery && filteredCustomers.length === 0) return (
      <div className="text-center py-16">
        <p className="text-gray-400 text-sm">{t('customers.empty.noResults', { query: searchQuery })}</p>
      </div>
    );

    return (
      <div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { labelKey: 'customers.stats.customers',   value: customers.length },
            { labelKey: 'customers.stats.totalOrders', value: customers.reduce((s, c) => s + c.ordersPlaced, 0) },
            { labelKey: 'customers.stats.new',         value: customers.filter(c => c.isNewCustomer).length },
          ].map(stat => (
            <div key={stat.labelKey} className="bg-gray-50 rounded-xl p-3 text-center border border-gray-100">
              <p className="text-[10px] text-gray-400 mb-0.5 font-medium">{t(stat.labelKey)}</p>
              <p className="text-lg font-bold text-gray-900">{stat.value}</p>
            </div>
          ))}
        </div>

        {filteredCustomers.map(c => (
          <CustomerCard key={c.id} customer={c} isSelected={selectedCustomer?.id === c.id} activePanel={activePanel} onActionClick={handleActionClick} />
        ))}
      </div>
    );
  };

  const panelLabels: Record<NonNullable<RightPanel>, string> = {
    'profile':         t('customers.panel.profile'),
    'order-guide':     t('customers.panel.orderGuide'),
    'order-history':   t('customers.panel.orderHistory'),
    'chat':            t('customers.panel.chat'),
    'order-analytics': t('customers.panel.orderAnalytics'),
  };

  // ── Tab definitions (3 tabs now) ─────────────────────────────────
  const tabs: { key: ActiveTab; label: string; badge?: number }[] = [
    { key: 'Customers',   label: t('customers.tabs.customers') },
    { key: 'Invitations', label: 'Invitations', badge: pendingCount > 0 ? pendingCount : undefined },
    { key: 'Chat',        label: t('customers.tabs.chat') },
  ];

  const renderTabs = (bg: string, active: string, inactive: string) => (
    <div className={`flex gap-1 p-1 ${bg} rounded-xl`}>
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => {
            if (tab.key === 'Chat') navigate('/supplier/customers/chat');
            else setActiveTab(tab.key);
          }}
          className={`flex-1 relative py-1.5 rounded-lg text-sm font-semibold transition-colors
            ${activeTab === tab.key ? active : inactive}`}
        >
          {tab.label}
          {tab.badge != null && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes slideInRight { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: translateX(0); } }
        .panel-slide-in { animation: slideInRight 0.22s cubic-bezier(0.4,0,0.2,1); }
      `}</style>

      {/* ── MOBILE ─────────────────────────────────────────────────── */}
      <div className="md:hidden min-h-screen bg-[#F8F9F8] pb-24">
        {isSearching ? (
          <div className="fixed inset-0 bg-white z-50 p-4">
            <div className="flex items-center gap-2 mb-6">
              <button onClick={() => { setIsSearching(false); setSearchQuery(''); }}>
                <ArrowLeft className="w-6 h-6 text-gray-500" />
              </button>
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  ref={inputRef} type="text" autoFocus
                  placeholder={t('customers.searchMobilePlaceholder')}
                  className="w-full pl-10 pr-10 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-gray-400 focus:outline-none text-sm"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                )}
              </div>
            </div>
            {filteredCustomers.length > 0
              ? <div>{filteredCustomers.map(c => <CustomerCard key={c.id} customer={c} isSelected={false} activePanel={null} onActionClick={() => {}} />)}</div>
              : <div className="text-center py-10 text-gray-400 text-sm">
                  {searchQuery ? t('customers.empty.noResults', { query: searchQuery }) : t('customers.searchPrompt')}
                </div>
            }
          </div>
        ) : (
          <div className="p-4">
            <div className="flex justify-between items-center mb-5">
              <h1 className="text-2xl font-bold text-[#111827]">{t('customers.title')}</h1>
              <button onClick={() => navigate('/supplier/customers/add')} className="text-[#22C55E] flex items-center text-base font-semibold">
                <Plus className="mr-1 h-4 w-4" /> {t('customers.newCustomer')}
              </button>
            </div>

            {/* Search bar — only show on Customers tab */}
            {activeTab === 'Customers' && (
              <div className="relative mb-5">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input type="text" placeholder={t('customers.searchPlaceholder')} readOnly
                  className="w-full pl-14 pr-14 py-2 bg-[#F0F2F1] rounded-full text-[#111827] placeholder-gray-400 focus:outline-none text-base"
                  value={searchQuery} onFocus={() => setIsSearching(true)}
                />
                <button onMouseDown={e => { e.preventDefault(); navigate('/supplier/customers/filter'); }} className="absolute right-5 top-1/2 -translate-y-1/2">
                  <Filter className="w-5 h-5 text-gray-500" />
                </button>
              </div>
            )}

            {/* 3 tabs */}
            <div className="mb-5">
              {renderTabs('bg-[#EBEDEC] p-1.5 rounded-2xl', 'bg-white text-[#111827] shadow-sm', 'text-gray-500')}
            </div>

            {/* Tab content */}
            {activeTab === 'Customers'   && renderList()}
            {activeTab === 'Invitations' && <InvitedCustomers embedded />}
          </div>
        )}

        <button onClick={() => navigate('/supplier/customers/add')}
          className="fixed right-4 bottom-24 w-14 h-14 bg-green-600 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-transform z-40">
          <Plus className="w-6 h-6 text-white" />
        </button>
      </div>

      {/* ── DESKTOP ────────────────────────────────────────────────── */}
      <div className="hidden md:flex h-screen overflow-hidden bg-[#F4F5F4]">
        <div className={`flex flex-col h-full bg-white border-r border-gray-200 transition-all duration-300 flex-shrink-0 ${activePanel ? 'w-1/2' : 'w-full'}`}>
          <div className="px-6 py-5 border-b border-gray-100 flex-shrink-0 bg-white">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{t('customers.title')}</h1>
                <p className="text-sm text-gray-400 mt-0.5">{customers.length} {t('customers.totalLabel')}</p>
              </div>
              <button onClick={() => navigate('/supplier/customers/add')}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-full text-sm font-semibold hover:bg-green-700 transition-colors shadow-sm">
                <Plus className="w-4 h-4" /> {t('customers.newCustomer')}
              </button>
            </div>

            {/* Search — only on Customers tab */}
            {activeTab === 'Customers' && (
              <div className="relative mb-4">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input type="text" placeholder={t('customers.searchPlaceholder')}
                  className="w-full pl-11 pr-11 py-2.5 bg-gray-100 rounded-full text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-200 text-sm"
                  value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                />
                {searchQuery ? (
                  <button onClick={() => setSearchQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2">
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                ) : (
                  <button onClick={() => navigate('/supplier/customers/filter')} className="absolute right-4 top-1/2 -translate-y-1/2">
                    <Filter className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            )}

            {/* 3 tabs */}
            {renderTabs('bg-gray-100', 'bg-white text-gray-900 shadow-sm', 'text-gray-500 hover:text-gray-700')}
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {activeTab === 'Customers'   && renderList()}
            {activeTab === 'Invitations' && <InvitedCustomers embedded />}
          </div>
        </div>

        {/* Right panel — only visible on Customers tab */}
        {activePanel && selectedCustomer && activeTab === 'Customers' && (
          <div className="w-1/2 h-full flex flex-col bg-white border-l border-gray-200 overflow-hidden panel-slide-in flex-shrink-0">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gray-50 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={selectedCustomer.logo_url || 'https://static.vecteezy.com/system/resources/previews/005/337/799/original/icon-image-not-found-free-vector.jpg'}
                  alt={selectedCustomer.name}
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-gray-200 flex-shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{selectedCustomer.name}</p>
                  <p className="text-xs text-green-600 font-medium">{panelLabels[activePanel]}</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {([
                  { panel: 'profile'         as RightPanel, icon: User,          titleKey: 'customers.panel.profile' },
                  { panel: 'order-history'   as RightPanel, icon: ClipboardList, titleKey: 'customers.panel.orderHistory' },
                  { panel: 'order-analytics' as RightPanel, icon: BarChart2,     titleKey: 'customers.panel.orderAnalytics' },
                  { panel: 'chat'            as RightPanel, icon: MessageCircle, titleKey: 'customers.panel.chat' },
                  { panel: 'order-guide'     as RightPanel, icon: BookOpen,      titleKey: 'customers.panel.orderGuide' },
                ]).map(({ panel, icon: Icon, titleKey }) => (
                  <button key={panel} title={t(titleKey)} onClick={() => setActivePanel(panel)}
                    className={`p-2 rounded-lg transition-colors ${activePanel === panel ? 'bg-green-100 text-green-700' : 'text-gray-400 hover:bg-gray-100'}`}>
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
                <button onClick={handlePanelClose} title={t('general.cancel')}
                  className="ml-1 p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden">
              {renderRightPanel()}
            </div>
          </div>
        )}
      </div>
    </>
  );
}