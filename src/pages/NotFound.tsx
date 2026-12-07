import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../lib/context/BusinessContext';

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();

  const handleGoToDashboard = () => {
    if (activeBusiness?.type === 'supplier') {
      navigate('/supplier/home');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-green-500">404</h1>
        <h2 className="text-3xl font-semibold text-gray-900 mt-4 mb-6">{t('notFound.title')}</h2>
        <p className="text-lg text-gray-600 max-w-md mx-auto mb-8">
          {t('notFound.description')}
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button onClick={() => navigate(-1)}>{t('notFound.goBackButton')}</Button>
          <Button variant="outline" onClick={handleGoToDashboard}>
            {t('notFound.goToDashboardButton')}
          </Button>
        </div>
      </div>
    </div>
  );
}