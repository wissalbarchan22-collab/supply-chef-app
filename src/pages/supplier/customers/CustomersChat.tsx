import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, SlidersHorizontal, Check, CheckCheck,
  ArrowLeft, Phone, MoreVertical, ShoppingCart, ChevronRight,
  Camera, Settings, Package, BookOpen,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Spinner from '../../../components/ui/Spinner';
import OrderMessageCard from '../../../components/chat/OrderMessageCard';
import { useTranslation } from 'react-i18next';

import CustomerOrderHistory from '../chat/CustomerOrderHistory';
import ChatSettings         from '../chat/ChatSettings';
import OrderGuide           from '../OrderGuide';
import { Business }         from '../../../lib/services/businesses';
import { OrderWithDetails } from '../../../lib/services/orders';
import SupplierOrderDetailsOverlay from '../../../components/orders/SupplierOrderDetailsOverlay';

interface Customer { id: string; name: string; logo_url: string | null; }

interface Conversation {
  id: string; last_message: string | null; last_message_time: string;
  unread_count: number; customer: Customer;
}

interface OrderData {
  order_id: string; order_number: string; order_date: string;
  status: string; delivery_date: string; products_count: number;
  total: number; currency: string;
}

interface ChatMessage {
  id: string; content: string; sender_id: string;
  sender_type: 'supplier' | 'user' | 'team_member';
  sender_name?: string | null; sender_role?: string | null;
  status: 'sent' | 'delivered' | 'read';
  created_at: string;
  message_type?: 'text' | 'order_card';
  order_data?: OrderData;
}

type RightPanel = 'info' | 'order-history' | 'order-guide' | 'settings';

const avatar = (name: string, bg = 'E8F5E9', fg = '166534') =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=${fg}&size=96&bold=true`;

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

const fmtListTime = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso), now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart); yesterdayStart.setDate(todayStart.getDate() - 1);
  if (d >= todayStart) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  if (d >= yesterdayStart) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const fmtDateLabel = (iso: string) => {
  const d = new Date(iso), today = new Date(), yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
};

const groupByDate = (msgs: ChatMessage[]) => {
  const groups: { label: string; messages: ChatMessage[] }[] = [];
  let cur = '';
  msgs.forEach(m => {
    const d = new Date(m.created_at).toDateString();
    if (d !== cur) { cur = d; groups.push({ label: fmtDateLabel(m.created_at), messages: [m] }); }
    else groups[groups.length - 1].messages.push(m);
  });
  return groups;
};

const Tick = ({ status }: { status: string }) => {
  if (status === 'read')      return <CheckCheck className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />;
  if (status === 'delivered') return <CheckCheck className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />;
  return <Check className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />;
};

const DateSep = ({ label }: { label: string }) => (
  <div className="flex items-center gap-3 my-4 px-2 select-none">
    <div className="flex-1 h-px bg-gray-300/60" />
    <span className="text-xs text-gray-500 font-medium whitespace-nowrap">{label}</span>
    <div className="flex-1 h-px bg-gray-300/60" />
  </div>
);

const chatBg: React.CSSProperties = {
  backgroundColor: '#EEEEEE',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='92' viewBox='0 0 80 92'%3E%3Cg fill='none' stroke='%23BDBDBD' stroke-opacity='0.3' stroke-width='1'%3E%3Cpolygon points='40,6 70,22 70,54 40,70 10,54 10,22'/%3E%3Cline x1='10' y1='22' x2='70' y2='22'/%3E%3Cline x1='40' y1='6' x2='40' y2='70'/%3E%3C/g%3E%3C/svg%3E")`,
  backgroundSize: '80px 92px',
};

