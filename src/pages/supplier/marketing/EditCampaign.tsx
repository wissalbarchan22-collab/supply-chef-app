import { useEffect, useState, useRef } from 'react';
import { useNavigation } from '../../../context/NavigationContext';
import { useNavigate, useParams } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import { useSelector } from 'react-redux';
import ScheduleTimeOverlay from '../../../components/marketing/ScheduleTimeOverlay';
import DeadlineOverlay from '../../../components/marketing/DeadlineOverlay';
import { ImageService } from '../../../lib/services/images';
import { useSupabaseAuth } from '../../../hooks/useSupabaseAuth';
import Spinner from '../../../components/ui/Spinner';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { MarketingService } from '../../../lib/services/marketing';
import { Campaign } from '../../../lib/types';
import { RootState } from '../../../store';
import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const EMOJI_OPTIONS     = ["🔥", "⚡", "🎯", "💎", "🚀", "🎁", "⭐", "🏷️"];
const MSG_EMOJI_OPTIONS = ["✨", "💥", "🎉", "💫", "🌟", "🔔", "👑", "💡"];

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

interface Props {
  embedded?:   boolean;
  campaignId?: string;
  onClose?:    () => void;
  onNext?:     (campaignData: Partial<Campaign>, campaignId: string) => void;
}

