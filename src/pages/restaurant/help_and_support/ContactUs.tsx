import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface FormData {
  topic: string;
  message: string;
}

export default function ContactUs() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<FormData>({
    topic: '',
    message: ''
  });

  const topics = [
    'managingStock',
    'ordersAndDeliveries',
    'supplierManagement',
    'teamAndRoles',
    'accountAndBilling',
    'technicalIssues',
    'other'
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Handle form submission
    console.log('Form submitted:', formData);
    // Show success message and navigate back
    navigate(-1);
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('contactUs.header')}</h1>
      </header>

      <div className="p-4">
        <div className="mb-8">
          <h2 className="text-[28px] leading-9 font-medium text-[#111827] mb-4">
            {t('contactUs.title')}
          </h2>
          <p className="text-[14px] leading-5 text-[#6B7280]">
            {t('contactUs.description')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[14px] leading-5 font-medium text-[#111827] mb-2">
              {t('contactUs.form.topic.label')}
            </label>
            <select
              value={formData.topic}
              onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-[#D1D5DB] focus:ring-2 focus:ring-green-500 focus:border-transparent"
              required
            >
              <option value="">{t('contactUs.form.topic.placeholder')}</option>
              {topics.map((topic) => (
                <option key={topic} value={topic}>{t(`contactUs.form.topic.options.${topic}`)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[14px] leading-5 font-medium text-[#111827] mb-2">
              {t('contactUs.form.message.label')}
            </label>
            <textarea
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              placeholder={t('contactUs.form.message.placeholder')}
              className="w-full h-40 px-4 py-3 rounded-lg border border-[#D1D5DB] focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-[#22C55E] text-white py-4 rounded-lg font-medium hover:bg-[#1EA052] transition-colors"
          >
            {t('contactUs.form.submitButton')}
          </button>
        </form>
      </div>
    </div>
  );
}
