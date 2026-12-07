import { useState, useEffect } from 'react';
import { ArrowLeft, MoreVertical, Calendar, Info, FileText, Trash2, Minus, Plus, AlignLeft, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format, parse } from 'date-fns';
import { fr, enUS } from 'date-fns/locale';
import CalendarOverlay from '../../../components/Calendar';
import { supabase } from '../../../lib/supabase/client';
import { WhatsAppService } from '../../../lib/services/whatsapp';
import { OrderWhatsAppService, OrderWhatsappPayload } from '../../../lib/services/orderWhatsapp';
import { useSupplier } from '../../../lib/context/SupplierContext';
import { useCart } from '@/lib/context/CartContext';
import { OrderService } from '../../../lib/services/orders';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Alert from '../../../components/ui/Alert';
import Spinner from '../../../components/ui/Spinner';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { tvaCategoriesService } from '../../../lib/services/tvaCategories';
import { Tables } from '../../../types/supabase';
import { UNITS_T } from '../../../lib/utils/constants';

type TvaCategory = Tables<'tva_categories'>;
type Product = Tables<'items'>;

interface DeliveryTimeSlot { date: string; time: string; }

interface Supplier {
    id: string;
    name: string;
    is_internal: boolean;
    preferred_contact: 'whatsapp' | 'email' | 'phone' | 'sms';
    contact_email?: string;
    contact_phone?: string;
    status: string;
}

interface VatInfo {
    [key: string]: { name: string; amount: number; rate: number; };
}

interface LocalCartItem {
    product: Product;
    quantity: number;
}

/** Detect whether this page is running inside an iframe */
const isEmbedded = (): boolean => {
    try { return window.self !== window.top; } catch { return true; }
};

