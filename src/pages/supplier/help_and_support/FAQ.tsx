import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FAQItem {
  id: string;
  questionKey: string;
  answerKey: string;
  categoryKey: string;
}

export default function FAQ() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const faqs: FAQItem[] = [
    { id: '1', questionKey: 'faq.items.1.question', answerKey: 'faq.items.1.answer', categoryKey: 'faq.categories.account' },
    { id: '2', questionKey: 'faq.items.2.question', answerKey: 'faq.items.2.answer', categoryKey: 'faq.categories.customers' },
    { id: '3', questionKey: 'faq.items.3.question', answerKey: 'faq.items.3.answer', categoryKey: 'faq.categories.orders' },
    { id: '4', questionKey: 'faq.items.4.question', answerKey: 'faq.items.4.answer', categoryKey: 'faq.categories.general' },
    { id: '5', questionKey: 'faq.items.5.question', answerKey: 'faq.items.5.answer', categoryKey: 'faq.categories.products' },
    { id: '6', questionKey: 'faq.items.6.question', answerKey: 'faq.items.6.answer', categoryKey: 'faq.categories.pricing' },
  ];

  const categories = [
    { key: 'all',       label: t('faq.categories.all') },
    { key: 'account',   label: t('faq.categories.account') },
    { key: 'customers', label: t('faq.categories.customers') },
    { key: 'orders',    label: t('faq.categories.orders') },
    { key: 'products',  label: t('faq.categories.products') },
    { key: 'pricing',   label: t('faq.categories.pricing') },
    { key: 'general',   label: t('faq.categories.general') },
  ];

  const [searchQuery,       setSearchQuery]       = useState('');
  const [selectedCategory,  setSelectedCategory]  = useState('all');
  const [expandedFAQ,       setExpandedFAQ]       = useState<string | null>(null);

  const toggleFAQ = (id: string) => setExpandedFAQ(expandedFAQ === id ? null : id);
  const onBack = () => navigate(-1);

  const filteredFaqs = faqs.filter(faq => {
    const catLabel    = t(faq.categoryKey).toLowerCase();
    const selLabel    = categories.find(c => c.key === selectedCategory)?.label.toLowerCase() ?? '';
    const categoryMatch = selectedCategory === 'all' || catLabel === selLabel;
    const question    = t(faq.questionKey).toLowerCase();
    const answer      = t(faq.answerKey).toLowerCase();
    const searchMatch = question.includes(searchQuery.toLowerCase()) || answer.includes(searchQuery.toLowerCase());
    return categoryMatch && searchMatch;
  });

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">

        <div className="flex items-center px-4 md:px-8 py-4 md:py-6 border-b border-gray-200">
          <button onClick={onBack} className="p-2 -ml-2">
            <ArrowLeft className="w-5 md:w-6 h-5 md:h-6 text-gray-900" />
          </button>
          <h1 className="text-xl md:text-2xl lg:text-3xl text-gray-900 font-normal ml-3 md:ml-6">
            {t('faq.title')}
          </h1>
        </div>

        <div className="px-4 md:px-8 py-6 md:py-8">
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 md:w-6 h-5 md:h-6 text-gray-400" />
            <input type="text" placeholder={t('faq.search.placeholder')}
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-12 md:pl-14 pr-4 py-3 md:py-4 bg-gray-50 rounded-full border-2 border-transparent focus:border-green-500 text-base md:text-lg text-gray-900 placeholder-gray-500 focus:outline-none transition-colors" />
          </div>

          <div className="flex flex-wrap gap-2 md:gap-3">
            {categories.map(cat => (
              <button key={cat.key} onClick={() => setSelectedCategory(cat.key)}
                className={`px-4 py-2 rounded-full text-sm md:text-base font-medium transition-colors ${
                  selectedCategory === cat.key ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}>
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 md:px-8 pb-8 md:pb-12">
          <div className="space-y-3 md:space-y-4">
            {filteredFaqs.length > 0 ? (
              filteredFaqs.map(faq => (
                <div key={faq.id} className="border border-gray-200 rounded-lg overflow-hidden transition-all">
                  <button onClick={() => toggleFAQ(faq.id)}
                    className="w-full px-4 md:px-6 py-4 md:py-5 flex items-center justify-between hover:bg-gray-50 transition-colors text-left">
                    <span className="text-base md:text-lg text-gray-900 font-medium">{t(faq.questionKey)}</span>
                    <ChevronDown className={`w-5 md:w-6 h-5 md:h-6 text-gray-400 flex-shrink-0 transition-transform ${expandedFAQ === faq.id ? 'transform rotate-180' : ''}`} />
                  </button>
                  {expandedFAQ === faq.id && (
                    <div className="px-4 md:px-6 pb-4 md:pb-5 bg-gray-50 border-t border-gray-200">
                      <p className="text-sm md:text-base text-gray-600 leading-relaxed">{t(faq.answerKey)}</p>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="text-center text-gray-500 py-10">{t('faq.empty')}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}