const RightPanelInfo = ({
  customer, msgCount, onNav,
}: { customer: Customer; msgCount: number; onNav: (p: RightPanel) => void }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="flex flex-col items-center px-5 py-8 border-b border-gray-100">
        <img src={customer.logo_url || avatar(customer.name)} alt={customer.name}
          className="w-20 h-20 rounded-full object-cover shadow-md mb-3" />
        <p className="font-bold text-gray-900 text-lg text-center">{customer.name}</p>
        <span className="mt-2 text-xs text-green-600 font-semibold bg-green-50 px-3 py-1 rounded-full">
          {t('customersChat.rightPanel.customerLabel')}
        </span>
      </div>
      <div className="px-5 py-5 border-b border-gray-100">
        <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest mb-3">
          {t('customersChat.rightPanel.quickActions')}
        </p>
        {([
          { labelKey: 'customersChat.rightPanel.viewOrders',   icon: Package,  panel: 'order-history' as RightPanel },
          { labelKey: 'customersChat.rightPanel.orderGuide',   icon: BookOpen, panel: 'order-guide'   as RightPanel },
          { labelKey: 'customersChat.rightPanel.chatSettings', icon: Settings, panel: 'settings'      as RightPanel },
        ]).map(({ labelKey, icon: Icon, panel }) => (
          <button key={panel} onClick={() => onNav(panel)}
            className="w-full text-left text-sm text-gray-700 hover:text-green-700 hover:bg-green-50 px-4 py-3 rounded-xl transition-colors font-medium flex items-center justify-between group">
            <div className="flex items-center gap-3">
              <Icon className="w-4 h-4 text-gray-400 group-hover:text-green-500 transition-colors" />
              {t(labelKey)}
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-green-400" />
          </button>
        ))}
      </div>
      <div className="px-5 py-5">
        <div className="bg-gray-50 rounded-2xl p-6 text-center">
          <p className="text-4xl font-bold text-gray-900">{msgCount}</p>
          <p className="text-xs text-gray-400 mt-1 font-medium">{t('customersChat.rightPanel.messages')}</p>
        </div>
      </div>
    </div>
  );
};

