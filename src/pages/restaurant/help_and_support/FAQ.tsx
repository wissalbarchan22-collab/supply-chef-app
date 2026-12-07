import { useState } from 'react';
import { ArrowLeft, Search, ChevronDown, HelpCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface FAQ {
  id: string;
  questionKey: string;
  answerKey: string;
  category: string;
}

export default function FAQ() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);

  const categories = ['All', 'Ordering', 'Stock count', 'Wastages'];
  const faqCategories = {
  All: t('faq.categories.all'),
  Ordering: t('faq.categories.ordering'),
  'Stock count': t('faq.categories.stockCount'),
  Wastages: t('faq.categories.wastages'),
};

  const faqs: FAQ[] = [
    {
      id: '1',
      questionKey: 'faq.questions.q1',
      answerKey: 'faq.answers.a1',
      category: 'All'
    },
    {
      id: '2',
      questionKey: 'faq.questions.q2',
      answerKey: 'faq.answers.a2',
      category: 'Ordering'
    },
    {
      id: '3',
      questionKey: 'faq.questions.q3',
      answerKey: 'faq.answers.a3',
      category: 'Ordering'
    },
    {
      id: '4',
      questionKey: 'faq.questions.q4',
      answerKey: 'faq.answers.a4',
      category: 'All'
    },
    {
      id: '5',
      questionKey: 'faq.questions.q5',
      answerKey: 'faq.answers.a5',
      category: 'Wastages'
    },
    {
      id: '6',
      questionKey: 'faq.questions.q6',
      answerKey: 'faq.answers.a6',
      category: 'All'
    },
    {
      id: '7',
      questionKey: 'faq.questions.q7',
      answerKey: 'faq.answers.a7',
      category: 'All'
    },
    {
      id: '8',
      questionKey: 'faq.questions.q8',
      answerKey: 'faq.answers.a8',
      category: 'Stock count'
    }
  ];

  const filteredFAQs = faqs.filter(faq => {
    const question = t(faq.questionKey);
    const answer = t(faq.answerKey);
    const matchesSearch = question.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || faq.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
          {t('faq.title')}
        </h1>
      </header>

      <div className="p-4">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder={t('faq.searchPlaceholder')}
            className="w-full pl-12 pr-4 py-3 bg-[#F6F7F6] rounded-full text-[#111827] placeholder-[#909891] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-4 -mx-4 px-4 mb-6">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`h-10 px-4 rounded-full whitespace-nowrap ${
                activeCategory === category
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-[#F6F7F6] text-[#111827]'
              }`}
            >
              {faqCategories[category]}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filteredFAQs.map((faq) => (
            <div
              key={faq.id}
              className="border border-[#E5E7EB] rounded-lg overflow-hidden"
            >
              <button
                onClick={() => setExpandedFAQ(expandedFAQ === faq.id ? null : faq.id)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <h3 className="text-[17px] leading-5 font-medium text-[#111827]">
                  {t(faq.questionKey)}
                </h3>
                <ChevronDown
                  className={`w-5 h-5 text-[#111827] transition-transform ${
                    expandedFAQ === faq.id ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {expandedFAQ === faq.id && (
                <div className="p-4 pt-0 bg-[#F6F7F6]">
                  <p className="text-[14px] leading-5 text-[#6B7280]">
                    {t(faq.answerKey)}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Floating Contact Button */}
      <button
        onClick={() => navigate('/restaurant/help_and_support/contact')}
        className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg"
      >
        <HelpCircle className="w-6 h-6 text-white" />
      </button>
    </div>
  );
}
