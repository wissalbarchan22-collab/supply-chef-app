import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, History, ExternalLink } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Message } from '../../../components/chat/Message';
import OrderMessageCard from '../../../components/chat/OrderMessageCard';
import { supabase } from '../../../lib/supabase';
import { WhatsAppService } from '../../../lib/services/whatsapp';
import { ConversationService } from '../../../lib/services/conversations';
import { SupplierService } from '../../../lib/services/suppliers';
import { OrderService, OrderWithDetails } from '../../../lib/services/orders';
import { ProductService } from '../../../lib/services/products';
import { isValidUuid } from '../../../lib/supabase';
import { useSupplier } from '../../../lib/context/SupplierContext';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { Spinner } from '../../../components/ui/Spinner';
import { Alert } from '../../../components/ui/Alert';
import { RealtimeChannel } from '@supabase/supabase-js';
import { useChatInput } from '../../../lib/hooks/useChatInput';
import ChatInputBar from '../../../components/chat/ChatInputBar';

interface Sender { name: string; role: string; avatar?: string; }

interface Attachment {
  type: 'image' | 'document' | 'order' | 'audio';
  url?: string;
  name?: string;
  order?: OrderWithDetails;
  durationSeconds?: number;
}

interface MessageData {
  id: string;
  text?: string;
  sender: Sender;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
  attachment?: Attachment;
  orderId?: string;
  replyTo?: { id: string; senderName: string; text?: string; messageType?: string } | null;
}

interface SupplierChatProps {
  embedded?: boolean;
  supplierIdProp?: string;
  onBack?: () => void;
}

