import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next'; // Import useTranslation

const slides = [
  {
    titleKey: "onboarding.slides.slide1.title",
    descriptionKey: "onboarding.slides.slide1.description",
  },
  {
    titleKey: "onboarding.slides.slide2.title",
    descriptionKey: "onboarding.slides.slide2.description",
  },
  {
    titleKey: "onboarding.slides.slide3.title",
    descriptionKey: "onboarding.slides.slide3.description",
  },
  {
    titleKey: "onboarding.slides.slide4.title",
    descriptionKey: "onboarding.slides.slide4.description",
  },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);
  const { i18n, t } = useTranslation(); // Use the hook

  const handleNext = () => {
    if (currentSlide === slides.length - 1) {
      navigate('/account-setup');
    } else {
      setCurrentSlide(currentSlide + 1);
    }
  };

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'fr' : 'en';
    i18n.changeLanguage(newLang);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="relative p-4">
        {/* Language Switcher Button */}
        <button
          className="absolute top-4 right-4 flex items-center px-3 py-2 rounded-lg bg-gray-100 text-gray-600"
          onClick={toggleLanguage} // Add onClick handler
        >
          {i18n.language?.toUpperCase()} {/* Display current language */}
          <ChevronDown className="ml-1 w-5 h-5" />
        </button>
      </div>

      <div className="pt-8 text-center">
        <h1 className="text-2xl font-bold text-green-500">SupplyChef</h1> {/* Not translated as it's a brand name */}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-md">
          <div className="bg-green-50 h-60 rounded-2xl mb-8" />
          <h2 className="text-2xl font-bold text-center mb-4 text-gray-900">
            {t(slides[currentSlide].titleKey)}
          </h2>
          <p className="text-center text-gray-600 leading-relaxed">
            {t(slides[currentSlide].descriptionKey)}
          </p>
        </div>
      </div>

      <div className="flex justify-center items-center py-4 space-x-2">
        {slides.map((_, index) => (
          <div
            key={index}
            className={`h-2 rounded-full transition-all ${
              currentSlide === index
                ? 'w-4 bg-green-500'
                : 'w-2 bg-gray-200'
            }`}
          />
        ))}
      </div>

      <div className="p-6">
        <button
          onClick={handleNext}
          className="w-full bg-green-500 text-white py-4 rounded-xl font-semibold text-lg hover:bg-green-600 transition-colors"
        >
          {currentSlide === slides.length - 1 ? t('onboarding.button.getStarted') : t('onboarding.button.next')}
        </button>
      </div>
    </div>
  );
}