export default function SendOrder() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const { activeBusiness } = useBusiness();
    const { currency } = useSelectedCurrency();
    const { currentSupplierId, supplierName } = useSupplier();
    const { items: cartItems, totalItems, clearCart } = useCart();
    const locale = i18n.language === 'fr' ? fr : enUS;

    const [showCalendar, setShowCalendar] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<DeliveryTimeSlot>({
        date: format(new Date(), 'EEEE, MMMM d, yyyy', { locale }),
        time: '10:00 AM - 10:30 AM',
    });
    const [note, setNote] = useState('');
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [supplier, setSupplier] = useState<Supplier | null>(null);
    const [isInitialLoad, setIsInitialLoad] = useState(true);
    const [orderCreated, setOrderCreated] = useState(false);
    const [vatInfo, setVatInfo] = useState<VatInfo>({});
    const [total, setTotal] = useState(0);
    const [subtotal, setSubtotal] = useState(0);
    const [tvaCategories, setTvaCategories] = useState<TvaCategory[]>([]);
    const [detailedCartItems, setDetailedCartItems] = useState<LocalCartItem[]>([]);

    // ── Translate any unit id → current language label ───────────────────────
    const translateUnit = (unit: string): string => {
        const normalised = unit === 'KEG_UNIT_ID' ? 'Keg' : unit;
        const found = UNITS_T.find(u => u.id === normalised);
        return found ? t(found.tKey, { defaultValue: normalised }) : normalised;
    };

    // Guard: leave if cart is empty on first render
    useEffect(() => {
        if (isInitialLoad) {
            if (totalItems === 0) navigate(-1);
            setIsInitialLoad(false);
        }
    }, [isInitialLoad, totalItems, navigate]);

    // Fetch supplier + full product data
    useEffect(() => {
        const fetchInitialData = async () => {
            if (!activeBusiness) return;
            try {
                setInitialLoading(true);
                setError(null);
                const supplierId = currentSupplierId;
                if (!supplierId) {
                    setError(t('sendOrder.errors.noSupplierSelected'));
                    setInitialLoading(false);
                    return;
                }

                const [supplierData, tvaData, productsData] = await Promise.all([
                    supabase.from('suppliers').select('*')
                        .or(`is_internal.eq.true,business_id.eq.${activeBusiness.id}`)
                        .eq('id', supplierId).eq('status', 'active').single(),
                    tvaCategoriesService.getTvaCategories(activeBusiness.id),
                    supabase.from('items').select('*').in('id', cartItems.map(i => i.product.id)),
                ]);

                if (supplierData.error) {
                    setError(supplierData.error.code === 'PGRST116'
                        ? t('sendOrder.errors.supplierNotFound')
                        : `${t('sendOrder.errors.loadSupplierFailed')}: ${supplierData.error.message}`);
                    setInitialLoading(false);
                    return;
                }
                if (productsData.error) {
                    setError(`${t('sendOrder.errors.fetchItemFailed')}: ${productsData.error.message}`);
                    setInitialLoading(false);
                    return;
                }

                const detailedItems: LocalCartItem[] = cartItems.map(cartItem => ({
                    quantity: cartItem.quantity,
                    product: productsData.data.find(p => p.id === cartItem.product.id) || cartItem.product,
                }));

                setDetailedCartItems(detailedItems);
                setSupplier(supplierData.data);
                setTvaCategories(tvaData || []);

                if (!supplierData.data.is_internal) {
                    await WhatsAppService.getSupplierPreferences(activeBusiness.id, supplierData.data.id);
                }
                setInitialLoading(false);
            } catch (err) {
                console.error('Error fetching initial data:', err);
                setError(t('sendOrder.errors.unexpected'));
                setInitialLoading(false);
            }
        };
        fetchInitialData();
    }, [currentSupplierId, activeBusiness, t, cartItems]);

    // Recalculate totals whenever local items change
    useEffect(() => {
        let runningSubtotal = 0;
        const runningVatInfo: VatInfo = {};
        detailedCartItems.forEach(item => {
            const price    = typeof item.product.price === 'number' ? item.product.price : 0;
            const quantity = typeof item.quantity === 'number' ? item.quantity : 0;
            const tvaRate  = typeof item.product.tva === 'number' ? item.product.tva : 0;
            const itemTotal = price * quantity;
            runningSubtotal += itemTotal;
            if (tvaRate > 0) {
                const tvaCategory = tvaCategories.find(tc => tc.rate === tvaRate);
                const key = tvaCategory ? `${tvaCategory.name} (${tvaRate}%)` : `TVA (${tvaRate}%)`;
                if (!runningVatInfo[key]) {
                    runningVatInfo[key] = {
                        name: tvaCategory ? tvaCategory.name : `TVA ${tvaRate}%`,
                        amount: 0,
                        rate: tvaRate,
                    };
                }
                runningVatInfo[key].amount += itemTotal * (tvaRate / 100);
            }
        });
        const totalVat = Object.values(runningVatInfo).reduce((acc, cur) => acc + cur.amount, 0);
        setSubtotal(runningSubtotal);
        setVatInfo(runningVatInfo);
        setTotal(runningSubtotal + totalVat);
    }, [detailedCartItems, tvaCategories]);

    // ── Quantity & delete helpers ─────────────────────────────────────────────
    const updateQuantity = (index: number, delta: number) => {
        setDetailedCartItems(prev => {
            const updated = [...prev];
            const newQty = (updated[index].quantity ?? 1) + delta;
            if (newQty < 1) return prev;
            updated[index] = { ...updated[index], quantity: newQty };
            return updated;
        });
    };

    const deleteItem = (index: number) => {
        setDetailedCartItems(prev => prev.filter((_, i) => i !== index));
    };

    const isExternalSupplier = supplier !== null && supplier.is_internal === false;

    // ── Build TVA summary string for {{7}} ───────────────────────────────────
    const buildTvaSummary = (): string => {
        const entries = Object.values(vatInfo);
        if (entries.length === 0) return '';
        return entries
            .map(v => `${v.name} ${v.rate}%: ${formatPrice(v.amount, currency)}`)
            .join('\n');
    };

    const generateOrderMessage = () => {
        const items = detailedCartItems
            .map(item => `${item.product.name} - ${item.quantity} ${translateUnit(item.product.unit)} - ${formatPrice(item.product.price * item.quantity, currency)}`)
            .join('\n');
        const vatDetails = Object.entries(vatInfo)
            .map(([, v]) => `${v.name}: ${formatPrice(v.amount, currency)}`)
            .join('\n');
        return `${t('sendOrder.orderMessage.title')}\n\n${t('sendOrder.orderMessage.delivery')}: ${selectedSlot.date} ${selectedSlot.time}\n\n${t('sendOrder.orderMessage.items')}:\n${items}\n\n${t('sendOrder.orderMessage.subtotal')}: ${formatPrice(subtotal, currency)}\n${vatDetails}\n${t('sendOrder.orderMessage.total')}: ${formatPrice(total, currency)}\n\n${note ? `${t('sendOrder.orderMessage.note')}: ${note}\n\n` : ''}${t('sendOrder.orderMessage.confirmation')}`;
    };

    const validateOrderData = () => {
        if (!supplier) { setError(t('sendOrder.errors.noSupplierSelected')); return false; }
        if (detailedCartItems.length === 0) { setError(t('sendOrder.errors.noItemsInCart')); return false; }
        if (!selectedSlot.date || !selectedSlot.time) { setError(t('sendOrder.errors.noDeliveryTime')); return false; }
        return true;
    };

    const navigateAfterOrder = () => {
        const catalogPath = `/restaurant/chat_screens/suppliers-category`;
        if (isEmbedded()) {
            window.parent.postMessage(
                { type: 'NAVIGATE', path: catalogPath, supplierId: supplier?.id },
                '*'
            );
        } else {
            navigate(catalogPath, { state: { supplierId: supplier?.id } });
        }
    };

    // ── SUBMIT ────────────────────────────────────────────────────────────────
    const handleSubmitOrder = async () => {
        if (!validateOrderData() || !activeBusiness) return;
        try {
            setLoading(true);
            setError(null);
            setOrderCreated(false);

            const totalVat = Object.values(vatInfo).reduce((acc, cur) => acc + cur.amount, 0);

            const parsedDeliveryDate = parse(selectedSlot.date, 'EEEE, MMMM d, yyyy', new Date(), { locale });
            const deliveryDate = new Date(
                parsedDeliveryDate.getFullYear(),
                parsedDeliveryDate.getMonth(),
                parsedDeliveryDate.getDate(),
                12, 0, 0
            );

            const order = await OrderService.createOrder(
                activeBusiness.id,
                supplier!.id,
                {
                    deliveryDate: deliveryDate.toISOString(),
                    deliveryTime: selectedSlot.time,
                    items: detailedCartItems.map(item => ({
                        productId:   item.product.id,
                        quantity:    item.quantity,
                        unitPrice:   item.product.price,
                        product_tva: item.product.tva,
                    })),
                    subtotal, vat: totalVat, total, note,
                }
            );

            // ── External supplier → WhatsApp ──────────────────────────────────
            if (isExternalSupplier && supplier!.contact_phone) {

                const tvaSummary  = buildTvaSummary();
                const hasExtras   = totalVat > 0 || note.trim().length > 0;
                const templateName: 'nouvelle_commande' | 'nouvelle_commande_tva' =
                    hasExtras ? 'nouvelle_commande_tva' : 'nouvelle_commande';

                const orderDataForWhatsapp = {
                    business_id:   activeBusiness.id,
                    supplier_id:   supplier!.id,
                    business_name: activeBusiness.name || t('sendOrder.yourRestaurant'),
                    supplier_name: supplier!.name,
                    items: detailedCartItems.map(item => ({
                        product_name: item.product.name,
                        quantity:     item.quantity,
                        unit:         translateUnit(item.product.unit),
                        unit_price:   item.product.price,
                        total_price:  item.product.price * item.quantity,
                    })),
                    subtotal,
                    total_vat:   totalVat,
                    tva_summary: tvaSummary,
                    note:        note.trim(),
                    total,
                    delivery_date: format(deliveryDate, 'yyyy-MM-dd'),
                    delivery_time: selectedSlot.time,
                };

                const whatsappPayload: OrderWhatsappPayload = {
                    order_id:                order.id,
                    supplier_phone:          supplier!.contact_phone,
                    use_interactive_buttons: true,
                    currency,
                    template_name:           templateName,
                    order_data:              orderDataForWhatsapp,
                };

                await OrderWhatsAppService.sendOrderTemplate(whatsappPayload);

                await supabase.from('external_message_logs').insert({
                    business_id: activeBusiness.id,
                    supplier_id: supplier!.id,
                    order_id:    order.id,
                    direction:   'outbound',
                    channel:     'internal',
                    status:      'sent',
                    metadata:    { ui_representation: 'OrderMessageCard' },
                });

            // ── Internal supplier with email ──────────────────────────────────
            } else if (!isExternalSupplier && supplier!.preferred_contact === 'email' && supplier!.contact_email) {
                const message = generateOrderMessage();
                window.location.href = `mailto:${supplier!.contact_email}?subject=${t('sendOrder.newOrder')}&body=${encodeURIComponent(message)}`;
            }

            setOrderCreated(true);
            clearCart();
            setTimeout(() => navigateAfterOrder(), 1500);

        } catch (err: any) {
            console.error('Error submitting order:', err);
            setError(err.message || t('sendOrder.errors.submitFailed'));
        } finally {
            setLoading(false);
        }
    };

    const handleSelectTimeSlot = (slot: DeliveryTimeSlot) => {
        setSelectedSlot(slot);
        setShowCalendar(false);
    };

    const getParsedDate = () => {
        try {
            return parse(selectedSlot.date, 'EEEE, MMMM d, yyyy', new Date(), { locale });
        } catch {
            return new Date();
        }
    };
    const parsedDate  = getParsedDate();
    const dayName     = format(parsedDate, 'EEEE', { locale });
    const dateDisplay = format(parsedDate, 'MMM d, yyyy', { locale });

    // ── Loading / error states ────────────────────────────────────────────────
    if (initialLoading) return (
        <div className="min-h-screen bg-[#F2F2F2] flex items-center justify-center">
            <Spinner size="lg" color="primary" />
        </div>
    );

    if (error && !orderCreated) return (
        <div className="min-h-screen bg-[#F2F2F2] p-4">
            <Alert variant="error" className="mb-4">{error}</Alert>
            <button
                onClick={() => navigate(-1)}
                className="w-full bg-gray-100 text-gray-800 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors"
            >
                {t('sendOrder.goBack')}
            </button>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#F2F2F2] flex flex-col">

            {/* ── Header ── */}
            <header className="sticky top-0 z-20 bg-white px-4 py-3 flex items-center justify-between shadow-sm">
                <button onClick={() => navigate(-1)} className="text-[#111827] p-1 -ml-1">
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="text-[16px] font-semibold text-[#111827]">
                    {t('sendOrder.reviewOrder', 'Review Order')}
                </h1>
                <button className="text-[#6B7280] p-1 -mr-1">
                    <MoreVertical className="w-5 h-5" />
                </button>
            </header>

            {/* ── Scrollable body ── */}
            <div className="flex-1 overflow-y-auto pb-32">

                {orderCreated && (
                    <div className="mx-4 mt-4">
                        <Alert variant="success">{t('sendOrder.orderCreatedSuccess')}</Alert>
                    </div>
                )}
                {error && orderCreated && (
                    <div className="mx-4 mt-4">
                        <Alert variant="error">{error}</Alert>
                    </div>
                )}

                {/* Delivery Date */}
                <section className="mx-4 mt-4 bg-white rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-bold tracking-widest text-[#9CA3AF] uppercase">
                            {t('sendOrder.deliveryDate', 'Delivery Date')}
                        </span>
                        <Calendar className="w-4 h-4 text-[#9CA3AF]" />
                    </div>
                    <div className="flex items-stretch gap-3">
                        <button
                            onClick={() => setShowCalendar(true)}
                            className="bg-[#DCFCE7] rounded-xl px-4 py-3 text-left min-w-[130px] active:scale-95 transition-transform"
                        >
                            <div className="text-[13px] font-semibold text-[#16A34A] capitalize">{dayName}</div>
                            <div className="text-[15px] font-bold text-[#111827] mt-0.5">{dateDisplay}</div>
                        </button>
                        <button
                            onClick={() => setShowCalendar(true)}
                            className="flex-1 border border-[#E5E7EB] rounded-xl px-4 py-3 text-[14px] font-medium text-[#374151] text-center hover:bg-gray-50 active:bg-gray-100 transition-colors"
                        >
                            {t('sendOrder.changeDate', 'Modifier la date')}
                        </button>
                    </div>
                    <div className="mt-2 text-[12px] text-[#9CA3AF]">{selectedSlot.time}</div>
                </section>

                {/* Order Items */}
                <section className="mx-4 mt-5">
                    <span className="text-[11px] font-bold tracking-widest text-[#9CA3AF] uppercase px-1">
                        {t('sendOrder.orderItems', 'Order Items')}
                    </span>
                    <div className="mt-2 space-y-3">
                        {detailedCartItems.length === 0 ? (
                            <div className="bg-white rounded-2xl p-6 text-center text-gray-400 text-[14px] shadow-sm">
                                {t('sendOrder.noItems', 'No items in cart')}
                            </div>
                        ) : (
                            detailedCartItems.map((item, index) => (
                                <div
                                    key={`${item.product.id}-${index}`}
                                    className="bg-white rounded-2xl p-4 flex items-center gap-3 shadow-sm"
                                >
                                    <div className="w-[64px] h-[64px] rounded-xl overflow-hidden bg-[#F3F4F6] flex-shrink-0">
                                        {item.product.image_url ? (
                                            <img
                                                src={item.product.image_url}
                                                alt={item.product.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center">
                                                <svg className="w-8 h-8 text-[#D1D5DB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                                        d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                                </svg>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-1">
                                            <div className="min-w-0">
                                                <div className="text-[14px] font-semibold text-[#111827] truncate">
                                                    {item.product.name}
                                                </div>
                                                {/* ── FIXED: translated unit ── */}
                                                <div className="text-[12px] text-[#9CA3AF] mt-0.5">
                                                    {item.quantity} {translateUnit(item.product.unit)}
                                                </div>
                                                <div className="text-[14px] font-bold text-[#16A34A] mt-1">
                                                    {formatPrice(item.product.price * item.quantity, currency)}
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => deleteItem(index)}
                                                className="p-1.5 text-[#EF4444] hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 mt-0.5"
                                                aria-label={t('sendOrder.deleteItem', 'Delete item')}
                                            >
                                                <Trash2 className="w-[18px] h-[18px]" />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-3 mt-2">
                                            <button
                                                onClick={() => updateQuantity(index, -1)}
                                                disabled={item.quantity <= 1}
                                                className="w-8 h-8 flex items-center justify-center border border-[#E5E7EB] rounded-full text-[#374151] hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                            >
                                                <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <span className="text-[15px] font-bold text-[#111827] min-w-[28px] text-center tabular-nums">
                                                {String(item.quantity).padStart(2, '0')}
                                            </span>
                                            <button
                                                onClick={() => updateQuantity(index, 1)}
                                                className="w-8 h-8 flex items-center justify-center bg-[#16A34A] rounded-full text-white hover:bg-[#15803D] active:scale-95 transition-all"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* WhatsApp notice (external suppliers only) */}
                {isExternalSupplier && (
                    <section className="mx-4 mt-4 bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl p-4 relative overflow-hidden shadow-sm">
                        <div className="absolute right-2 top-2 opacity-[0.08]">
                            <FileText className="w-16 h-16 text-[#16A34A]" />
                        </div>
                        <div className="flex items-center gap-1.5 mb-2">
                            <Info className="w-4 h-4 text-[#16A34A]" />
                            <span className="text-[11px] font-bold tracking-widest text-[#16A34A] uppercase">
                                {t('sendOrder.whatsapp.title', 'Direct Order')}
                            </span>
                        </div>
                        <p className="text-[13px] text-[#166534] leading-relaxed">
                            {t('sendOrder.whatsapp.description', 'Votre commande sera envoyée directement via WhatsApp. Le fournisseur recevra une liste détaillée interactive.')}
                        </p>
                        <div className="flex gap-2 mt-3">
                            <button className="bg-[#16A34A] text-white text-[11px] font-bold px-3 py-2 rounded-lg uppercase tracking-wider">
                                {t('sendOrder.previewLink', 'Preview Link')}
                            </button>
                            <button className="border border-[#16A34A] text-[#16A34A] text-[11px] font-bold px-3 py-2 rounded-lg uppercase tracking-wider">
                                {t('sendOrder.details', 'Details')}
                            </button>
                        </div>
                    </section>
                )}

                {/* Note */}
                <section className="mx-4 mt-4 bg-white rounded-2xl p-4 shadow-sm">
                    <div className="text-[11px] font-bold tracking-widest text-[#9CA3AF] uppercase mb-3">
                        {t('sendOrder.note', 'Ajouter votre note')}
                    </div>
                    <div className="relative">
                        <textarea
                            placeholder={t('sendOrder.notePlaceholder', 'Ex: Livraison avant midi, laisser à la réception...')}
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-4 py-3 pr-10 text-[14px] text-[#111827] placeholder-[#9CA3AF] resize-none outline-none min-h-[80px] focus:border-[#16A34A] focus:ring-1 focus:ring-[#16A34A] transition-colors"
                            rows={3}
                        />
                        <AlignLeft className="absolute right-3 bottom-3 w-4 h-4 text-[#9CA3AF] pointer-events-none" />
                    </div>
                </section>

                {/* Totals */}
                <section className="mx-4 mt-4 bg-white rounded-2xl p-4 shadow-sm">
                    <div className="flex justify-between items-center py-1.5">
                        <span className="text-[14px] text-[#6B7280]">{t('sendOrder.subtotal', 'Sub-total')}</span>
                        <span className="text-[14px] font-medium text-[#111827]">{formatPrice(subtotal, currency)}</span>
                    </div>
                    {Object.entries(vatInfo).map(([key, value]) => (
                        <div key={key} className="flex justify-between items-center py-1.5 border-t border-[#F3F4F6]">
                            <span className="text-[14px] text-[#6B7280]">
                                TVA ({value.name} {value.rate}%)
                            </span>
                            <span className="text-[14px] text-[#111827]">{formatPrice(value.amount, currency)}</span>
                        </div>
                    ))}
                    <div className="border-t border-[#E5E7EB] mt-3 pt-3">
                        <div className="text-[11px] font-bold tracking-widest text-[#9CA3AF] uppercase mb-2">
                            {t('sendOrder.totalToPay', 'Total à payer')}
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-[28px] font-bold text-[#111827] tracking-tight">
                                {formatPrice(total, currency)}
                            </span>
                            <span className="bg-[#DCFCE7] text-[#16A34A] text-[10px] font-bold px-2.5 py-1.5 rounded-full uppercase tracking-wide">
                                {t('sendOrder.invoicedOnDelivery', 'Invoiced on delivery')}
                            </span>
                        </div>
                    </div>
                </section>

            </div>

            {/* Fixed bottom CTA */}
            <div className="fixed bottom-0 left-0 right-0 px-4 py-3 bg-white border-t border-[#E5E7EB]">
                <button
                    onClick={handleSubmitOrder}
                    disabled={loading || !supplier || detailedCartItems.length === 0 || !selectedSlot.date || !selectedSlot.time}
                    className="w-full h-[54px] bg-[#16A34A] rounded-2xl text-white font-bold text-[16px] disabled:bg-[#9CA3AF] disabled:cursor-not-allowed flex items-center justify-center gap-3 transition-colors hover:bg-[#15803D] active:scale-[0.99]"
                >
                    {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <>
                            <Send className="w-5 h-5" />
                            {t('sendOrder.tapToOrder', 'Passer la commande')}
                        </>
                    )}
                </button>
            </div>

            {/* Calendar overlay */}
            <CalendarOverlay
                isOpen={showCalendar}
                onClose={() => setShowCalendar(false)}
                onSelect={handleSelectTimeSlot}
            />
        </div>
    );
}