const EditCampaign = ({
  embedded = false,
  campaignId: propCampaignId,
  onClose,
  onNext,
}: Props = {}) => {
  const { t } = useTranslation();
  const { setShowNavigation } = useNavigation();
  const navigate              = useNavigate();
  const { id: paramId }       = useParams<{ id: string }>();
  const { user }              = useSupabaseAuth();
  const { activeBusiness }    = useBusiness();

  const id = propCampaignId ?? paramId;

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const [isLoading,  setIsLoading]  = useState(true);
  const [isSaving,   setIsSaving]   = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isDeadlineOpen, setIsDeadlineOpen] = useState(false);
  const [startDate,  setStartDate]  = useState(new Date());
  const [endDate,    setEndDate]    = useState(addDays(new Date(), 7));
  const [titleEmoji, setTitleEmoji] = useState('🔥');
  const [msgEmoji,   setMsgEmoji]   = useState('✨');
  const [title,      setTitle]      = useState('');
  const [message,    setMessage]    = useState('');
  const [discountType,  setDiscountType]  = useState<'percentage' | 'saving'>('percentage');
  const [discountValue, setDiscountValue] = useState('20');
  const [savingValue,   setSavingValue]   = useState('10.00');
  const [imagePreview,  setImagePreview]  = useState<string | null>(null);
  const [imageUrl,      setImageUrl]      = useState<string | null>(null);
  const [isUploading,   setIsUploading]   = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showTitleEmojis, setShowTitleEmojis] = useState(false);
  const [showMsgEmojis,   setShowMsgEmojis]   = useState(false);

  useEffect(() => {
    if (embedded) return;
    setShowNavigation(false);
    return () => { setShowNavigation(true); };
  }, [setShowNavigation, embedded]);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const campaign: Campaign = await MarketingService.getCampaignById(id);

        const titleParts  = campaign.title?.split(' ') ?? [];
        const firstEmoji  = EMOJI_OPTIONS.find(e => titleParts[0] === e);
        if (firstEmoji) { setTitleEmoji(firstEmoji); setTitle(titleParts.slice(1).join(' ')); }
        else setTitle(campaign.title ?? '');

        const msgParts      = campaign.message?.split(' ') ?? [];
        const firstMsgEmoji = MSG_EMOJI_OPTIONS.find(e => msgParts[0] === e);
        if (firstMsgEmoji) { setMsgEmoji(firstMsgEmoji); setMessage(msgParts.slice(1).join(' ')); }
        else setMessage(campaign.message ?? '');

        setDiscountType(campaign.discount_type ?? 'percentage');
        if (campaign.discount_type === 'saving') setSavingValue(String(campaign.discount_value ?? 10));
        else setDiscountValue(String(campaign.discount_value ?? 20));

        if (campaign.start_date) setStartDate(new Date(campaign.start_date));
        if (campaign.end_date)   setEndDate(new Date(campaign.end_date));
        if (campaign.image_url)  { setImagePreview(campaign.image_url); setImageUrl(campaign.image_url); }
      } catch (e) {
        console.error('Load campaign error:', e);
        setError(t('editCampaign.error.failedToLoad'));
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id, t]);

  const handleSave = async () => {
    if (!id) {
      alert(t('editCampaign.error.campaignIdMissing'));
      return;
    }
    if (!activeBusiness?.id) {
      alert(t('editCampaign.error.noActiveBusiness'));
      return;
    }
    if (!title.trim()) {
      alert(t('editCampaign.error.noTitle'));
      return;
    }

    const rawDiscount    = discountType === 'percentage' ? discountValue : savingValue;
    const parsedDiscount = parseFloat(rawDiscount);
    if (isNaN(parsedDiscount)) {
      alert(t('editCampaign.error.invalidDiscount'));
      return;
    }

    setIsSaving(true);
    try {
      const updates: Partial<Campaign> = {
        title:          `${titleEmoji} ${title}`,
        message:        message ? `${msgEmoji} ${message}` : '',
        image_url:      imageUrl,
        discount_type:  discountType,
        discount_value: parsedDiscount,
        start_date:     startDate.toISOString(),
        end_date:       endDate.toISOString(),
      };

      await MarketingService.updateCampaign(id, updates);

      if (embedded && onNext) {
        onNext(updates, id);
      } else {
        navigate('/supplier/select-product', {
          state: { campaignData: updates, campaignId: id },
        });
      }
    } catch (err) {
      console.error('updateCampaign failed:', err);
      alert(`${t('editCampaign.error.saveFailed')}\n\n${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
      try {
        setIsUploading(true);
        const url = await ImageService.uploadImage(file, user.id, user.id, 'Campaigns');
        setImageUrl(url);
      } catch (err) {
        console.error('Image upload error:', err);
        alert(t('editCampaign.error.imageUploadFailed'));
      } finally {
        setIsUploading(false);
      }
    }
  };

  if (isLoading) return (
    <div className={`flex items-center justify-center ${embedded ? 'h-full' : 'min-h-screen'}`}>
      <Spinner />
    </div>
  );
  if (error) return <div className="text-center py-10 text-red-500">{error}</div>;

  return (
    <div className={`bg-white font-sans ${embedded ? 'flex flex-col h-full' : 'min-h-screen'}`}>

      {/* Header */}
      <div className={`p-4 border-b border-gray-200 ${embedded ? 'flex-shrink-0' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={handleBack} className="p-1 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-900" />
            </button>
            <div>
              <h1 className={`font-bold text-gray-900 ${embedded ? 'text-base' : 'text-xl'}`}>
                {t('editCampaign.title')}
              </h1>
              <p className="text-sm text-gray-500">{t('editCampaign.subtitle')}</p>
            </div>
          </div>
          {embedded && onClose && (
            <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
              <X className="w-5 h-5 text-gray-400" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className={`${embedded ? 'flex-1 overflow-y-auto' : ''} p-4 pb-24`}>

        {/* Image upload */}
        <div className="mb-6">
          <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
            {t('newCampaign.campaignImage')}
          </label>
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center bg-gray-50 cursor-pointer relative min-h-[140px] flex items-center justify-center overflow-hidden"
          >
            {isUploading && (
              <div className="absolute inset-0 bg-white bg-opacity-70 z-10 flex items-center justify-center">
                <Spinner className="w-8 h-8 text-green-600" />
              </div>
            )}
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="w-full h-full object-cover max-h-[200px] rounded-md" />
            ) : (
              <div className="flex flex-col items-center p-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24"
                  fill="none" stroke="#A0AEC0" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
                <p className="mt-2 text-gray-400 text-sm">{t('editCampaign.clickToChangeImage')}</p>
              </div>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
          </div>
        </div>

        <div className="space-y-5">

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.titleLabel')}
            </label>
            <div className="relative border border-gray-300 rounded-md flex items-center focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
              <button
                type="button"
                className="p-3 text-lg border-r border-gray-300 bg-gray-50 rounded-l-md hover:bg-gray-100"
                onClick={() => { setShowTitleEmojis(!showTitleEmojis); setShowMsgEmojis(false); }}
              >
                {titleEmoji}
              </button>
              {showTitleEmojis && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-300 rounded-lg shadow-lg p-2 flex flex-wrap gap-1 w-60">
                  {EMOJI_OPTIONS.map(e => (
                    <span key={e} className="p-2 text-lg rounded-md cursor-pointer hover:bg-gray-100"
                      onClick={() => { setTitleEmoji(e); setShowTitleEmojis(false); }}>
                      {e}
                    </span>
                  ))}
                </div>
              )}
              <input
                type="text"
                placeholder={t('editCampaign.titlePlaceholder')}
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 focus:outline-none bg-transparent text-gray-900"
              />
            </div>
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.messageLabel')}
            </label>
            <div className="relative border border-gray-300 rounded-md flex items-start focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
              <button
                type="button"
                className="p-3 text-lg border-r border-gray-300 bg-gray-50 rounded-l-md self-stretch flex items-start hover:bg-gray-100"
                onClick={() => { setShowMsgEmojis(!showMsgEmojis); setShowTitleEmojis(false); }}
              >
                {msgEmoji}
              </button>
              {showMsgEmojis && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-300 rounded-lg shadow-lg p-2 flex flex-wrap gap-1 w-60">
                  {MSG_EMOJI_OPTIONS.map(e => (
                    <span key={e} className="p-2 text-lg rounded-md cursor-pointer hover:bg-gray-100"
                      onClick={() => { setMsgEmoji(e); setShowMsgEmojis(false); }}>
                      {e}
                    </span>
                  ))}
                </div>
              )}
              <textarea
                placeholder={t('editCampaign.messagePlaceholder')}
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="w-full px-3 py-2 focus:outline-none bg-transparent text-gray-900 resize-none"
                rows={3}
              />
            </div>
          </div>

          {/* Deadline */}
          <div
            className="relative border border-gray-300 rounded-md px-3 py-2 cursor-pointer focus-within:border-green-600"
            onClick={() => setIsDeadlineOpen(true)}
          >
            <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
              {t('newCampaign.deadlineLabel')}
            </label>
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
                fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <input
                type="text"
                value={format(endDate, 'EEEE, MMMM dd')}
                readOnly
                className="w-full ml-2 focus:outline-none bg-transparent cursor-pointer text-gray-900"
              />
            </div>
          </div>

          <div className="h-px bg-gray-200" />
          <div className="flex items-center text-xs font-semibold uppercase text-green-600 mb-2">
            {t('newCampaign.discountSettings')} <div className="flex-grow h-px bg-green-200 ml-2" />
          </div>

          {/* Discount */}
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.discountType')}
            </label>
            <div className="flex border border-gray-300 rounded-full overflow-hidden mb-3">
              <button
                type="button"
                className={`flex-1 flex items-center justify-center py-2 px-4 text-sm font-medium transition-colors ${discountType === 'percentage' ? 'bg-green-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                onClick={() => setDiscountType('percentage')}
              >
                {t('newCampaign.percentageDiscount')}
              </button>
              <button
                type="button"
                className={`flex-1 flex items-center justify-center py-2 px-4 text-sm font-medium transition-colors ${discountType === 'saving' ? 'bg-green-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                onClick={() => setDiscountType('saving')}
              >
                {currencySymbol} {t('newCampaign.saving')}
              </button>
            </div>

            {discountType === 'percentage' ? (
              <div className="relative border border-gray-300 rounded-md px-3 py-2 focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
                <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
                  {t('newCampaign.discountPercentage')}
                </label>
                <div className="flex items-center">
                  <span className="text-gray-500 font-medium">%</span>
                  <input
                    className="w-full ml-2 focus:outline-none bg-transparent text-gray-900"
                    type="number" min="0" max="100"
                    value={discountValue}
                    onChange={e => setDiscountValue(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="relative border border-gray-300 rounded-md px-3 py-2 focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
                <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
                  {t('newCampaign.customerSaving')}
                </label>
                <div className="flex items-center">
                  <span className="text-gray-500 font-medium">{currencySymbol}</span>
                  <input
                    className="w-full ml-2 focus:outline-none bg-transparent text-gray-900"
                    type="number" min="0"
                    value={savingValue}
                    onChange={e => setSavingValue(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Start date */}
          <div
            className="relative border border-gray-300 rounded-md px-3 py-2 cursor-pointer focus-within:border-green-600"
            onClick={() => setIsScheduleOpen(true)}
          >
            <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
              {t('editCampaign.startDate')}
            </label>
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
                fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <input
                type="text"
                value={format(startDate, 'EEEE, dd/MM/yyyy, hh:mm a')}
                readOnly
                className="w-full ml-2 focus:outline-none bg-transparent cursor-pointer text-gray-900"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={`${embedded
          ? 'mt-6 flex justify-end gap-3'
          : 'fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 flex justify-end gap-4 z-40'
        }`}>
          <button
            onClick={handleBack}
            className="px-6 py-3 rounded-full font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            {t('editCampaign.cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || isUploading}
            className="px-8 py-3 bg-green-600 text-white rounded-full font-semibold hover:bg-green-700 flex items-center disabled:bg-green-400 disabled:cursor-not-allowed"
          >
            {isSaving
              ? <><Spinner className="w-4 h-4 mr-2" />{t('editCampaign.saving')}</>
              : t('editCampaign.next')
            }
          </button>
        </div>
      </div>

      <ScheduleTimeOverlay
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        onSave={(iso) => { const d = new Date(iso); if (!isNaN(d.getTime())) setStartDate(d); }}
      />
      <DeadlineOverlay
        isOpen={isDeadlineOpen}
        onClose={() => setIsDeadlineOpen(false)}
        onSave={(days) => setEndDate(addDays(startDate, days))}
        baseDate={startDate}
      />
    </div>
  );
};

export default EditCampaign;