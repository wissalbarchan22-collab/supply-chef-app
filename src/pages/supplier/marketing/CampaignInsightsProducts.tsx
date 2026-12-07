import { useEffect, useState, useRef } from 'react';
import { useNavigation } from '../../../context/NavigationContext';
import { useNavigate } from 'react-router-dom';
import { format, addDays, isFuture } from 'date-fns';
import { useSelector } from 'react-redux';
import ScheduleTimeOverlay from '../../../components/marketing/ScheduleTimeOverlay';
import DeadlineOverlay from '../../../components/marketing/DeadlineOverlay';
import { ImageService } from '../../../lib/services/images';
import { useSupabaseAuth } from '../../../hooks/useSupabaseAuth';
import Spinner from '../../../components/ui/Spinner';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { Campaign } from '../../../lib/types';
import { RootState } from '../../../store';
import { useTranslation } from 'react-i18next';

const EMOJI_OPTIONS = ["🔥", "⚡", "🎯", "💎", "🚀", "🎁", "⭐", "🏷️"];
const MSG_EMOJI_OPTIONS = ["✨", "💥", "🎉", "💫", "🌟", "🔔", "👑", "💡"];

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

const NewCampaign = () => {
  const { t } = useTranslation();
  const { setShowNavigation } = useNavigation();
  const navigate = useNavigate();
  const { user } = useSupabaseAuth();
  const { activeBusiness } = useBusiness();

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isDeadlineOpen, setIsDeadlineOpen] = useState(false);
  const [startDate, setStartDate]           = useState(new Date());
  const [isScheduled, setIsScheduled]       = useState(false);
  const [titleEmoji, setTitleEmoji]         = useState("🔥");
  const [msgEmoji, setMsgEmoji]             = useState("✨");
  const [title, setTitle]                   = useState('');
  const [message, setMessage]               = useState('');
  const [deadlineDays, setDeadlineDays]     = useState(7);
  const [discountType, setDiscountType]     = useState<'percentage' | 'saving'>('percentage');
  const [discountValue, setDiscountValue]   = useState('20');
  const [savingValue, setSavingValue]       = useState('10.00');
  const [imagePreview, setImagePreview]     = useState<string | null>(null);
  const [imageUrl, setImageUrl]             = useState<string | null>(null);
  const [isUploading, setIsUploading]       = useState(false);
  const fileInputRef                        = useRef<HTMLInputElement>(null);
  const [showTitleEmojis, setShowTitleEmojis] = useState(false);
  const [showMsgEmojis, setShowMsgEmojis]     = useState(false);

  useEffect(() => {
    setShowNavigation(false);
    return () => { setShowNavigation(true); };
  }, [setShowNavigation]);

  const deadlineDate = addDays(startDate, deadlineDays);

  const handleNext = () => {
    if (!activeBusiness?.id) {
      alert(t('newCampaign.error.noActiveBusiness'));
      return;
    }
    if (!title.trim()) {
      alert(t('newCampaign.error.noTitle'));
      return;
    }

    const status = isScheduled && isFuture(startDate) ? 'scheduled' : 'active';
    const campaignData: Omit<Campaign, 'id' | 'created_at' | 'updated_at'> = {
      business_id: activeBusiness.id,
      title: `${titleEmoji} ${title}`,
      message: message ? `${msgEmoji} ${message}` : '',
      image_url: imageUrl,
      discount_type: discountType,
      discount_value: parseFloat(discountType === 'percentage' ? discountValue : savingValue),
      status,
      start_date: startDate.toISOString(),
      end_date: deadlineDate.toISOString(),
    };

    navigate('/supplier/select-product', { state: { campaignData } });
  };

  const handleScheduleSave = (isoString: string) => {
    const parsedDate = new Date(isoString);
    if (isNaN(parsedDate.getTime())) return;
    setStartDate(parsedDate);
    setIsScheduled(true);
  };

  const handleDeadlineSave = (days: number) => { setDeadlineDays(days); };
  const handleImageClick = () => { fileInputRef.current?.click(); };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => { setImagePreview(reader.result as string); };
      reader.readAsDataURL(file);
      try {
        setIsUploading(true);
        const uploadedUrl = await ImageService.uploadImage(file, user.id, user.id, 'Campaigns');
        setImageUrl(uploadedUrl);
      } catch (error) {
        console.error("Error uploading image:", error);
        alert(t('newCampaign.error.imageUploadFailed'));
      } finally {
        setIsUploading(false);
      }
    }
  };

  return (
    <div className="bg-white min-h-screen font-sans">
      <div className="p-4 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate(-1)}>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{t('newCampaign.title')}</h1>
              <p className="text-sm text-gray-500">{t('newCampaign.subtitle')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 pb-24">
        <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
          <div className="bg-green-600 h-1.5 rounded-full" style={{ width: '33%' }}></div>
        </div>

        {/* Upload Image */}
        <div className="mb-6">
          <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
            {t('newCampaign.campaignImage')}
          </label>
          <div
            onClick={handleImageClick}
            className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center bg-gray-50 cursor-pointer relative min-h-[160px] flex items-center justify-center overflow-hidden"
          >
            {isUploading && (
              <div className="absolute inset-0 bg-white bg-opacity-70 z-10 flex items-center justify-center">
                <Spinner className="w-8 h-8 text-green-600" />
              </div>
            )}
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="w-full h-full object-cover max-h-[250px] rounded-md" />
            ) : (
              <div className="flex flex-col items-center justify-center p-8">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#A0AEC0" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                <p className="mt-2 text-gray-400 font-medium text-sm">{t('newCampaign.uploadHint')}</p>
                <p className="text-xs text-gray-400 mt-1">{t('newCampaign.uploadSize')}</p>
              </div>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
          </div>
        </div>

        <div className="space-y-6">
          {/* Title */}
          <div className="field-group">
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.titleLabel')}
            </label>
            <div className="relative border border-gray-300 rounded-md flex items-center focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
              <button type="button" className="p-3 text-lg border-r border-gray-300 bg-gray-50 rounded-l-md hover:bg-gray-100 transition-colors duration-200"
                onClick={() => { setShowTitleEmojis(!showTitleEmojis); setShowMsgEmojis(false); }}>
                {titleEmoji}
              </button>
              {showTitleEmojis && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-300 rounded-lg shadow-lg p-2 flex flex-wrap gap-1 w-60">
                  {EMOJI_OPTIONS.map(e => (
                    <span key={e} className="p-2 text-lg rounded-md cursor-pointer hover:bg-gray-100 transition-colors duration-150"
                      onClick={() => { setTitleEmoji(e); setShowTitleEmojis(false); }}>{e}</span>
                  ))}
                </div>
              )}
              <input type="text" placeholder={t('newCampaign.titlePlaceholder')} value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 focus:outline-none bg-transparent text-gray-900" />
            </div>
          </div>

          {/* Message */}
          <div className="field-group">
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.messageLabel')}
            </label>
            <div className="relative border border-gray-300 rounded-md flex items-start focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
              <button type="button" className="p-3 text-lg border-r border-gray-300 bg-gray-50 rounded-l-md self-stretch flex items-start hover:bg-gray-100 transition-colors duration-200"
                onClick={() => { setShowMsgEmojis(!showMsgEmojis); setShowTitleEmojis(false); }}>
                {msgEmoji}
              </button>
              {showMsgEmojis && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-300 rounded-lg shadow-lg p-2 flex flex-wrap gap-1 w-60">
                  {MSG_EMOJI_OPTIONS.map(e => (
                    <span key={e} className="p-2 text-lg rounded-md cursor-pointer hover:bg-gray-100 transition-colors duration-150"
                      onClick={() => { setMsgEmoji(e); setShowMsgEmojis(false); }}>{e}</span>
                  ))}
                </div>
              )}
              <textarea placeholder={t('newCampaign.messagePlaceholder')} value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 focus:outline-none bg-transparent text-gray-900 resize-none" rows={3} />
            </div>
          </div>

          {/* Deadline */}
          <div className="relative border border-gray-300 rounded-md px-3 py-2 cursor-pointer focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600"
            onClick={() => setIsDeadlineOpen(true)}>
            <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
              {t('newCampaign.deadlineLabel')}
            </label>
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              <input type="text" value={format(deadlineDate, 'EEEE, MMMM dd')} readOnly className="w-full ml-2 focus:outline-none bg-transparent cursor-pointer text-gray-900" />
            </div>
          </div>

          <div className="h-px bg-gray-200 my-6" />

          {/* Discount Section */}
          <div className="flex items-center text-xs font-semibold uppercase text-green-600 mb-4">
            {t('newCampaign.discountSettings')}
            <div className="flex-grow h-px bg-green-200 ml-2"></div>
          </div>

          <div className="field-group">
            <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
              {t('newCampaign.discountType')}
            </label>
            <div className="flex border border-gray-300 rounded-full overflow-hidden mb-3">
              <button type="button"
                className={`flex-1 flex items-center justify-center py-2 px-4 text-sm font-medium transition-colors duration-200 ${discountType === "percentage" ? "bg-green-600 text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`}
                onClick={() => setDiscountType("percentage")}>
                <span>{t('newCampaign.percentageDiscount')}</span>
              </button>
              <button type="button"
                className={`flex-1 flex items-center justify-center py-2 px-4 text-sm font-medium transition-colors duration-200 ${discountType === "saving" ? "bg-green-600 text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`}
                onClick={() => setDiscountType("saving")}>
                <span>{currencySymbol} {t('newCampaign.saving')}</span>
              </button>
            </div>

            {discountType === "percentage" ? (
              <div className="relative border border-gray-300 rounded-md px-3 py-2 focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
                <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
                  {t('newCampaign.discountPercentage')}
                </label>
                <div className="flex items-center">
                  <span className="text-gray-500 font-medium">%</span>
                  <input className="w-full ml-2 focus:outline-none bg-transparent text-gray-900" type="number" min="0" max="100" placeholder="e.g. 20" value={discountValue} onChange={e => setDiscountValue(e.target.value)} />
                </div>
              </div>
            ) : (
              <div className="relative border border-gray-300 rounded-md px-3 py-2 focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600">
                <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
                  {t('newCampaign.customerSaving')}
                </label>
                <div className="flex items-center">
                  <span className="text-gray-500 font-medium">{currencySymbol}</span>
                  <input className="w-full ml-2 focus:outline-none bg-transparent text-gray-900" type="number" min="0" placeholder="e.g. 15.00" value={savingValue} onChange={e => setSavingValue(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          <div className="relative border border-gray-300 rounded-md px-3 py-2 cursor-pointer focus-within:border-green-600 focus-within:ring-1 focus-within:ring-green-600"
            onClick={() => setIsScheduleOpen(true)}>
            <label className="absolute -top-2.5 left-2.5 bg-white px-1 text-xs text-gray-500 font-medium">
              {t('newCampaign.scheduleLabel')} <span className="text-gray-400">({t('newCampaign.scheduleOptional')})</span>
            </label>
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              <input type="text" value={format(startDate, 'EEEE, dd/MM/yyyy, hh:mm a')} readOnly className="w-full ml-2 focus:outline-none bg-transparent cursor-pointer text-gray-900" />
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 flex justify-end gap-4 z-40">
          <button onClick={() => navigate(-1)} className="px-8 py-3 rounded-full font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors duration-200">
            {t('newCampaign.cancel')}
          </button>
          <button onClick={handleNext}
            className="px-8 py-3 bg-green-600 text-white rounded-full font-semibold hover:bg-green-700 transition-colors duration-200 flex items-center justify-center disabled:bg-green-400 disabled:cursor-not-allowed"
            disabled={isUploading}>
            {isUploading ? <Spinner className="w-5 h-5 mr-2" /> : null}
            {isUploading ? t('newCampaign.uploading') : t('newCampaign.next')}
          </button>
        </div>
      </div>

      <ScheduleTimeOverlay isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)} onSave={handleScheduleSave} />
      <DeadlineOverlay isOpen={isDeadlineOpen} onClose={() => setIsDeadlineOpen(false)} onSave={handleDeadlineSave} baseDate={startDate} />
    </div>
  );
};

export default NewCampaign;