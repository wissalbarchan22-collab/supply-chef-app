import { useState, useEffect } from 'react';
import { Search, Plus, Check, MessageSquare, Loader2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import { supabase } from '../../../lib/supabase';
import WhatsAppStatusBadge from '../../../components/chat/WhatsAppStatusBadge';
import { useBusiness } from '../../../lib/context/BusinessContext';
import SupplierChat from './SupplierChat';

// ─── Types ────────────────────────────────────────────────────────────────────

interface SupplierConvo {
  id: string;
  name: string;
  logo: string;
  lastMessage: string;
  timestamp: string;
  unreadCount?: number;
  status?: 'sent' | 'delivered' | 'read';
  isWhatsAppEnabled?: boolean;
  hasInteractiveButtons?: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getAvatarBg(name: string) {
  const colors = ['#166534', '#1E40AF', '#9A3412', '#065F46', '#3730A3', '#854D0E', '#6B21A8'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

// ─── SupplierAvatar ───────────────────────────────────────────────────────────

function SupplierAvatar({ supplier, size = 12 }: { supplier: SupplierConvo; size?: number }) {
  const s = `w-${size} h-${size}`;
  if (supplier.logo && !supplier.logo.includes('unsplash')) {
    return <img src={supplier.logo} alt={supplier.name} className={`${s} rounded-full object-cover flex-shrink-0`} />;
  }
  return (
    <div
      className={`${s} rounded-full flex-shrink-0 flex items-center justify-center text-white font-bold text-xs`}
      style={{ background: getAvatarBg(supplier.name) }}
    >
      {getInitials(supplier.name)}
    </div>
  );
}

// ─── MessageStatus ────────────────────────────────────────────────────────────

function MessageStatus({ status }: { status?: 'sent' | 'delivered' | 'read' }) {
  if (!status) return null;
  const color = status === 'read' ? 'text-blue-500' : 'text-gray-400';
  return (
    <div className="flex items-center flex-shrink-0">
      <Check className={`w-3.5 h-3.5 ${color}`} />
      {status !== 'sent' && <Check className={`w-3.5 h-3.5 ${color} -ml-2`} />}
    </div>
  );
}

// ─── Empty State (right panel when nothing selected) ─────────────────────────

function EmptyConversation() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-[#F9FAFB] text-center p-8">
      <div className="w-20 h-20 rounded-full bg-[#F0FDF4] border-2 border-[#DCFCE7] flex items-center justify-center mb-5">
        <MessageSquare className="w-9 h-9 text-[#22C55E]" />
      </div>
      <h3 className="text-[18px] font-semibold text-[#111827] mb-2">
        Sélectionnez une conversation
      </h3>
      <p className="text-[14px] text-[#9CA3AF] max-w-xs">
        Choisissez un fournisseur dans la liste pour afficher la conversation
      </p>
    </div>
  );
}

// ─── LEFT PANEL: Conversation List ───────────────────────────────────────────

function ChatListPanel({
  suppliers,
  loading,
  searchQuery,
  setSearchQuery,
  selectedId,
  onSelect,
  onAddSupplier,
}: {
  suppliers: SupplierConvo[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedId: string | null;
  onSelect: (s: SupplierConvo) => void;
  onAddSupplier: () => void;
}) {
  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-green-500" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="w-14 h-14 bg-[#F3F4F6] rounded-full flex items-center justify-center mb-3">
              <MessageSquare className="w-6 h-6 text-[#D1D5DB]" />
            </div>
            <p className="text-[#374151] font-medium text-[15px]">Aucune conversation</p>
            <p className="text-[#9CA3AF] text-[13px] mt-1">Ajoutez un fournisseur pour commencer</p>
            <button
              onClick={onAddSupplier}
              className="mt-4 px-4 py-2 bg-green-600 text-white rounded-xl text-[13px] font-semibold hover:bg-green-700 transition-colors"
            >
              Ajouter un fournisseur
            </button>
          </div>
        ) : (
          <div>
            {filtered.map(supplier => {
              const isSelected = selectedId === supplier.id;
              return (
                <button
                  key={supplier.id}
                  onClick={() => onSelect(supplier)}
                  className={`w-full flex items-center gap-3 px-5 py-3.5 transition-all text-left relative
                    ${isSelected
                      ? 'bg-[#F0FDF4] border-r-2 border-[#16a34a]'
                      : 'hover:bg-[#F9FAFB] border-r-2 border-transparent'
                    }`}
                >
                  <div className="relative flex-shrink-0">
                    <SupplierAvatar supplier={supplier} size={11} />
                    {supplier.isWhatsAppEnabled && (
                      <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#25D366] rounded-full border-2 border-white" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className={`text-[14px] font-semibold truncate ${isSelected ? 'text-[#166534]' : 'text-[#111827]'}`}>
                        {supplier.name}
                      </span>
                      <span className="text-[11px] text-[#9CA3AF] flex-shrink-0">{supplier.timestamp}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {supplier.status && <MessageStatus status={supplier.status} />}
                      <p className="text-[12px] text-[#6B7280] truncate flex-1">{supplier.lastMessage}</p>
                      {supplier.unreadCount && (
                        <span className="w-5 h-5 rounded-full bg-[#16a34a] text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                          {supplier.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MAIN LAYOUT ──────────────────────────────────────────────────────────────

export default function SuppliersChatLayout() {
  const { t }              = useTranslation();
  const navigate           = useNavigate();
  const { supplierId: paramSupplierId } = useParams<{ supplierId?: string }>();
  const { activeBusiness } = useBusiness();

  const [suppliers,   setSuppliers]   = useState<SupplierConvo[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId,  setSelectedId]  = useState<string | null>(paramSupplierId || null);
  const [mobileView,  setMobileView]  = useState<'list' | 'chat'>(paramSupplierId ? 'chat' : 'list');

  // ── Fetch conversations list ──────────────────────────────────────────────
  useEffect(() => {
    if (!activeBusiness) return;
    const fetchSuppliers = async () => {
      try {
        const { data: conversations } = await supabase
          .from('conversations')
          .select('id, last_message, last_message_time, unread_count, suppliers(id, name, logo, preferred_contact)')
          .eq('business_id', activeBusiness.id)
          .order('last_message_time', { ascending: false });

        if (!conversations) return;

        const supplierIds = conversations.map((conv: any) => conv.suppliers.id);
        const { data: preferences } = await supabase
          .from('external_supplier_preferences')
          .select('supplier_id, use_interactive_buttons')
          .eq('business_id', activeBusiness.id)
          .in('supplier_id', supplierIds);

        const preferencesMap = new Map(preferences?.map((pref: any) => [pref.supplier_id, pref]));

        setSuppliers(conversations.map((conv: any) => ({
          id: conv.suppliers.id,
          name: conv.suppliers.name,
          logo: conv.suppliers.logo || '',
          lastMessage: conv.last_message || t('suppliersChat.noMessagesYet'),
          timestamp: new Date(conv.last_message_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unreadCount: conv.unread_count > 0 ? conv.unread_count : undefined,
          isWhatsAppEnabled: conv.suppliers.preferred_contact === 'whatsapp',
          hasInteractiveButtons: preferencesMap.get(conv.suppliers.id)?.use_interactive_buttons,
        })));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchSuppliers();
  }, [activeBusiness, t]);

  const handleSelectSupplier = (supplier: SupplierConvo) => {
    setSelectedId(supplier.id);
    setMobileView('chat');
  };

  const handleTabChange = (tab: 'Suppliers' | 'Chat') => {
    if (tab === 'Suppliers') navigate('/restaurant/chat_screens/suppliers-category');
  };

  // ── Shared icon button style ──────────────────────────────────────────────
  const iconBtnStyle: React.CSSProperties = {
    width:          '32px',
    height:         '32px',
    borderRadius:   '50%',
    border:         'none',
    cursor:         'pointer',
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    background:     '#F4F6F8',
    color:          '#555',
    flexShrink:     0,
  };

  return (
    <>
      {/* ══════════════════════════════════════════
          DESKTOP / TABLET: Split layout (md+)
          Left = supplier list | Right = SupplierChat embedded
      ══════════════════════════════════════════ */}
      <div className="hidden md:flex flex-col h-screen bg-white overflow-hidden">

        {/* Full-width header */}
        <div className="flex-shrink-0 bg-white px-8 pt-8 pb-5 border-b border-[#F3F4F6] shadow-sm">
          <h1 className="text-3xl font-bold text-[#111827] tracking-tight mb-5">
            {t('suppliersChat.title')}
          </h1>
          <div className="flex items-center gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
              <input
                type="text"
                placeholder={t('suppliersChat.searchPlaceholder')}
                className="w-full pl-12 pr-4 py-3 bg-[#EBEDEC] rounded-xl text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500 transition-all text-[15px] border border-[#E2E8F0]"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            {/* Tabs */}
            <div className="flex gap-2 flex-shrink-0">
              {(['Suppliers', 'Chat'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  className={`py-2.5 px-5 rounded-xl text-[13.5px] font-semibold transition-all flex-shrink-0 ${
                    tab === 'Chat'
                      ? 'bg-[#111827] text-white shadow-sm'
                      : 'bg-white text-[#6B7280] border border-[#E2E8F0]'
                  }`}
                >
                  {t(`suppliersChat.tabs.${tab.toLowerCase()}`)}
                </button>
              ))}
            </div>
            {/* Add button */}
            <button
              onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 rounded-xl text-[13.5px] font-semibold text-white shadow-sm hover:bg-green-700 transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" /> Ajouter
            </button>
          </div>
        </div>

        {/* Two-panel body */}
        <div className="flex flex-1 overflow-hidden">

          {/* Left — supplier list (fixed 420px) */}
          <div className="flex-shrink-0 border-r border-[#F0F0F0] overflow-y-auto" style={{ width: 420 }}>
            <ChatListPanel
              suppliers={suppliers}
              loading={loading}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              selectedId={selectedId}
              onSelect={handleSelectSupplier}
              onAddSupplier={() => navigate('/restaurant/chat_screens/add-external-supplier')}
            />
          </div>

          {/* Right — SupplierChat embedded or empty state */}
          <div className="flex-1 overflow-hidden">
            {selectedId ? (
              <SupplierChat
                key={selectedId}
                embedded={true}
                supplierIdProp={selectedId}
                onBack={() => setSelectedId(null)}
              />
            ) : (
              <EmptyConversation />
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════
          MOBILE: full-page list matching app design pattern
      ══════════════════════════════════════════ */}
      <div
        className="md:hidden"
        style={{
          minHeight:     '100vh',
          background:    '#fff',
          display:       'flex',
          flexDirection: 'column',
          width:         '100%',
          maxWidth:      '390px',
          margin:        '0 auto',
          boxSizing:     'border-box',
          paddingBottom: '80px',
        }}
      >
        {/* Nav */}
        <nav style={{
          position:       'sticky',
          top:            0,
          zIndex:         10,
          background:     '#fff',
          boxShadow:      '0 1px 4px rgba(0,0,0,0.07)',
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          padding:        '0 16px',
          height:         '52px',
          flexShrink:     0,
          width:          '100%',
          boxSizing:      'border-box',
        }}>
          <h1 style={{ fontSize: '15px', fontWeight: 700, color: '#1a1a2e', margin: 0 }}>
            {t('suppliersChat.title')}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
              style={{
                ...iconBtnStyle,
                background: '#22C55E',
                color:      '#fff',
              }}
            >
              <Plus style={{ width: 16, height: 16 }} />
            </button>
          </div>
        </nav>

        {/* Content */}
        <div style={{ padding: '14px 16px', boxSizing: 'border-box', width: '100%' }}>

          {/* Search */}
          <div style={{ position: 'relative', marginBottom: '12px' }}>
            <Search style={{
              position:  'absolute',
              left:      '12px',
              top:       '50%',
              transform: 'translateY(-50%)',
              width:     14,
              height:    14,
              color:     '#9CA3AF',
              flexShrink: 0,
            }} />
            <input
              type="text"
              placeholder={t('suppliersChat.searchPlaceholder')}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width:        '100%',
                paddingLeft:  '34px',
                paddingRight: '12px',
                height:       '38px',
                borderRadius: '10px',
                border:       '1.5px solid #e5e7eb',
                fontSize:     '13px',
                color:        '#1a1a2e',
                background:   '#F9FAFB',
                outline:      'none',
                boxSizing:    'border-box',
              }}
            />
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            {(['Suppliers', 'Chat'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => handleTabChange(tab)}
                style={{
                  flex:         1,
                  padding:      '8px 0',
                  borderRadius: '10px',
                  border:       tab === 'Chat' ? '1.5px solid #22C55E' : '1.5px solid #e5e7eb',
                  fontSize:     '13px',
                  fontWeight:   600,
                  background:   tab === 'Chat' ? '#22C55E' : '#fff',
                  color:        tab === 'Chat' ? '#fff' : '#6B7280',
                  cursor:       'pointer',
                }}
              >
                {t(`suppliersChat.tabs.${tab.toLowerCase()}`)}
              </button>
            ))}
          </div>

          {/* List */}
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
              <Loader2 style={{ width: 24, height: 24, color: '#22C55E' }} className="animate-spin" />
            </div>
          ) : suppliers.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 0' }}>
              <div style={{
                width:          '56px',
                height:         '56px',
                borderRadius:   '50%',
                background:     '#F3F4F6',
                display:        'flex',
                alignItems:     'center',
                justifyContent: 'center',
                margin:         '0 auto 12px',
              }}>
                <MessageSquare style={{ width: 24, height: 24, color: '#D1D5DB' }} />
              </div>
              <p style={{ fontSize: '14px', fontWeight: 600, color: '#374151', margin: '0 0 4px' }}>
                {t('suppliersChat.noConversation')}
              </p>
              <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '0 0 16px' }}>
                {t('suppliersChat.addASupplier')}
              </p>
              <button
                onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
                style={{
                  padding:      '8px 20px',
                  background:   '#22C55E',
                  color:        '#fff',
                  border:       'none',
                  borderRadius: '10px',
                  fontSize:     '13px',
                  fontWeight:   600,
                  cursor:       'pointer',
                }}
              >
                {t('suppliersChat.addASupplier')}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {suppliers
                .filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .map((supplier, idx, arr) => (
                  <div
                    key={supplier.id}
                    onClick={() => navigate(`/restaurant/chat_screens/supplier/${supplier.id}`)}
                    style={{
                      display:      'flex',
                      alignItems:   'center',
                      gap:          '12px',
                      padding:      '12px 0',
                      cursor:       'pointer',
                      borderBottom: idx < arr.length - 1 ? '1px solid #F3F4F6' : 'none',
                    }}
                  >
                    {/* Avatar */}
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <SupplierAvatar supplier={supplier} size={12} />
                      {supplier.isWhatsAppEnabled && (
                        <div style={{
                          position:     'absolute',
                          bottom:       '-2px',
                          right:        '-2px',
                          width:        '14px',
                          height:       '14px',
                          background:   '#25D366',
                          borderRadius: '50%',
                          border:       '2px solid #fff',
                        }} />
                      )}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        display:        'flex',
                        alignItems:     'center',
                        justifyContent: 'space-between',
                        marginBottom:   '2px',
                      }}>
                        <span style={{
                          fontSize:     '14px',
                          fontWeight:   700,
                          color:        '#111827',
                          overflow:     'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace:   'nowrap',
                        }}>
                          {supplier.name}
                        </span>
                        <span style={{
                          fontSize:   '11px',
                          color:      '#9CA3AF',
                          flexShrink: 0,
                          marginLeft: '8px',
                        }}>
                          {supplier.timestamp}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {supplier.status && <MessageStatus status={supplier.status} />}
                        <p style={{
                          fontSize:     '12px',
                          color:        '#6B7280',
                          overflow:     'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace:   'nowrap',
                          flex:         1,
                          margin:       0,
                        }}>
                          {supplier.lastMessage}
                        </p>
                        {supplier.unreadCount && (
                          <span style={{
                            width:          '20px',
                            height:         '20px',
                            borderRadius:   '50%',
                            background:     '#22C55E',
                            color:          '#fff',
                            fontSize:       '10px',
                            fontWeight:     700,
                            display:        'flex',
                            alignItems:     'center',
                            justifyContent: 'center',
                            flexShrink:     0,
                          }}>
                            {supplier.unreadCount}
                          </span>
                        )}
                      </div>
                      {/* WhatsApp badge if needed */}
                      <WhatsAppStatusBadge
                        isWhatsAppEnabled={supplier.isWhatsAppEnabled || false}
                        hasInteractiveButtons={supplier.hasInteractiveButtons}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        <BottomNavigation unreceivedOrders={4} unreadMessages={2} />
      </div>
    </>
  );
}