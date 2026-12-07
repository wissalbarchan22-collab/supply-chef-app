import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft, Phone, MoreVertical, ShoppingCart, ChevronRight, Check, CheckCheck,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Spinner from '../../../components/ui/Spinner';
import OrderMessageCard from '../../../components/chat/OrderMessageCard';
import { useChatInput } from '../../../lib/hooks/useChatInput';
import ChatInputBar from '../../../components/chat/ChatInputBar';
import { useTranslation } from 'react-i18next';

interface OrderData {
  order_id: string; order_number: string; order_date: string;
  status: string; delivery_date: string; products_count: number;
  total: number; currency: string;
}

interface ChatMessage {
  id: string; content: string; sender_id: string;
  sender_type: 'supplier' | 'user' | 'team_member';
  sender_name?: string | null; sender_role?: string | null;
  status: 'sent' | 'delivered' | 'read'; created_at: string;
  message_type?: 'text' | 'order_card' | 'audio' | 'image' | 'document';
  media_url?: string | null; file_name?: string | null;
  duration_seconds?: number | null; reply_to_id?: string | null;
  order_data?: OrderData;
}

interface CustomerInfo { id: string; name: string; logo_url: string | null; }

interface Props {
  embedded?: boolean;
  conversationId?: string;
  customerId?: string;
  onClose?: () => void;
}

const generateAvatar = (name: string, bg = 'E0E0E0', fg = '616161') =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=${fg}&size=96&bold=true`;

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

const fmtDateLabel = (iso: string): string => {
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

const DateSeparator = ({ label }: { label: string }) => (
  <div className="flex items-center gap-3 my-5 px-2 select-none">
    <div className="flex-1 h-px bg-gray-300/60" />
    <span className="text-xs text-gray-500 font-medium whitespace-nowrap">{label}</span>
    <div className="flex-1 h-px bg-gray-300/60" />
  </div>
);

const chatBg: React.CSSProperties = {
  backgroundColor: '#EEEEEE',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='92' viewBox='0 0 80 92'%3E%3Cg fill='none' stroke='%23BDBDBD' stroke-opacity='0.35' stroke-width='1'%3E%3Cpolygon points='40,6 70,22 70,54 40,70 10,54 10,22'/%3E%3Cline x1='10' y1='22' x2='70' y2='22'/%3E%3Cline x1='40' y1='6' x2='40' y2='70'/%3E%3C/g%3E%3C/svg%3E")`,
  backgroundSize: '80px 92px',
};