const ChatPane = ({
  conversation, supplierId, activeBusiness, onRightPanel, rightPanel,
}: {
  conversation: Conversation; supplierId: string | null; activeBusiness: any;
  onRightPanel: (p: RightPanel) => void; rightPanel: RightPanel;
}) => {
  const { t } = useTranslation();
  const [messages,   setMessages]   = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading,    setLoading]    = useState(true);
  const [sending,    setSending]    = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);
  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  useEffect(() => {
    if (!conversation.id) return;
    setLoading(true);
    supabase.from('messages').select('*')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setMessages(data ?? []);
        setLoading(false);
        if (conversation.unread_count > 0)
          supabase.from('conversations').update({ unread_count: 0 }).eq('id', conversation.id);
      });
  }, [conversation.id]);

  useEffect(() => {
    const ch = supabase.channel(`cc-msgs-${conversation.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `conversation_id=eq.${conversation.id}`,
      }, ({ new: n }) => {
        setMessages(prev => prev.find(m => m.id === n.id) ? prev : [...prev, n as ChatMessage]);
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [conversation.id]);

  useEffect(scrollToBottom, [messages]);

  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || !activeBusiness?.id) return;
    setSending(true); setNewMessage('');
    try {
      const { data: msg, error } = await supabase
        .from('messages')
        .insert({ conversation_id: conversation.id, sender_id: activeBusiness.id, sender_type: 'supplier', content: text, status: 'sent' })
        .select().single();
      if (error) throw error;
      setMessages(prev => [...prev, msg]);
      await supabase.from('conversations')
        .update({ last_message: text, last_message_time: new Date().toISOString() })
        .eq('id', conversation.id);
    } catch { setNewMessage(text); }
    finally { setSending(false); }
  };

  const handleConfirmOrder = useCallback(async (orderId: string) => {
    await supabase.from('orders').update({ status: 'confirmed' }).eq('id', orderId);
    setMessages(prev => prev.map(m =>
      m.order_data?.order_id === orderId
        ? { ...m, order_data: { ...m.order_data!, status: 'confirmed' } } : m
    ));
  }, []);

  const grouped = groupByDate(messages);
  const isMine  = (m: ChatMessage) => m.sender_type === 'supplier';
  const { customer } = conversation;

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-100 flex-shrink-0">
        <img src={customer.logo_url || avatar(customer.name)} alt={customer.name}
          className="w-9 h-9 rounded-full object-cover flex-shrink-0 ring-2 ring-gray-100" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-900 text-base leading-tight truncate">{customer.name}</p>
          <p className="text-xs text-green-600 font-medium">{t('customersChat.chat.online')}</p>
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <button className="p-2 rounded-full hover:bg-gray-100 transition-colors">
            <Phone className="w-5 h-5 text-gray-600" />
          </button>
          <button
            onClick={() => onRightPanel(rightPanel === 'order-history' ? 'info' : 'order-history')}
            className={`p-2 rounded-full transition-colors ${rightPanel === 'order-history' ? 'bg-green-50 text-green-600' : 'hover:bg-gray-100 text-gray-600'}`}
            title={t('customersChat.rightPanel.viewOrders')}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <circle cx="16.5" cy="17" r="3.5" fill="white" />
              <polyline points="16.5 15.5 16.5 17 17.5 18" />
            </svg>
          </button>
          <button
            onClick={() => onRightPanel(rightPanel === 'settings' ? 'info' : 'settings')}
            className={`p-2 rounded-full transition-colors ${rightPanel === 'settings' ? 'bg-green-50 text-green-600' : 'hover:bg-gray-100 text-gray-600'}`}
            title={t('customersChat.rightPanel.chatSettings')}>
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-3" style={chatBg}>
        {loading ? (
          <div className="flex items-center justify-center h-full"><Spinner /></div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="bg-white/80 rounded-2xl px-8 py-10 text-center shadow-sm">
              <p className="text-gray-500 font-semibold text-sm">{t('customersChat.chat.noMessages')}</p>
              <p className="text-gray-400 text-xs mt-1">{t('customersChat.chat.startChatting')}</p>
            </div>
          </div>
        ) : (
          <div>
            {grouped.map(group => (
              <div key={group.label}>
                <DateSep label={group.label} />
                <div className="space-y-3">
                  {group.messages.map(msg => {
                    const mine    = isMine(msg);
                    const isOrder = msg.message_type === 'order_card' && msg.order_data;
                    return (
                      <div key={msg.id}>
                        {isOrder ? (
                          <div className="flex flex-col items-center mx-auto w-full max-w-xs">
                            <OrderMessageCard
                              orderId={msg.order_data!.order_id}
                              orderNumber={msg.order_data!.order_number}
                              orderDate={msg.order_data!.order_date}
                              status={msg.order_data!.status}
                              deliveryDate={msg.order_data!.delivery_date}
                              productsCount={msg.order_data!.products_count}
                              total={msg.order_data!.total}
                              currency={msg.order_data!.currency ?? '$'}
                              onConfirm={handleConfirmOrder}
                            />
                            <div className="flex items-center justify-end gap-1 w-full mt-1 pr-0.5">
                              <span className="text-[11px] text-gray-400">{fmtTime(msg.created_at)}</span>
                              <Tick status={msg.status} />
                            </div>
                          </div>
                        ) : (
                          <div className={`flex items-end gap-2 ${mine ? 'justify-start' : 'justify-end'}`}>
                            {mine && (
                              <div className="flex flex-col items-center gap-0.5 flex-shrink-0 self-end">
                                <img src={avatar('Me')} alt="You" className="w-7 h-7 rounded-full object-cover" />
                                <span className="text-[9px] text-gray-400 font-bold uppercase">{t('customersChat.chat.me')}</span>
                              </div>
                            )}
                            <div className={`flex flex-col gap-0.5 ${mine ? 'items-start' : 'items-end'}`}
                              style={{ maxWidth: 'min(72%, 460px)' }}>
                              <div className={`px-4 py-2.5 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap break-words ${mine ? 'bg-green-500 text-white rounded-bl-none' : 'bg-white text-gray-900 rounded-br-none'}`}>
                                {msg.content}
                              </div>
                              <div className={`flex items-center gap-1 px-0.5 ${mine ? 'flex-row' : 'flex-row-reverse'}`}>
                                <span className="text-[11px] text-gray-400">{fmtTime(msg.created_at)}</span>
                                <Tick status={msg.status} />
                              </div>
                            </div>
                            {!mine && (
                              <img src={customer.logo_url || avatar(customer.name)} alt={customer.name}
                                className="w-7 h-7 rounded-full object-cover flex-shrink-0 self-end" />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      <button
        onClick={() => onRightPanel(rightPanel === 'order-guide' ? 'info' : 'order-guide')}
        className={`flex-shrink-0 w-full flex items-center justify-between px-5 py-3.5 transition-colors ${rightPanel === 'order-guide' ? 'bg-blue-700' : 'bg-[#4A7FC1] hover:bg-[#3D6CAD]'}`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <ShoppingCart className="w-[18px] h-[18px] text-white" />
          </div>
          <span className="text-white font-bold text-[15px]">{t('customersChat.chat.orderGuide')}</span>
        </div>
        <ChevronRight className={`w-5 h-5 text-white/80 transition-transform ${rightPanel === 'order-guide' ? 'rotate-90' : ''}`} />
      </button>

      <div className="flex-shrink-0 flex items-center gap-2.5 px-4 py-2.5 bg-white border-t border-gray-100">
        <button className="w-10 h-10 flex-shrink-0 rounded-full bg-green-700 flex items-center justify-center hover:bg-green-800 transition-colors shadow-sm">
          <Camera className="w-[18px] h-[18px] text-white" />
        </button>
        <input ref={inputRef} type="text" value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          placeholder={t('customersChat.chat.messagePlaceholder')} disabled={sending}
          className="flex-1 bg-gray-100 rounded-full px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-200" />
        <button onClick={handleSend} disabled={sending || !newMessage.trim()}
          className="w-10 h-10 flex-shrink-0 flex items-center justify-center hover:opacity-80 active:scale-95 transition-all disabled:opacity-30">
          {sending
            ? <div className="w-5 h-5 border-2 border-green-700 border-t-transparent rounded-full animate-spin" />
            : <svg viewBox="0 0 24 24" className="w-7 h-7 text-green-700" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" /></svg>}
        </button>
      </div>
    </div>
  );
};

const CustomersChat = () => {
  const { t }           = useTranslation();
  const navigate        = useNavigate();
  const { activeBusiness } = useBusiness();

  const [conversations,      setConversations]      = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [supplierId,         setSupplierId]         = useState<string | null>(null);
  const [loading,            setLoading]            = useState(true);
  const [error,              setError]              = useState<string | null>(null);
  const [searchTerm,         setSearchTerm]         = useState('');
  const [rightPanel,         setRightPanel]         = useState<RightPanel>('info');
  const [msgCount,           setMsgCount]           = useState(0);

  useEffect(() => {
    if (!activeBusiness?.id) { setLoading(false); return; }
    let ch: ReturnType<typeof supabase.channel> | null = null;

    const load = async () => {
      setLoading(true); setError(null);
      try {
        let supData: { id: string }[] | null = null;
        const { data: internal } = await supabase.from('suppliers').select('id')
          .eq('business_id', activeBusiness.id).eq('is_internal', true).limit(1);
        if (internal?.length) supData = internal;
        else {
          const { data: anyRow } = await supabase.from('suppliers').select('id')
            .eq('business_id', activeBusiness.id).limit(1);
          supData = anyRow;
        }

        if (!supData?.length) { setConversations([]); setLoading(false); return; }
        const sid = supData[0].id;
        setSupplierId(sid);

        const { data, error: fetchErr } = await supabase
         .from('conversations')
         .select('id, last_message, last_message_time, unread_count, customer:businesses!business_id (id, name, logo_url)')
         .eq('supplier_id', sid)
         .not('last_message', 'is', null)
         .order('last_message_time', { ascending: false });
        if (fetchErr) throw fetchErr;

        const valid = (data?.filter(c => c.customer) ?? []) as Conversation[];
        setConversations(valid);
        if (valid.length > 0 && !activeConversation) setActiveConversation(valid[0]);

        ch = supabase.channel(`cc-convs-${sid}`)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations', filter: `supplier_id=eq.${sid}` },
            ({ new: n }) => {
              setConversations(prev =>
                prev.map(c => c.id === n.id
                  ? { ...c, last_message: n.last_message, last_message_time: n.last_message_time, unread_count: n.unread_count }
                  : c
                ).sort((a, b) => new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime())
              );
              setActiveConversation(prev =>
                prev?.id === n.id ? { ...prev, last_message: n.last_message, unread_count: n.unread_count } : prev
              );
            })
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversations', filter: `supplier_id=eq.${sid}` },
            async ({ new: n }) => {
              const { data: biz } = await supabase.from('businesses').select('id, name, logo_url').eq('id', n.business_id).maybeSingle();
              if (!biz) return;
              const newConv: Conversation = {
                id: n.id, last_message: n.last_message ?? null,
                last_message_time: n.last_message_time ?? new Date().toISOString(),
                unread_count: n.unread_count ?? 0, customer: biz,
              };
              setConversations(prev => prev.find(c => c.id === n.id) ? prev : [newConv, ...prev]);
            })
          .subscribe();
      } catch (e: any) {
        setError(t('customersChat.error.loadFailed'));
      } finally { setLoading(false); }
    };

    load();
    return () => { if (ch) supabase.removeChannel(ch); };
  }, [activeBusiness, t]);

  useEffect(() => {
    if (!activeConversation?.id) return;
    supabase.from('messages').select('id', { count: 'exact', head: true })
      .eq('conversation_id', activeConversation.id)
      .then(({ count }) => setMsgCount(count ?? 0));
  }, [activeConversation?.id]);

  const filtered = conversations.filter(c =>
    c.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelectConv = (conv: Conversation) => {
    if (window.innerWidth < 1024) { navigate(`/supplier/chat/${conv.id}`); return; }
    setActiveConversation(conv);
    setRightPanel('info');
    setMsgCount(0);
  };

  const desktopLayout = (
    <div className="hidden lg:flex w-full h-screen overflow-hidden bg-gray-100">
      <div className="flex flex-col w-[320px] h-full bg-white border-r border-gray-100 flex-shrink-0">
        <div className="px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-gray-900 text-lg">{t('customersChat.conversations.title')}</h2>
            <button onClick={() => navigate('/supplier/customers/add')}
              className="flex items-center gap-1 text-green-600 text-xs font-semibold hover:text-green-700">
              <Plus size={15} /> {t('customersChat.newCustomer')}
            </button>
          </div>
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button onClick={() => navigate('/supplier/customers')}
              className="flex-1 py-1.5 text-center text-xs font-semibold text-gray-500 rounded-md hover:bg-gray-200 transition-colors">
              {t('customersChat.tabs.customers')}
            </button>
            <button className="flex-1 py-1.5 text-center text-xs font-semibold text-gray-900 bg-white rounded-md shadow-sm">
              {t('customersChat.tabs.chat')}
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input type="text" placeholder={t('customersChat.searchPlaceholder')} value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-7 py-2 text-sm border border-gray-200 rounded-full bg-gray-50 focus:ring-green-500 focus:border-green-500 focus:outline-none" />
            <SlidersHorizontal className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? <div className="flex justify-center py-10"><Spinner /></div>
          : filtered.length === 0
            ? <p className="text-center text-sm text-gray-400 py-10 px-4">{t('customersChat.conversations.empty')}</p>
            : (
              <ul>
                {filtered.map(conv => {
                  const active = activeConversation?.id === conv.id;
                  return (
                    <li key={conv.id} onClick={() => handleSelectConv(conv)}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors border-l-4 ${active ? 'bg-green-50 border-green-500' : 'border-transparent hover:bg-gray-50'}`}>
                      <div className="relative flex-shrink-0">
                        <img src={conv.customer.logo_url || avatar(conv.customer.name)} alt={conv.customer.name}
                          className="w-11 h-11 rounded-full object-cover" />
                        {conv.unread_count > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className={`text-sm truncate ${conv.unread_count > 0 ? 'font-bold text-gray-900' : 'font-medium text-gray-900'}`}>{conv.customer.name}</p>
                          <span className="text-[10px] text-gray-400 whitespace-nowrap flex-shrink-0">{fmtListTime(conv.last_message_time)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-0.5">
                          <p className={`text-xs truncate ${conv.unread_count > 0 ? 'font-semibold text-gray-800' : 'text-gray-400'}`}>
                            {conv.last_message || t('customersChat.conversations.noMessagesYet')}
                          </p>
                          {conv.unread_count > 0 && (
                            <span className="flex-shrink-0 bg-green-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                              {conv.unread_count > 99 ? '99+' : conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
      </div>

      <div className="flex-1 min-w-0 h-full">
        {activeConversation ? (
          <ChatPane conversation={activeConversation} supplierId={supplierId} activeBusiness={activeBusiness} onRightPanel={setRightPanel} rightPanel={rightPanel} />
        ) : (
          <div className="flex flex-col items-center justify-center h-full" style={chatBg}>
            <div className="bg-white/80 rounded-2xl px-10 py-12 text-center shadow-sm max-w-sm">
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-7 h-7 text-green-400" />
              </div>
              <p className="font-bold text-gray-700 text-base mb-1">{t('customersChat.selectConversation')}</p>
              <p className="text-sm text-gray-400">{t('customersChat.selectConversationHint')}</p>
            </div>
          </div>
        )}
      </div>

      {activeConversation && (
        <div className="flex flex-col w-[420px] h-full bg-white border-l border-gray-100 flex-shrink-0 overflow-hidden">
          {rightPanel === 'info' && <RightPanelInfo customer={activeConversation.customer} msgCount={msgCount} onNav={setRightPanel} />}
          {rightPanel === 'order-history' && <CustomerOrderHistory embedded customerId={activeConversation.customer.id} supplierId={supplierId ?? undefined} onClose={() => setRightPanel('info')} />}
          {rightPanel === 'order-guide' && activeBusiness && (
  <OrderGuide
    embedded
    onClose={() => setRightPanel('info')}
    supplierBusinessId={activeBusiness.id}
    customerBusinessId={activeConversation.customer.id}
    isSupplierView={true}
  />
)}
          {rightPanel === 'settings' && <ChatSettings embedded customerBusinessId={activeConversation.customer.id} onClose={() => setRightPanel('info')} />}
        </div>
      )}
    </div>
  );

  const mobileLayout = (
    <div className="flex flex-col h-screen bg-white lg:hidden">
      <header className="flex items-center justify-between p-4 flex-shrink-0">
        <h1 className="text-2xl font-bold text-gray-900">{t('customersChat.title')}</h1>
        <button onClick={() => navigate('/supplier/customers/add')}
          className="flex items-center gap-1 text-green-600 font-semibold text-sm">
          <Plus size={20} /> {t('customersChat.newCustomer')}
        </button>
      </header>
      <div className="px-4 pb-2 flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input type="text" placeholder={t('customersChat.searchPlaceholder')} value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-10 py-2 border border-gray-200 rounded-full bg-gray-50 focus:ring-green-500 focus:border-green-500 focus:outline-none" />
          <SlidersHorizontal className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        </div>
      </div>
      <div className="px-4 pb-2 flex-shrink-0">
        <div className="flex w-full bg-gray-100 rounded-lg p-1">
          <button onClick={() => navigate('/supplier/customers')}
            className="w-1/2 py-2 text-center text-sm font-semibold text-gray-700 rounded-md hover:bg-gray-200">
            {t('customersChat.tabs.customers')}
          </button>
          <button className="w-1/2 py-2 text-center text-sm font-semibold text-gray-900 bg-white rounded-md shadow-sm">
            {t('customersChat.tabs.chat')}
          </button>
        </div>
      </div>
      <main className="flex-grow overflow-y-auto" style={{ paddingBottom: '80px' }}>
        {loading ? (
          <div className="flex justify-center items-center h-full"><Spinner /></div>
        ) : error ? (
          <div className="flex justify-center items-center h-full"><p className="text-red-500">{error}</p></div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <h2 className="text-xl font-semibold text-gray-900">{t('customersChat.conversations.empty')}</h2>
            <p className="text-gray-500 mt-1">{t('customersChat.conversations.emptyHint')}</p>
          </div>
        ) : (
          <ul>
            {filtered.map(conv => (
              <li key={conv.id} onClick={() => handleSelectConv(conv)}
                className="flex items-start gap-3 px-4 pt-2 cursor-pointer hover:bg-gray-50">
                <img src={conv.customer.logo_url || avatar(conv.customer.name)} alt={conv.customer.name}
                  className="w-12 h-12 rounded-full object-cover flex-shrink-0 mt-1" />
                <div className="flex-grow border-b border-[#F3F4F6] py-2">
                  <div className="flex justify-between items-center">
                    <p className={`text-base text-gray-900 ${conv.unread_count > 0 ? 'font-bold' : 'font-medium'}`}>{conv.customer.name}</p>
                    <p className="text-xs text-gray-500 whitespace-nowrap ml-2">{fmtListTime(conv.last_message_time)}</p>
                  </div>
                  <div className="flex justify-between items-start mt-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {conv.unread_count === 0 && conv.last_message && <Check className="w-4 h-4 text-gray-500 flex-shrink-0" />}
                      <p className={`text-sm truncate ${conv.unread_count > 0 ? 'font-bold text-gray-800' : 'text-gray-500'}`}>
                        {conv.last_message || t('customersChat.conversations.noMessagesYet')}
                      </p>
                    </div>
                    {conv.unread_count > 0 && (
                      <div className="flex-shrink-0 bg-[#22C55E] text-white text-xs font-semibold rounded-full min-w-[24px] h-6 flex items-center justify-center px-1">
                        {conv.unread_count > 99 ? '99+' : conv.unread_count}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <button onClick={() => navigate('/supplier/customers/add')}
        className="fixed bottom-[80px] right-4 bg-green-600 text-white p-4 rounded-full shadow-lg hover:bg-green-700">
        <Plus size={24} />
      </button>
    </div>
  );

  return <>{mobileLayout}{desktopLayout}</>;
};

export default CustomersChat;