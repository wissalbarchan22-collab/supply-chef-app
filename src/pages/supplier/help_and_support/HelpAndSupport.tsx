import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, MessageSquare, Phone, HelpCircle, ShoppingCart, PackageOpen, Store, Users, ChevronRight, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FAQ { id: string; questionKey: string; answerKey: string; }

export default function HelpAndSupport() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const faqs: FAQ[] = [
    { id: '1', questionKey: 'faq.items.1.question', answerKey: 'faq.items.1.answer' },
    { id: '2', questionKey: 'faq.items.2.question', answerKey: 'faq.items.2.answer' },
    { id: '3', questionKey: 'faq.items.3.question', answerKey: 'faq.items.3.answer' },
    { id: '4', questionKey: 'faq.items.4.question', answerKey: 'faq.items.4.answer' },
  ];

  const categories = [
    { id: 'getting-started', icon: PackageOpen, labelKey: 'helpAndSupport.categories.gettingStarted' },
    { id: 'orders',          icon: ShoppingCart, labelKey: 'helpAndSupport.categories.orders' },
    { id: 'payments',        icon: Store,         labelKey: 'helpAndSupport.categories.payments' },
    { id: 'team',            icon: Users,         labelKey: 'helpAndSupport.categories.team' },
  ];

  const [searchQuery, setSearchQuery]   = useState('');
  const [expandedFAQ, setExpandedFAQ]   = useState<string | null>('1');

  const toggleFAQ = (id: string) => setExpandedFAQ(expandedFAQ === id ? null : id);
  const onBack = () => navigate(-1);

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <div className="flex items-center gap-3 md:gap-6">
            <button onClick={onBack} className="p-2 -ml-2">
              <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
            </button>
            <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal">
              {t('helpAndSupport.title')}
            </h1>
          </div>
          <div className="flex gap-2 md:gap-4">
            <button onClick={() => navigate('/supplier/help_and_support/contact')} className="p-2 md:p-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
              <MessageSquare className="w-5 md:w-6 h-5 md:h-6" />
            </button>
            <button onClick={() => navigate('/supplier/help_and_support/contact')} className="p-2 md:p-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
              <Phone className="w-5 md:w-6 h-5 md:h-6" />
            </button>
          </div>
        </div>

        {/* Hero */}
        <div className="bg-gradient-to-br from-green-50 to-green-100 px-4 md:px-8 py-8 md:py-12">
          <div className="relative h-48 md:h-56 mb-6 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center justify-center opacity-20">
              <div className="text-6xl md:text-8xl text-green-400">?</div>
            </div>
            <div className="relative z-10 text-center">
              <h2 className="text-green-600 text-lg md:text-xl font-semibold mb-2">{t('helpAndSupport.hero.subtitle')}</h2>
              <h3 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal">{t('helpAndSupport.hero.heading')}</h3>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 md:w-6 h-5 md:h-6 text-gray-400" />
            <input type="text" placeholder={t('helpAndSupport.search.placeholder')}
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-12 md:pl-14 pr-4 py-3 md:py-4 bg-white rounded-full border-2 border-transparent focus:border-green-500 text-base md:text-lg text-gray-900 placeholder-gray-500 focus:outline-none transition-colors" />
          </div>
        </div>

        {/* Main Content */}
        <div className="px-4 md:px-8 py-8 md:py-12">

          {/* Top Categories */}
          <div className="mb-12 md:mb-16">
            <div className="flex items-center justify-between mb-6 md:mb-8">
              <h2 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal">{t('helpAndSupport.topCategories.title')}</h2>
              <button onClick={() => navigate('/supplier/help_and_support/topics/getting-started')}
                className="text-green-600 hover:text-green-700 text-sm md:text-base font-semibold transition-colors">
                {t('helpAndSupport.topCategories.viewAll')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
              {categories.map(cat => {
                const Icon = cat.icon;
                return (
                  <button key={cat.id} onClick={() => navigate(`/supplier/help_and_support/topics/${cat.id}`)}
                    className="bg-green-50 hover:bg-green-100 rounded-lg p-4 md:p-6 flex items-center gap-4 transition-colors group">
                    <Icon className="w-6 md:w-8 h-6 md:h-8 text-green-600 flex-shrink-0" />
                    <span className="text-base md:text-lg text-gray-900 flex-1 text-left font-medium">{t(cat.labelKey)}</span>
                    <ChevronRight className="w-5 md:w-6 h-5 md:h-6 text-gray-400 group-hover:text-gray-600 transition-colors flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Popular FAQs */}
          <div className="mb-8 md:mb-12">
            <div className="flex items-center justify-between mb-6 md:mb-8">
              <h2 className="text-2xl md:text-3xl lg:text-4xl text-gray-900 font-normal">{t('helpAndSupport.popularFaqs.title')}</h2>
              <button onClick={() => navigate('/supplier/help_and_support/faq')}
                className="text-green-600 hover:text-green-700 text-sm md:text-base font-semibold transition-colors flex items-center gap-2">
                <HelpCircle className="w-4 md:w-5 h-4 md:h-5" />
                {t('helpAndSupport.popularFaqs.viewAll')}
              </button>
            </div>
            <div className="space-y-3 md:space-y-4">
              {faqs.map(faq => (
                <div key={faq.id} className="border border-gray-200 rounded-lg overflow-hidden transition-all">
                  <button onClick={() => toggleFAQ(faq.id)}
                    className="w-full px-4 md:px-6 py-4 md:py-5 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    <span className="text-base md:text-lg text-gray-900 font-medium text-left">{t(faq.questionKey)}</span>
                    <ChevronDown className={`w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0 transition-transform ${expandedFAQ === faq.id ? 'transform rotate-180' : ''}`} />
                  </button>
                  {expandedFAQ === faq.id && (
                    <div className="px-4 md:px-6 pb-4 md:pb-5 bg-gray-50 border-t border-gray-200">
                      <p className="text-sm md:text-base text-gray-600 leading-relaxed">{t(faq.answerKey)}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Floating Help Button */}
        <button onClick={() => navigate('/supplier/help_and_support/contact')}
          className="fixed bottom-6 md:bottom-8 right-6 md:right-8 w-14 md:w-16 h-14 md:h-16 bg-green-600 hover:bg-green-700 text-white rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-all">
          <HelpCircle className="w-7 md:w-8 h-7 md:h-8" />
        </button>
      </div>
    </div>
  );
}