function AudioBubbleSC({ url, durationSeconds = 0, isMine }: { url: string; durationSeconds?: number; isMine: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const total = durationSeconds || elapsed;
  const pct   = total > 0 ? Math.min((elapsed / total) * 100, 100) : 0;
  const fmtD  = (s: number) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); } else { a.play(); setPlaying(true); }
  };
  return (
    <div className="flex items-center gap-2 w-44 py-1">
      <audio ref={audioRef} src={url}
        onTimeUpdate={() => setElapsed(Math.floor(audioRef.current?.currentTime ?? 0))}
        onEnded={() => { setPlaying(false); setElapsed(0); }} />
      <button onClick={toggle} className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${isMine ? 'bg-white/20' : 'bg-[#22972B]/10'}`}>
        {playing
          ? <span className={`text-xs font-bold ${isMine ? 'text-white' : 'text-[#22972B]'}`}>■</span>
          : <span className={`text-xs font-bold ml-0.5 ${isMine ? 'text-white' : 'text-[#22972B]'}`}>▶</span>}
      </button>
      <div className="flex-1 flex flex-col gap-0.5">
        <div className={`h-1.5 rounded-full overflow-hidden ${isMine ? 'bg-white/30' : 'bg-gray-200'}`}>
          <div className={`h-full rounded-full ${isMine ? 'bg-white' : 'bg-[#22972B]'}`} style={{ width: `${pct}%` }} />
        </div>
        <span className={`text-[10px] ${isMine ? 'text-white/70' : 'text-gray-400'}`}>
          {playing ? fmtD(elapsed) : fmtD(total)}
        </span>
      </div>
    </div>
  );
}

function ReplyQuoteSC({ replyMsg, isMine }: { replyMsg: ChatMessage | undefined; isMine: boolean }) {
  const { t } = useTranslation();
  if (!replyMsg) return null;
  const border = isMine ? 'border-white/50' : 'border-green-500';
  const bg     = isMine ? 'bg-white/15'     : 'bg-gray-100';
  const name   = isMine ? 'text-white/80'   : 'text-green-700';
  const body   = isMine ? 'text-white/60'   : 'text-gray-400';
  const preview =
    replyMsg.message_type === 'audio'    ? t('chatScreen.reply.voiceMessage')
    : replyMsg.message_type === 'image'  ? t('chatScreen.reply.photo')
    : replyMsg.message_type === 'document' ? t('chatScreen.reply.document')
    : replyMsg.content;

  return (
    <div className={`rounded-lg px-2.5 py-1.5 mb-1.5 border-l-[3px] ${border} ${bg}`}>
      <p className={`text-[11px] font-semibold truncate ${name}`}>
        {replyMsg.sender_type === 'supplier' ? t('chatScreen.you') : replyMsg.sender_name ?? t('chatScreen.them')}
      </p>
      <p className={`text-[11px] truncate ${body}`}>{preview}</p>
    </div>
  );
}

export default function ChatScreen({ embedded = false, conversationId: propConvId, customerId: propCustomerId, onClose }: Props = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { conversationId: paramConvId } = useParams<{ conversationId: string }>();
  const conversationId = propConvId ?? paramConvId;
  const { activeBusiness } = useBusiness();

  const [messages,   setMessages]   = useState<ChatMessage[]>([]);
  const [customer,   setCustomer]   = useState<CustomerInfo | null>(null);
  const [convId,     setConvId]     = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading,    setLoading]    = useState(true);
  const [sending,    setSending]    = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const {
    replyTo, setReplyTo, clearReply,
    recording, uploading,
    startRecording, stopRecording, cancelRecording,
    pickPhoto, pickDocument,
  } = useChatInput(activeBusiness?.id ?? '');

  useEffect(() => {
    if (!activeBusiness?.id) return;
    if (!conversationId && !propCustomerId) return;
    const init = async () => {
      setLoading(true); setError(null);
      try {
        let conv: any = null;
        if (conversationId) {
          const { data, error: e } = await supabase.from('conversations')
            .select('id, business_id, supplier_id, unread_count, customer:businesses!business_id (id, name, logo_url)')
            .eq('id', conversationId).maybeSingle();
          if (e) throw e;
          conv = data;
        } else if (propCustomerId) {
          let supplierId: string | null = null;
          const { data: intData } = await supabase.from('suppliers').select('id').eq('business_id', activeBusiness.id).eq('is_internal', true).limit(1);
          if (intData?.length) supplierId = intData[0].id;
          else {
            const { data: any2 } = await supabase.from('suppliers').select('id').eq('business_id', activeBusiness.id).limit(1);
            supplierId = any2?.[0]?.id ?? null;
          }
          if (!supplierId) { setError(t('chatScreen.error.supplierNotFound')); setLoading(false); return; }
          const { data, error: e } = await supabase.from('conversations')
            .select('id, business_id, supplier_id, unread_count, customer:businesses!business_id (id, name, logo_url)')
            .eq('business_id', propCustomerId).eq('supplier_id', supplierId).maybeSingle();
          if (e) throw e;
          conv = data;
        }
        if (!conv) { setError(t('chatScreen.error.noConversation')); setLoading(false); return; }
        setCustomer(conv.customer as CustomerInfo);
        setConvId(conv.id);
        const { data: msgs, error: me } = await supabase.from('messages').select('*').eq('conversation_id', conv.id).order('created_at', { ascending: true });
        if (me) throw me;
        setMessages(msgs ?? []);
        if (conv.unread_count > 0) await supabase.from('conversations').update({ unread_count: 0 }).eq('id', conv.id);
      } catch (e: any) { console.error(e); setError(t('chatScreen.error.failedToLoad')); }
      finally { setLoading(false); }
    };
    init();
  }, [activeBusiness?.id, conversationId, propCustomerId, t]);

  useEffect(() => {
    if (!convId) return;
    const ch = supabase.channel(`sc-standalone-${convId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${convId}` },
        ({ new: n }) => { setMessages(prev => prev.find(m => m.id === n.id) ? prev : [...prev, n as ChatMessage]); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [convId]);

  useEffect(scrollToBottom, [messages]);

  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || !activeBusiness?.id || !convId) return;
    setSending(true); setNewMessage('');
    const replyId = replyTo?.id ?? null;
    clearReply();
    try {
      const { data: msg, error: err } = await supabase.from('messages')
        .insert({ conversation_id: convId, sender_id: activeBusiness.id, sender_type: 'supplier', content: text, status: 'sent', message_type: 'text', reply_to_id: replyId })
        .select().single();
      if (err) throw err;
      setMessages(prev => [...prev, msg]);
      await supabase.from('conversations').update({ last_message: text, last_message_time: new Date().toISOString() }).eq('id', convId);
    } catch (e: any) { console.error(e); setNewMessage(text); }
    finally { setSending(false); }
  };

  const handleMediaReady = async (result: import('../../../lib/hooks/useChatInput').MediaUploadResult) => {
    if (!activeBusiness?.id || !convId) return;
    const replyId = replyTo?.id ?? null;
    clearReply();
    try {
      const payload: any = {
        conversation_id: convId, sender_id: activeBusiness.id, sender_type: 'supplier',
        status: 'sent', message_type: result.type, media_url: result.url, reply_to_id: replyId,
        content: result.type === 'audio' ? t('chatScreen.reply.voiceMessage') : result.type === 'image' ? t('chatScreen.reply.photo') : `📄 ${result.fileName ?? t('chatScreen.reply.document')}`,
      };
      if (result.type === 'audio') payload.duration_seconds = result.durationSeconds ?? 0;
      if (result.fileName) payload.file_name = result.fileName;
      const { data: msg, error: err } = await supabase.from('messages').insert(payload).select().single();
      if (err) throw err;
      setMessages(prev => [...prev, msg]);
      await supabase.from('conversations').update({ last_message: payload.content, last_message_time: new Date().toISOString() }).eq('id', convId);
    } catch (e: any) { console.error(e); }
  };

  const handleConfirmOrder = useCallback(async (orderId: string) => {
    try {
      const { error } = await supabase.from('orders').update({ status: 'confirmed' }).eq('id', orderId);
      if (error) throw error;
      setMessages(prev => prev.map(m =>
        m.order_data?.order_id === orderId ? { ...m, order_data: { ...m.order_data!, status: 'confirmed' } } : m
      ));
    } catch (e: any) { console.error(e); }
  }, []);

  const handleSwipeReply = (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;
    setReplyTo({ id: msg.id, senderName: msg.sender_name ?? (msg.sender_type === 'supplier' ? t('chatScreen.you') : t('chatScreen.them')), text: msg.content, messageType: msg.message_type ?? 'text' });
  };

  const handleBack = () => { if (embedded && onClose) onClose(); else navigate(-1); };

  // Navigate to order guide with customer context so products load correctly
  const handleOrderGuide = () => {
    if (embedded) return; // desktop panel handles this via the panel switcher
    if (customer?.id) {
      navigate(`/supplier/customers/${customer.id}/order-guide`);
    } else {
      navigate('/supplier/order-guide');
    }
  };

  if (loading) return <div className={`flex items-center justify-center bg-gray-100 ${embedded ? 'h-full' : 'w-full h-screen'}`}><Spinner /></div>;
  if (error)   return (
    <div className={`flex items-center justify-center p-6 ${embedded ? 'h-full' : 'w-full h-screen'}`}>
      <div className="text-center">
        <p className="text-red-500 font-medium mb-4">{error}</p>
        <button onClick={handleBack} className="text-sm text-gray-500 underline">{t('chatScreen.goBack')}</button>
      </div>
    </div>
  );

  const grouped = groupByDate(messages);
  const isMine  = (m: ChatMessage) => m.sender_type === 'supplier';
  const lastMsg = messages[messages.length - 1];

  const chatPane = (
    <div className="flex flex-col h-full bg-white">
      <header className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-100 flex-shrink-0 z-10">
        <button onClick={handleBack} className={`p-1.5 -ml-1 rounded-full hover:bg-gray-100 transition-colors ${embedded ? '' : 'lg:hidden'}`}>
          <ArrowLeft className="w-5 h-5 text-gray-800" />
        </button>
        <img src={customer?.logo_url || generateAvatar(customer?.name || 'C')} alt={customer?.name ?? 'Customer'} className="w-9 h-9 rounded-full object-cover flex-shrink-0 ring-2 ring-gray-100" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-900 text-base leading-tight truncate">{customer?.name ?? '...'}</p>
          <p className="text-xs text-green-600 font-medium">{t('chatScreen.header.online')}</p>
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {!embedded && <button className="p-2 rounded-full hover:bg-gray-100 transition-colors" title={t('chatScreen.header.call')}><Phone className="w-5 h-5 text-gray-600" /></button>}
          <button onClick={() => !embedded && navigate(`/supplier/chat/${conversationId}/order-history`)} className="p-2 rounded-full hover:bg-gray-100 transition-colors" title={t('chatScreen.header.orderHistory')}>
            <svg className="w-5 h-5 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><circle cx="16.5" cy="17" r="3.5" fill="white" /><polyline points="16.5 15.5 16.5 17 17.5 18" /></svg>
          </button>
          <button onClick={() => !embedded && navigate(`/supplier/chat/${conversationId}/settings`)} className="p-2 rounded-full hover:bg-gray-100 transition-colors" title={t('chatScreen.header.more')}><MoreVertical className="w-5 h-5 text-gray-600" /></button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-3 py-2 md:px-5 md:py-3" style={chatBg}>
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl px-8 py-10 text-center shadow-sm max-w-xs">
              <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3"><ShoppingCart className="w-6 h-6 text-gray-400" /></div>
              <p className="text-gray-600 font-semibold text-sm">{t('chatScreen.empty.title')}</p>
              <p className="text-gray-400 text-xs mt-1 leading-relaxed">{t('chatScreen.empty.subtitle')}</p>
            </div>
          </div>
        ) : (
          <div>
            {grouped.map(group => (
              <div key={group.label}>
                <DateSeparator label={group.label} />
                <div className="space-y-3">
                  {group.messages.map(msg => {
                    const mine     = isMine(msg);
                    const isOrder  = msg.message_type === 'order_card' && msg.order_data;
                    const replyMsg = msg.reply_to_id ? messages.find(m => m.id === msg.reply_to_id) : undefined;

                    return (
                      <div key={msg.id}
                        onTouchStart={(e) => { (msg as any)._touchX = e.touches[0].clientX; }}
                        onTouchEnd={(e) => {
                          const dx = e.changedTouches[0].clientX - ((msg as any)._touchX ?? 0);
                          const dir = mine ? -1 : 1;
                          if (dx * dir > 55) handleSwipeReply(msg.id);
                        }}>
                        {isOrder ? (
                          <div className="flex flex-col items-center gap-0 mx-auto w-full max-w-xs sm:max-w-sm">
                            <OrderMessageCard
                              orderId={msg.order_data!.order_id} orderNumber={msg.order_data!.order_number}
                              orderDate={msg.order_data!.order_date} status={msg.order_data!.status}
                              deliveryDate={msg.order_data!.delivery_date} productsCount={msg.order_data!.products_count}
                              total={msg.order_data!.total} currency={msg.order_data!.currency ?? '$'}
                              onConfirm={handleConfirmOrder}
                            />
                            <div className="flex items-center justify-end gap-1 w-full mt-1 pr-0.5">
                              <span className="text-[11px] text-gray-400">{fmtTime(msg.created_at)}</span>
                              <Tick status={msg.status} />
                            </div>
                          </div>
                        ) : (
                          <div className={`flex items-end gap-2 ${mine ? 'justify-start' : 'justify-end'}`}>
                            {mine && <div className="flex flex-col items-center gap-0.5 flex-shrink-0 self-end"><img src={generateAvatar('Me', 'E8F5E9', '2E7D32')} alt={t('chatScreen.you')} className="w-8 h-8 rounded-full object-cover" /><span className="text-[9px] text-gray-400 font-semibold uppercase tracking-wide">{t('chatScreen.me')}</span></div>}
                            <div className={`flex flex-col gap-0.5 ${mine ? 'items-start' : 'items-end'}`} style={{ maxWidth: 'min(72%, 520px)' }}>
                              <div className={`px-4 py-2.5 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap break-words ${mine ? 'bg-green-500 text-white rounded-bl-none' : 'bg-white text-gray-900 rounded-br-none'}`}>
                                {replyMsg && <ReplyQuoteSC replyMsg={replyMsg} isMine={mine} />}
                                {msg.message_type === 'audio' && msg.media_url && <AudioBubbleSC url={msg.media_url} durationSeconds={msg.duration_seconds ?? 0} isMine={mine} />}
                                {msg.message_type === 'image' && msg.media_url && <img src={msg.media_url} alt={msg.file_name ?? 'photo'} className="rounded-xl max-w-full h-auto cursor-pointer mt-1" onClick={() => window.open(msg.media_url!, '_blank')} />}
                                {msg.message_type === 'document' && msg.media_url && (
                                  <a href={msg.media_url} target="_blank" rel="noopener noreferrer"
                                    className={`flex items-center gap-2 px-3 py-2 rounded-xl mt-1 ${mine ? 'bg-white/20 hover:bg-white/30' : 'bg-gray-50 hover:bg-gray-100'} transition-colors`}>
                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${mine ? 'bg-white/30' : 'bg-green-50'}`}>
                                      <span className={`text-xs font-bold ${mine ? 'text-white' : 'text-green-700'}`}>PDF</span>
                                    </div>
                                    <div className="min-w-0">
                                      <p className={`text-xs font-semibold truncate max-w-[140px] ${mine ? 'text-white' : 'text-gray-800'}`}>{msg.file_name ?? t('chatScreen.reply.document')}</p>
                                      <p className={`text-[10px] ${mine ? 'text-white/60' : 'text-gray-400'}`}>{t('chatScreen.tapToOpen')}</p>
                                    </div>
                                  </a>
                                )}
                                {(!msg.message_type || msg.message_type === 'text') && msg.content}
                              </div>
                              <div className={`flex items-center flex-wrap gap-1 px-0.5 ${mine ? 'flex-row' : 'flex-row-reverse'}`}>
                                {msg.sender_name && <span className="text-[11px] text-gray-500 font-medium">{msg.sender_name}</span>}
                                {msg.sender_name && msg.sender_role && <span className="text-[11px] text-gray-300">|</span>}
                                {msg.sender_role && <span className="text-[11px] text-gray-400 capitalize">{msg.sender_role}</span>}
                                <span className="text-[11px] text-gray-400">{fmtTime(msg.created_at)}</span>
                                <Tick status={msg.status} />
                              </div>
                            </div>
                            {!mine && <img src={customer?.logo_url || generateAvatar(customer?.name || 'C')} alt={customer?.name} className="w-8 h-8 rounded-full object-cover flex-shrink-0 self-end" />}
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

      {/* Order Guide button — navigates with customer context so products load */}
      <button
        onClick={handleOrderGuide}
        className="flex-shrink-0 w-full flex items-center justify-between px-5 py-3.5 bg-[#4A7FC1] hover:bg-[#3D6CAD] active:bg-[#325A91] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <ShoppingCart className="w-[18px] h-[18px] text-white" />
          </div>
          <span className="text-white font-bold text-[15px] tracking-wide">{t('chatScreen.orderGuide')}</span>
        </div>
        <ChevronRight className="w-5 h-5 text-white/80" />
      </button>

      <ChatInputBar
        value={newMessage} onChange={setNewMessage} onSend={handleSend}
        onMediaReady={handleMediaReady} replyTo={replyTo} onClearReply={clearReply}
        uploading={uploading} recording={recording}
        onStartRecording={startRecording} onStopRecording={stopRecording}
        onCancelRecording={cancelRecording} onPickPhoto={pickPhoto} onPickDocument={pickDocument}
        disabled={sending}
      />
    </div>
  );

  if (embedded) return <div className="h-full overflow-hidden">{chatPane}</div>;

  return (
    <div className="flex w-full h-screen overflow-hidden bg-gray-100">
      <aside className="hidden lg:flex flex-col w-72 xl:w-80 h-full bg-white border-r border-gray-100 flex-shrink-0">
        <div className="px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <h2 className="font-bold text-gray-900 text-lg">{t('chatScreen.sidebar.conversations')}</h2>
        </div>
        {customer && (
          <div className="flex items-center gap-3 px-4 py-3.5 bg-green-50 border-l-4 border-green-600 cursor-pointer flex-shrink-0">
            <img src={customer.logo_url || generateAvatar(customer.name)} alt={customer.name} className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-gray-900 text-sm truncate">{customer.name}</p>
              <p className="text-xs text-gray-400 truncate mt-0.5">{lastMsg?.content ?? t('chatScreen.noMessages')}</p>
            </div>
            {lastMsg && <span className="text-[10px] text-gray-400 whitespace-nowrap flex-shrink-0">{fmtTime(lastMsg.created_at)}</span>}
          </div>
        )}
        <div className="flex-1 flex items-end justify-center pb-8">
          <p className="text-xs text-gray-300 text-center px-6">{t('chatScreen.sidebar.selectHint')}</p>
        </div>
      </aside>

      <div className="flex flex-col flex-1 min-w-0 h-full">{chatPane}</div>

      <aside className="hidden xl:flex flex-col w-64 2xl:w-72 h-full bg-white border-l border-gray-100 flex-shrink-0">
        <div className="flex flex-col items-center px-5 py-8 border-b border-gray-100">
          <img src={customer?.logo_url || generateAvatar(customer?.name || 'C', 'E8F5E9', '2E7D32')} alt={customer?.name} className="w-16 h-16 rounded-full object-cover shadow-md mb-3" />
          <p className="font-bold text-gray-900 text-base text-center">{customer?.name}</p>
          <span className="mt-2 text-xs text-green-600 font-semibold bg-green-50 px-3 py-1 rounded-full">{t('chatScreen.sidebar.customerLabel')}</span>
        </div>
        <div className="px-4 py-5 border-b border-gray-100">
          <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest mb-3 px-1">{t('chatScreen.sidebar.quickActions')}</p>
          {[
            { labelKey: 'chatScreen.sidebar.viewOrders',   path: `/supplier/chat/${conversationId}/order-history` },
            // Desktop sidebar uses customer-scoped path too when customer is known
            { labelKey: 'chatScreen.sidebar.orderGuide',   path: customer?.id ? `/supplier/customers/${customer.id}/order-guide` : '/supplier/order-guide' },
            { labelKey: 'chatScreen.sidebar.chatSettings', path: `/supplier/chat/${conversationId}/settings` },
          ].map(a => (
            <button key={a.labelKey} onClick={() => navigate(a.path)}
              className="w-full text-left text-sm text-gray-700 hover:text-green-700 hover:bg-green-50 px-3 py-2.5 rounded-xl transition-colors font-medium flex items-center justify-between">
              {t(a.labelKey)}<ChevronRight className="w-4 h-4 text-gray-400" />
            </button>
          ))}
        </div>
        <div className="px-4 py-5">
          <div className="bg-gray-50 rounded-2xl p-5 text-center">
            <p className="text-3xl font-bold text-gray-900">{messages.length}</p>
            <p className="text-xs text-gray-400 mt-1 font-medium">{t('chatScreen.messages')}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}