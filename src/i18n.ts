import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const loadTranslations = async () => {
  const enTranslation = await import('./locales/en/translation.json');
  const frTranslation = await import('./locales/fr/translation.json');
  const itTranslation = await import('./locales/it/translation.json');

  i18n
    .use(initReactI18next)
    .init({
      resources: {
        en: {
          translation: enTranslation.default, // Use .default for ES module imports
        },
        fr: {
          translation: frTranslation.default, // Use .default for ES module imports
        },
        it: {
          translation: itTranslation.default, // Use .default for ES module imports
        }
      },
      fallbackLng: 'fr',
      debug: true,
      interpolation: {
        escapeValue: false, // react already escapes by default
      },
      // Optional: Add detection options if needed, though LanguageDetector default often works well
      // detection: {
      //   order: ['navigator', 'querystring', 'cookie', 'localStorage', 'sessionStorage', 'htmlTag'],
      //   caches: ['localStorage', 'cookie'],
      // },
    });
};

loadTranslations();

export default i18n;
