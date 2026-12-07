
import { AlertTriangle, X, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface OrderErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  error: string;
  onRetry: () => void;
}

export default function OrderErrorModal({
  isOpen,
  onClose,
  error,
  onRetry
}: OrderErrorModalProps) {
  const { t } = useTranslation();
  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={onClose}
      />
      
      <div className="fixed inset-x-0 top-1/2 -translate-y-1/2 z-50 max-w-md mx-auto p-6 bg-white rounded-2xl shadow-xl animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">{t('orderErrorModal.title')}</h2>
          
          <p className="text-gray-600 mb-6">
            {t('orderErrorModal.message')}
          </p>
          
          <div className="w-full bg-red-50 rounded-lg p-4 mb-6 text-left">
            <h3 className="font-medium text-red-800 mb-2">{t('orderErrorModal.errorDetails')}:</h3>
            <p className="text-red-700 text-sm">{error}</p>
          </div>
          
          <div className="flex gap-4 w-full">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
            >
              {t('orderErrorModal.cancel')}
            </button>
            <button
              onClick={onRetry}
              className="flex-1 py-3 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              {t('orderErrorModal.retry')}
            </button>
          </div>
        </div>
        
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </>
  );
}
