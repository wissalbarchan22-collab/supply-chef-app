import { useTranslation } from 'react-i18next';

interface Language {
  id: string;
  name: string;
  localName?: string;
  subtitle?: string;
  selected?: boolean;
}

interface LanguageOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLanguage: (languageId: string) => void;
  selectedLanguage: string;
}

export default function LanguageOverlay({
  isOpen,
  onClose,
  onSelectLanguage,
  selectedLanguage,
}: LanguageOverlayProps) {
  const { t } = useTranslation();

  const languages: Language[] = [
    { id: 'en', name: t('languages.en'), subtitle: t('languages.device') },
    { id: 'ar', name: t('languages.ar'), localName: 'العربية' },
    { id: 'es', name: t('languages.es'), localName: 'Español' },
    { id: 'fr', name: t('languages.fr'), localName: 'Français' },
    { id: 'ru', name: t('languages.ru'), localName: 'Русский' },
    { id: 'ja', name: t('languages.ja'), localName: '日本語' },
    { id: 'it', name: t('languages.it'), localName: 'Italiano' },
  ];

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/25 z-40"
        onClick={onClose}
      />
      <div
        className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] h-[40%] flex flex-col w-full"
      >
        {/* Handle */}
        <div className="flex justify-center pt-2 w-full">
          <div className="w-16 h-1 bg-[#D9D9D9] rounded-2xl" />
        </div>

        {/* Title */}
        <h2 className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C] text-center mt-4 w-full">
          {t('languageOverlay.title')}
        </h2>

        {/* Language List */}
        <div className="flex-1 overflow-y-auto w-full">
          {languages.map((language) => (
            <button
              key={language.id}
              onClick={() => onSelectLanguage(language.id)}
              className={`flex items-center justify-between px-4 py-[22px] border-b border-[#EBEDEC] w-full ${
                selectedLanguage === language.id ? 'bg-[#F1FCF1]' : ''
              }`}
            >
              <div className="flex flex-col items-start">
                <span className="font-switzer text-[17px] leading-5 text-[#111827]">
                  {language.name}
                </span>
                {language.localName && (
                  <span className="font-switzer text-[14px] leading-[17.5px] text-[#6B7280]">
                    {language.localName}
                  </span>
                )}
                {language.subtitle && (
                  <span className="font-switzer text-[14px] leading-[17.5px] text-[#6B7280]">
                    {language.subtitle}
                  </span>
                )}
              </div>
              <div
                className={`w-6 h-6 rounded-full border-2 ${
                  selectedLanguage === language.id
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`}
              >
                {selectedLanguage === language.id && (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="w-full h-full text-white"
                  >
                    <path
                      d="M20 6L9 17L4 12"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}