import React, { useState } from 'react';
import { ArrowLeft, MessageSquare, Phone, Search, HelpCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface Category {
  id: string;
  icon: React.ReactNode;
  titleKey: string;
  descriptionKey: string;
}

interface FAQ {
  id: string;
  questionKey: string;
  answerKey: string;
}

export default function HelpAndSupport() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const categories: Category[] = [
    {
      id: 'orders',
      icon: <div className="w-6 h-6 text-[#22C55E]">📦</div>,
      titleKey: 'helpAndSupport.categories.orders.title',
      descriptionKey: 'helpAndSupport.categories.orders.description'
    },
    {
      id: 'inventory',
      icon: <div className="w-6 h-6 text-[#22C55E]">📊</div>,
      titleKey: 'helpAndSupport.categories.inventory.title',
      descriptionKey: 'helpAndSupport.categories.inventory.description'
    },
    {
      id: 'marketplace',
      icon: <div className="w-6 h-6 text-[#22C55E]">🛍️</div>,
      titleKey: 'helpAndSupport.categories.marketplace.title',
      descriptionKey: 'helpAndSupport.categories.marketplace.description'
    },
    {
      id: 'team',
      icon: <div className="w-6 h-6 text-[#22C55E]">👥</div>,
      titleKey: 'helpAndSupport.categories.team.title',
      descriptionKey: 'helpAndSupport.categories.team.description'
    }
  ];

  const popularFAQs: FAQ[] = [
    {
      id: '1',
      questionKey: 'faq.questions.q1',
      answerKey: 'faq.answers.a1'
    },
    {
      id: '2',
      questionKey: 'faq.questions.q2',
      answerKey: 'faq.answers.a2'
    },
    {
      id: '3',
      questionKey: 'faq.questions.q3',
      answerKey: 'faq.answers.a3'
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
          {t('helpAndSupport.title')}
        </h1>
        <div className="flex items-center gap-4 ml-auto">
          <button onClick={() => navigate('/restaurant/help_and_support/chat')}>
            <MessageSquare className="w-6 h-6 text-[#111827]" />
          </button>
          <button onClick={() => navigate('/restaurant/help_and_support/contact')}>
            <Phone className="w-6 h-6 text-[#111827]" />
          </button>
        </div>
      </header>

      <div className="p-4">
        <div className="flex flex-col items-center text-center mb-8">
          <h2 className="text-[28px] leading-9 font-medium text-[#111827] mb-2">
            {t('helpAndSupport.greeting')}
          </h2>
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
            <input
              type="text"
              placeholder={t('helpAndSupport.searchPlaceholder')}
              className="w-full pl-12 pr-4 py-3 bg-[#F6F7F6] rounded-full text-[#111827] placeholder-[#909891] focus:outline-none focus:ring-2 focus:ring-green-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[22px] leading-[25px] font-medium text-[#181B18]">
              {t('helpAndSupport.topCategories')}
            </h3>
            <button
              onClick={() => navigate('/restaurant/help_and_support/topics')}
              className="text-[#22C55E] font-medium"
            >
              {t('helpAndSupport.viewAll')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => navigate(`/restaurant/help_and_support/topics/${category.id}`)}
                className="flex items-start gap-4 p-4 bg-[#F6F7F6] rounded-lg hover:bg-[#F0FDF4] transition-colors"
              >
                <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center flex-shrink-0">
                  {category.icon}
                </div>
                <div className="text-left">
                  <h4 className="text-[17px] leading-5 font-medium text-[#111827] mb-1">
                    {t(category.titleKey)}
                  </h4>
                  <p className="text-[14px] leading-5 text-[#6B7280]">
                    {t(category.descriptionKey)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[22px] leading-[25px] font-medium text-[#181B18]">
              {t('helpAndSupport.popularFAQs')}
            </h3>
            <button
              onClick={() => navigate('/restaurant/help_and_support/faq')}
              className="text-[#22C55E] font-medium"
            >
              {t('helpAndSupport.viewAll')}
            </button>
          </div>

          <div className="space-y-4">
            {popularFAQs.map((faq) => (
              <div
                key={faq.id}
                className="p-4 bg-[#F6F7F6] rounded-lg"
              >
                <h4 className="text-[17px] leading-5 font-medium text-[#111827] mb-2">
                  {t(faq.questionKey)}
                </h4>
                <p className="text-[14px] leading-5 text-[#6B7280]">
                  {t(faq.answerKey)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bouton contact flottant */}
      <button
        onClick={() => navigate('/restaurant/help_and_support/contact')}
        className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg"
      >
        <HelpCircle className="w-6 h-6 text-white" />
      </button>
    </div>
  );
}