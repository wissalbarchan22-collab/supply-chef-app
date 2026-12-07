
import { useSelector } from 'react-redux';
import { RootState } from '../store';

export const useSelectedCurrency = () => {
  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  return { currency: selectedCurrency };
};
