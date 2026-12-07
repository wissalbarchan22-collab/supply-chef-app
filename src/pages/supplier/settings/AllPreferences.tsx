import { useState, useEffect } from 'react';
import { ArrowLeft, ChevronRight, LogOut, Bell, Globe, DollarSign, HelpCircle, FileText, Shield, User, Building, MessageSquare, Receipt } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useGetUser } from '../../../hooks/useGetUser';
import { RootState } from '../../../store';
import { useSelector } from 'react-redux';
import LanguageOverlay from '../../../components/settings/LanguageOverlay';
import CurrencyOverlay from '../../../components/settings/CurrencyOverlay';

export default function AllPreferences() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { userData } = useGetUser();
  const [showLanguageOverlay, setShowLanguageOverlay] = useState(false);
  const [showCurrencyOverlay, setShowCurrencyOverlay] = useState(false);
  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const [selectedLanguage, setSelectedLanguage] = useState(i18n.language);

  useEffect(() => {
    if (i18n.language !== selectedLanguage) {
      i18n.changeLanguage(selectedLanguage);
    }
  }, [selectedLanguage, i18n]);

  const handleBack = () => {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo);
    } else {
      navigate('/supplier/home');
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

  const languageNames: { [key: string]: string } = {
    en: t('settings.language.english'),
    fr: t('settings.language.french'),
  };
  const displayLanguageName = languageNames[i18n.language] || i18n.language.toUpperCase();

  const settingsSections = [
    {
      title: t('settings.general.title'),
      items: [
        { icon: Bell, label: t('settings.general.notification'), path: '/supplier/settings/notifications' },
        { icon: Globe, label: t('settings.general.language'), value: displayLanguageName, action: () => setShowLanguageOverlay(true) },
        { icon: DollarSign, label: t('settings.general.currency'), value: displayCurrencyCode, action: () => setShowCurrencyOverlay(true) },
        { icon: Receipt, label: 'TVA', path: '/supplier/settings/tva' },
      ]
    },
    {
      title: t('settings.support.title'),
      items: [
        { icon: HelpCircle, label: t('settings.support.helpCenter'), path: '/supplier/help_and_support' },
        { icon: FileText, label: t('settings.support.faqs'), path: '/supplier/help_and_support/faq' },
        { icon: MessageSquare, label: t('settings.support.liveChat'), path: '/supplier/help_and_support/contact' },
      ]
    },
    {
      title: t('settings.legal.title'),
      items: [
        { icon: Shield, label: t('settings.legal.privacyPolicy'), path: '/supplier/legal/privacy' },
        { icon: FileText, label: t('settings.legal.termsAndConditions'), path: '/supplier/legal/terms' },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center gap-3">
        <button onClick={handleBack} className="text-[#181B18]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-switzer text-[28px] leading-9 font-medium text-[#181B18]">{t('settings.title')}</h1>
      </div>

      {/* User & Business Profile */}
      <div className="bg-white mt-6 mx-4 rounded-lg divide-y divide-[#EBEDEC]">
        <button 
          className="w-full h-[90px] flex items-center justify-between px-4 py-6"
          onClick={() => navigate('/supplier/settings/profile')}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                <User className="w-6 h-6 text-gray-500" />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <span className="font-switzer text-[17px] leading-5 text-[#181B18]">{userData?.name || t('general.notAvailable')}</span>
              <span className="font-switzer text-[14px] leading-[17.5px] text-[#586159]">{t('settings.profile.personalAccount')}</span>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-[#181B18]" />
        </button>
        <button 
          className="w-full h-[90px] flex items-center justify-between px-4 py-6"
          onClick={() => navigate('/supplier/my-company')}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                <Building className="w-6 h-6 text-gray-500" />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <span className="font-switzer text-[17px] leading-5 text-[#181B18]">{t('settings.profile.businessAccount')}</span>
              <span className="font-switzer text-[14px] leading-[17.5px] text-[#586159]">{t('settings.profile.manageBusinessDetails')}</span>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-[#181B18]" />
        </button>
      </div>

      {/* Settings Sections */}
      {settingsSections.map(section => (
        <div key={section.title} className="mt-8 mx-4">
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-4">{section.title}</h2>
          <div className="bg-white rounded-lg">
            {section.items.map((item, index) => (
              <button 
                key={item.label}
                onClick={() => item.path ? navigate(item.path) : item.action ? item.action() : undefined}
                className={`w-full h-14 flex items-center justify-between px-4 ${index < section.items.length - 1 ? 'border-b border-[#EBEDEC]': ''}`}
              >
                <div className="flex items-center gap-3">
                    <item.icon className="w-6 h-6 text-[#3B403C]" />
                    <span className="font-switzer text-base font-medium text-[#3B403C]">{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {item.value && <span className="text-[#586159]">{item.value}</span>} 
                  <ChevronRight className="w-6 h-6 text-[#181B18]" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Logout Button */}
      <div className="mt-8 mx-4 mb-8">
        <button 
          onClick={handleLogout}
          className="w-full h-14 flex items-center justify-between px-4 bg-white rounded-lg"
        >
          <div className="flex items-center gap-3">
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
