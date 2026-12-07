
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { setCurrency } from '../../store/slices/currencySlice';
import { RootState } from '../../store';

interface Currency {
  id: string;
  code: string;
  name: string;
  symbol?: string;
}

interface CurrencyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CurrencyOverlay({
  isOpen,
  onClose,
}: CurrencyOverlayProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const selectedCurrency = useSelector(
    (state: RootState) => state.currency.selectedCurrency
  );

  const currencies: Currency[] = [
    { id: 'USD', code: 'USD', name: t('currencies.usd'), symbol: '$' },
    { id: 'EUR', code: 'EUR', name: t('currencies.eur'), symbol: '€' },
    { id: 'SAR', code: 'SAR', name: t('currencies.sar'), symbol: 'SR' },
    {
      id: 'AED',
      code: 'AED',
      name: t('currencies.aed'),
      symbol: 'Dhs',
    },
    { id: 'QAR', code: 'QAR', name: t('currencies.qar'), symbol: 'QR' },
    { id: 'MAD', code: 'MAD', name: t('currencies.mad'), symbol: 'DH' },
  ];

  if (!isOpen) return null;

  const handleSelectCurrency = (currencyId: string) => {
    dispatch(setCurrency(currencyId));
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/25 z-40" onClick={onClose} />
      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] h-[40%] flex flex-col w-full">
        <div className="flex justify-center pt-2 w-full">
          <div className="w-16 h-1 bg-[#D9D9D9] rounded-2xl" />
        </div>

        <h2 className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C] text-center mt-4 w-full">
          {t('currencyOverlay.title')}
        </h2>

        <div className="flex-1 overflow-y-auto w-full">
          {currencies.map((currency) => (
            <button
              key={currency.id}
              onClick={() => handleSelectCurrency(currency.id)}
              className={`flex items-center justify-between px-4 py-[22px] border-b border-[#EBEDEC] w-full ${
                selectedCurrency === currency.id ? 'bg-[#F1FCF1]' : ''
              }`}
            >
              <div className="flex flex-col items-start">
                <span className="font-switzer text-[17px] leading-5 text-[#111827]">
                  {currency.code}
                </span>
                <span className="font-switzer text-[14px] leading-[17.5px] text-[#6B7280]">
                  {currency.name}
                </span>
              </div>
              <div
                className={`w-6 h-6 rounded-full border-2 ${
                  selectedCurrency === currency.id
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`}
              >
                {selectedCurrency === currency.id && (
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
