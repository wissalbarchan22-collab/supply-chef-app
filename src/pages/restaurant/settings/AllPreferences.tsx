import { useState, useEffect } from 'react';
import { ArrowLeft, ChevronRight, LogOut } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import LanguageOverlay from '../../../components/settings/LanguageOverlay';
import CurrencyOverlay from '../../../components/settings/CurrencyOverlay';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useGetUser } from '../../../hooks/useGetUser';
import { RootState } from '../../../store'; // Import RootState

export default function AllPreferences() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showLanguageOverlay, setShowLanguageOverlay] = useState(false);
  const [showCurrencyOverlay, setShowCurrencyOverlay] = useState(false);
  const { t, i18n } = useTranslation();
  const { userData, loading: userLoading } = useGetUser();
  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);

  // State for language overlay, initialized with current i18n language
  const [selectedLanguage, setSelectedLanguage] = useState(i18n.language);

  useEffect(() => {
    // Update i18n language when selectedLanguage changes
    if (i18n.language !== selectedLanguage) {
      i18n.changeLanguage(selectedLanguage);
    }
  }, [selectedLanguage, i18n]);
  const handleBack = () => {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo);
    } else {
      navigate('/restaurant/home_screens/HomeScreen');
    }
  };

  const handleLogout = () => {
    // Implement logout logic here
    navigate('/');
  };

  const currencyInfo: { [key: string]: { code: string; symbol: string } } = {
    usd: { code: 'USD', symbol: '$' },
    eur: { code: 'EUR', symbol: '€' },
    sar: { code: 'SAR', symbol: 'SR' },
    aed: { code: 'AED', symbol: 'Dhs' },
    qar: { code: 'QAR', symbol: 'QR' },
    mad: { code: 'MAD', symbol: 'DH' },
  };

  const displayCurrencyCode = currencyInfo[selectedCurrency]?.code || selectedCurrency.toUpperCase();

  // Language display mapping
  const languageNames: { [key: string]: string } = {
    en: t('settings.language.english'),
    fr: t('settings.language.french'),
    // Add other languages as needed
  };
  const displayLanguageName = languageNames[i18n.language] || i18n.language.toUpperCase();

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center gap-3">
        <button onClick={handleBack} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-switzer text-[28px] leading-9 font-medium text-[#181B18]">{t('settings.title')}</h1>
      </div>

      {/* User Profile */}
      <div className="bg-white mt-6 mx-4 rounded-lg">
        <button 
          className="w-full h-[90px] flex items-center justify-between px-4 py-6"
          onClick={() => navigate('/settings/profile', { 
            state: { returnTo: location.state?.returnTo || '/settings' }
          })}
        >
          <div className="flex items-center gap-3">
            {userData?.avatar_url ? (
              <img 
                src={userData.avatar_url} 
                alt={userData.name}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                <span className="text-gray-500 text-xl">{userData?.name ? userData.name[0] : ''}</span>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="font-switzer text-[17px] leading-5 text-[#181B18] text-left">{userData?.name || t('general.notAvailable')}</span>
              <span className="font-switzer text-[14px] leading-[17.5px] text-[#586159] text-left">{userData?.email || t('general.notAvailable')}</span>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-[#181B18]" />
        </button>
      </div>

      {/* General Section */}
      <div className="mt-8 mx-4">
        <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-4">{t('settings.general.title')}</h2>
        <div className="bg-white rounded-lg">
          <button 
            onClick={() => navigate('/settings/notifications')}
            className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]"
          >
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.general.notification')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
          <button 
            onClick={() => setShowLanguageOverlay(true)} 
            className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]"
          >
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.general.language')}</span>
            <div className="flex items-center gap-2">
              <span className="text-[#586159]">{displayLanguageName}</span>
              <ChevronRight className="w-6 h-6 text-[#181B18]" />
            </div>
          </button>
          <button 
            onClick={() => setShowCurrencyOverlay(true)}
            className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]" 
          >
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.general.currency')}</span>
            <div className="flex items-center gap-2">
              <span className="text-[#586159]">{displayCurrencyCode}</span> 
              <ChevronRight className="w-6 h-6 text-[#181B18]" />
            </div>
          </button>
          {/* New TVA Management Button */}
          <button 
            onClick={() => navigate('/settings/tva-categories')}
            className="w-full h-14 flex items-center justify-between px-4"
          >
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.general.manageTvaCategories')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
        </div>
      </div>

      {/* Support Section */}
      <div className="mt-8 mx-4">
        <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-4">{t('settings.support.title')}</h2>
        <div className="bg-white rounded-lg">
          <button className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.support.askQuestion')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
          <button className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.support.helpCenter')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
          <button className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.support.faqs')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
          <button className="w-full h-14 flex items-center justify-between px-4">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.support.liveChat')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
        </div>
      </div>

      {/* Legal Section */}
      <div className="mt-8 mx-4">
        <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-4">{t('settings.legal.title')}</h2>
        <div className="bg-white rounded-lg">
          <button className="w-full h-14 flex items-center justify-between px-4 border-b border-[#EBEDEC]">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.legal.privacyPolicy')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
          <button className="w-full h-14 flex items-center justify-between px-4">
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.legal.termsAndConditions')}</span>
            <ChevronRight className="w-6 h-6 text-[#181B18]" />
          </button>
        </div>
      </div>

      {/* Logout Button */}
      <div className="mt-8 mx-4 mb-8">
        <button 
          onClick={handleLogout}
          className="w-full h-14 flex items-center justify-between px-4 bg-white rounded-lg"
        >
          <div className="flex items-center gap-2">
            <LogOut className="w-6 h-6 text-[#3B403C]" />
            <span className="font-switzer text-base font-medium text-[#3B403C]">{t('settings.logout')}</span>
          </div>
          <ChevronRight className="w-6 h-6 text-[#181B18]" />
        </button>
      </div>

      <LanguageOverlay
        isOpen={showLanguageOverlay}
        onClose={() => setShowLanguageOverlay(false)}
        onSelectLanguage={(langId) => {
          setSelectedLanguage(langId);
          // i18n.changeLanguage is now handled in useEffect
          setShowLanguageOverlay(false);
        }}
        selectedLanguage={selectedLanguage}
      />

      <CurrencyOverlay
        isOpen={showCurrencyOverlay}
        onClose={() => setShowCurrencyOverlay(false)}
      />
    </div>
  );
}