function WhatsAppRedirectPanel({
  supplier,
  onBack,
  embedded,
}: {
  supplier: any;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const handleOpenWhatsApp = () => {
    const phone = (supplier.phone ?? supplier.whatsapp_phone ?? '').replace(/\D/g, '');
    window.open(phone ? `https://wa.me/${phone}` : 'https://wa.me/', '_blank');
  };

  return (
    <div className={`flex flex-col ${embedded ? 'h-full' : 'h-screen'} bg-[#F9FAFB]`}>
      <header className="bg-white px-4 py-3 flex items-center gap-3 shadow-sm flex-shrink-0 border-b border-[#F3F4F6]">
        {(embedded || onBack) && (
          <button onClick={onBack} className="p-1.5 rounded-full hover:bg-[#F3F4F6] transition-colors">
            <ArrowLeft className="w-5 h-5 text-[#374151]" />
          </button>
        )}
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
            style={{ background: '#25D366' }}
          >
            {supplier.name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[#111827]">{supplier.name}</p>
            <p className="text-[11px] text-[#9CA3AF]">Fournisseur externe · WhatsApp</p>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-5">
        <div className="w-20 h-20 rounded-full flex items-center justify-center shadow-md" style={{ background: '#25D366' }}>
          <svg viewBox="0 0 24 24" className="w-10 h-10 fill-white">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
          </svg>
        </div>
        <div>
          <h3 className="text-[17px] font-semibold text-[#111827] mb-1">Ce fournisseur utilise WhatsApp</h3>
          <p className="text-[13px] text-[#6B7280] max-w-xs leading-relaxed">
            La communication avec ce fournisseur se fait via WhatsApp. Appuyez sur le bouton ci-dessous pour ouvrir la conversation.
          </p>
        </div>
        <button
          onClick={handleOpenWhatsApp}
          className="flex items-center gap-2 px-6 py-3 rounded-xl text-white font-semibold text-[14px] shadow-md transition-all hover:opacity-90 active:scale-95"
          style={{ background: '#25D366' }}
        >
          <ExternalLink className="w-4 h-4" />
          Ouvrir dans WhatsApp
        </button>
      </div>
    </div>
  );
}

export default function SupplierChat({ embedded = false, supplierIdProp, onBack }: SupplierChatProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { supplierId: paramSupplierId } = useParams();
  const supplierId = supplierIdProp ?? paramSupplierId;

  // isComponent = true when rendered inside another component (not a standalone route)
  // This controls layout: relative bottom bar vs fixed, h-screen vs min-h-screen
  const isComponent = embedded || !!onBack;

  const { activeBusiness } = useBusiness();
  const { setCurrentSupplierId, setSupplierName } = useSupplier();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [newMessage, setNewMessage]                 = useState('');
  const [messages, setMessages]                     = useState<MessageData[]>([]);
  const [supplier, setSupplier]                     = useState<any>(null);
  const [isInternalChat, setIsInternalChat]         = useState(false);
  const [isExternalWhatsApp, setIsExternalWhatsApp] = useState(false);
  const [loading, setLoading]                       = useState(true);
  const [error, setError]                           = useState<string | null>(null);
  const [sendingMessage, setSendingMessage]         = useState(false);
  const [hasFavoriteProducts, setHasFavoriteProducts] = useState(false);
  const [selectedOrder, setSelectedOrder]           = useState<OrderWithDetails | null>(null);
  const [showOrderDetails, setShowOrderDetails]     = useState(false);

  const {
    replyTo, setReplyTo, clearReply,
    recording, uploading,
    startRecording, stopRecording, cancelRecording,
    pickPhoto, pickDocument,
  } = useChatInput(activeBusiness?.id ?? '');

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const formatInternalMessage = useCallback((msg: any, senderName: string): MessageData => ({
    id: msg.id,
    text: msg.content || undefined,
    sender: { name: senderName, role: t('supplierChat.roles.staff') },
    timestamp: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    status: 'sent',
    attachment: msg.message_type === 'audio'
      ? { type: 'audio', url: msg.media_url, durationSeconds: msg.duration_seconds ?? 0 }
      : msg.message_type === 'image'
      ? { type: 'image', url: msg.media_url, name: msg.file_name }
      : msg.message_type === 'document'
      ? { type: 'document', url: msg.media_url, name: msg.file_name }
      : undefined,
    replyTo: msg.reply_to_id ? { id: msg.reply_to_id, senderName: '', text: '' } : null,
  }), [t]);

  const formatExternalMessage = useCallback((msg: any, supplierName: string, orderData?: OrderWithDetails): MessageData => {
    if (msg.order_id && orderData) {
      return {
        id: msg.id,
        sender: { name: t('supplierChat.you'), role: t('supplierChat.roles.staff') },
        timestamp: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'sent',
        attachment: { type: 'order', order: orderData },
      };
    }
    return {
      id: msg.id,
      text: msg.content || undefined,
      sender: {
        name: msg.direction === 'inbound' ? supplierName : t('supplierChat.you'),
        role: msg.direction === 'inbound' ? t('supplierChat.roles.salesRep') : t('supplierChat.roles.staff'),
      },
      timestamp: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'delivered',
      attachment: msg.message_type === 'audio'
        ? { type: 'audio', url: msg.media_url, name: 'Audio Message', durationSeconds: msg.duration_seconds ?? 0 }
        : msg.message_type === 'image'
        ? { type: 'image', url: msg.media_url, name: msg.file_name }
        : msg.message_type === 'document'
        ? { type: 'document', url: msg.media_url, name: msg.file_name }
        : undefined,
      replyTo: msg.reply_to_id ? { id: msg.reply_to_id, senderName: '', text: '' } : null,
    };
  }, [t]);

  useEffect(() => {
    if (!activeBusiness || !supplierId) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        setMessages([]);
        setError(null);

        if (!isValidUuid(supplierId)) throw new Error(t('supplierChat.error.invalidIdFormat'));

        const supplierData = await SupplierService.getSupplier(supplierId);
        if (!supplierData) throw new Error(t('supplierChat.error.supplierNotFound'));

        setSupplier(supplierData);
        setCurrentSupplierId(supplierData.id);
        setSupplierName(supplierData.name);

        const isWhatsApp = supplierData.preferred_contact === 'whatsapp';
        setIsExternalWhatsApp(isWhatsApp);
        setIsInternalChat(!isWhatsApp);

        if (!isWhatsApp) {
          const conversation = await ConversationService.getOrCreateConversation(activeBusiness.id, supplierData.id);
          if (conversation) {
            const history = await ConversationService.getConversationMessages(conversation.id);
            setMessages(history.map(m =>
              formatInternalMessage(m, m.sender_id === activeBusiness.id ? t('supplierChat.you') : supplierData.name)
            ));
          }
        }

        const favs = await ProductService.getFavoriteProducts(activeBusiness.id);
        setHasFavoriteProducts(favs.some(p => p.supplier_id === supplierId));
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [supplierId, activeBusiness, setCurrentSupplierId, setSupplierName, t, formatInternalMessage, formatExternalMessage]);

  useEffect(() => {
    if (!supplier || !activeBusiness || isExternalWhatsApp) return;
    let channel: RealtimeChannel | undefined;
    const setupSubscription = async () => {
      const conversation = await ConversationService.getOrCreateConversation(activeBusiness.id, supplier.id);
      if (!conversation) return;
      channel = supabase.channel(`chat-${supplierId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversation.id}` },
          (payload) => {
            if (payload.new.sender_id !== activeBusiness.id) {
              setMessages(prev => [...prev, formatInternalMessage(payload.new, supplier.name)]);
            }
          }).subscribe();
    };
    setupSubscription();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [supplier, activeBusiness, supplierId, isExternalWhatsApp, formatInternalMessage]);

  useEffect(scrollToBottom, [messages]);

  const handleSendMessage = async (content: string) => {
    const textContent = content.trim();
    if (!textContent || !supplierId || !activeBusiness || !supplier) return;
    setSendingMessage(true);
    setNewMessage('');
    const replyId = replyTo?.id ?? null;
    clearReply();
    try {
      const conversation = await ConversationService.getOrCreateConversation(activeBusiness.id, supplier.id);
      const { data, error } = await supabase.from('messages')
        .insert({ conversation_id: conversation.id, sender_id: activeBusiness.id, sender_type: 'user', content: textContent, message_type: 'text', reply_to_id: replyId })
        .select().single();
      if (error) throw error;
      setMessages(prev => [...prev, formatInternalMessage(data, t('supplierChat.you'))]);
    } catch (err: any) {
      setError(t('supplierChat.error.sendMessageFailedUser') + `: ${err.message}`);
      setNewMessage(textContent);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleMediaReady = async (result: import('../../../lib/hooks/useChatInput').MediaUploadResult) => {
    if (!supplierId || !activeBusiness || !supplier) return;
    const replyId = replyTo?.id ?? null;
    clearReply();
    try {
      const conversation = await ConversationService.getOrCreateConversation(activeBusiness.id, supplier.id);
      const payload: any = {
        conversation_id: conversation.id,
        sender_id: activeBusiness.id,
        sender_type: 'user',
        content: result.type === 'audio' ? '🎤 Voice message' : result.type === 'image' ? '📷 Photo' : `📄 ${result.fileName ?? 'Document'}`,
        message_type: result.type,
        media_url: result.url,
        reply_to_id: replyId,
      };
      if (result.type === 'audio') payload.duration_seconds = result.durationSeconds ?? 0;
      if (result.fileName)        payload.file_name = result.fileName;
      const { data, error } = await supabase.from('messages').insert(payload).select().single();
      if (error) throw error;
      setMessages(prev => [...prev, formatInternalMessage(data, t('supplierChat.you'))]);
    } catch (err: any) {
      setError(`Failed to send ${result.type}: ${err.message}`);
    }
  };

  const handleSwipeReply = (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;
    setReplyTo({ id: msg.id, senderName: msg.sender.name, text: msg.text, messageType: msg.attachment?.type });
  };

  const handleNewOrderClick = () => {
    if (!supplierId) return;
    navigate(hasFavoriteProducts
      ? `/orders/guide?supplierId=${supplierId}`
      : `/supplier/catalog?supplierId=${supplierId}`
    );
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate(-1);
  };

  // ── Loading / Error ───────────────────────────────────────────────────────
  if (loading) return (
    <div className={`${isComponent ? 'h-screen' : 'min-h-screen'} flex items-center justify-center bg-[#F9FAFB]`}>
      <Spinner />
    </div>
  );
  if (error) return <div className="p-4"><Alert variant="error">{error}</Alert></div>;
  if (!supplier) return null;

  if (isExternalWhatsApp) {
    return <WhatsAppRedirectPanel supplier={supplier} onBack={handleBack} embedded={isComponent} />;
  }

  // ── Embedded (desktop right panel) ────────────────────────────────────────
  if (embedded) {
    return (
      <div className="flex flex-col h-full bg-[#F9FAFB] overflow-hidden">
        {/* Fixed header */}
        <header className="bg-white px-4 py-3 flex items-center justify-between shadow-sm flex-shrink-0 border-b border-[#F3F4F6] z-10">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="p-1.5 rounded-full hover:bg-[#F3F4F6] transition-colors">
              <ArrowLeft className="w-5 h-5 text-[#374151]" />
            </button>
            <h1 className="text-[15px] font-semibold text-[#111827]">{supplier.name}</h1>
          </div>
          <button
            onClick={() => navigate('/restaurant/chat_screens/supplier-order-history')}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <History className="w-5 h-5 text-gray-600" />
          </button>
        </header>

        {/* Scrollable messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map(message => {
            if (message.attachment?.type === 'order' && message.attachment.order) {
              return (
                <div key={message.id} className="flex justify-end">
                  <div>
                    <OrderMessageCard
                      order={message.attachment.order}
                      onViewDetails={() => {
                        setSelectedOrder(message.attachment!.order!);
                        setShowOrderDetails(true);
                      }}
                    />
                    <p className="text-[10px] text-[#9CA3AF] text-right mt-1 pr-1">{message.timestamp}</p>
                  </div>
                </div>
              );
            }
            return (
              <Message
                key={message.id}
                id={message.id}
                isSender={message.sender.name === t('supplierChat.you')}
                text={message.text}
                sender={message.sender}
                timestamp={message.timestamp}
                status={message.status}
                attachment={message.attachment}
                replyTo={message.replyTo}
                onViewDetails={() => {}}
                onSwipeReply={handleSwipeReply}
              />
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Fixed bottom bar */}
        <div className="bg-white border-t border-[#F3F4F6] flex-shrink-0 z-10">
          <div className="bg-blue-600 px-4 py-3 flex items-center justify-between">
            <button onClick={handleNewOrderClick} className="text-white font-medium text-sm">
              {t('supplierChat.buttons.startNewOrder')}
            </button>
            <button
              onClick={() => navigate(`/orders/guide?supplierId=${supplierId}`)}
              className="text-white font-medium text-sm"
            >
              Order guide
            </button>
          </div>
          <ChatInputBar
            value={newMessage}
            onChange={setNewMessage}
            onSend={() => handleSendMessage(newMessage)}
            onMediaReady={handleMediaReady}
            replyTo={replyTo}
            onClearReply={clearReply}
            uploading={uploading}
            recording={recording}
            onStartRecording={startRecording}
            onStopRecording={stopRecording}
            onCancelRecording={cancelRecording}
            onPickPhoto={pickPhoto}
            onPickDocument={pickDocument}
            disabled={sendingMessage}
            placeholder={t('supplierChat.typeMessagePlaceholder')}
          />
        </div>
      </div>
    );
  }

  // ── Mobile (rendered as component inside SuppliersChat OR standalone route) ──
  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      {/* Fixed top header */}
      <header className="bg-white px-4 py-3 flex items-center justify-between shadow-sm flex-shrink-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={handleBack}><ArrowLeft className="w-6 h-6" /></button>
          <h1 className="text-xl font-medium">{supplier.name}</h1>
        </div>
        <button
          onClick={() => navigate('/restaurant/chat_screens/supplier-order-history')}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <History className="w-6 h-6 text-gray-600" />
        </button>
      </header>

      {/* Scrollable messages — fills all space between header and bottom bar */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map(message => {
          if (message.attachment?.type === 'order' && message.attachment.order) {
            return (
              <div key={message.id} className="flex justify-end">
                <div>
                  <OrderMessageCard
                    order={message.attachment.order}
                    onViewDetails={() => {
                      setSelectedOrder(message.attachment!.order!);
                      setShowOrderDetails(true);
                    }}
                  />
                  <p className="text-[10px] text-[#9CA3AF] text-right mt-1 pr-1">{message.timestamp}</p>
                </div>
              </div>
            );
          }
          return (
            <Message
              key={message.id}
              id={message.id}
              isSender={message.sender.name === t('supplierChat.you')}
              text={message.text}
              sender={message.sender}
              timestamp={message.timestamp}
              status={message.status}
              attachment={message.attachment}
              replyTo={message.replyTo}
              onViewDetails={() => {}}
              onSwipeReply={handleSwipeReply}
            />
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Fixed bottom bar — sits above navigation */}
      <div className="bg-white border-t border-[#F3F4F6] flex-shrink-0 z-10">
        <div className="bg-blue-600 px-4 py-3 flex items-center justify-between">
          <button onClick={handleNewOrderClick} className="text-white font-medium text-sm">
            {t('supplierChat.buttons.startNewOrder')}
          </button>
          <button
            onClick={() => navigate(`/orders/guide?supplierId=${supplierId}`)}
            className="text-white font-medium text-sm"
          >
            Order guide
          </button>
        </div>
        <ChatInputBar
          value={newMessage}
          onChange={setNewMessage}
          onSend={() => handleSendMessage(newMessage)}
          onMediaReady={handleMediaReady}
          replyTo={replyTo}
          onClearReply={clearReply}
          uploading={uploading}
          recording={recording}
          onStartRecording={startRecording}
          onStopRecording={stopRecording}
          onCancelRecording={cancelRecording}
          onPickPhoto={pickPhoto}
          onPickDocument={pickDocument}
          disabled={sendingMessage}
          placeholder={t('supplierChat.typeMessagePlaceholder')}
        />
      </div>
    </div>
  );
}