import { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import { ProductService, Product } from '../../../../lib/services/products';
import { useTranslation } from 'react-i18next';

interface AddProductOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProducts: (products: Product[]) => void;
  supplierId: string;
}

const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => { setDebouncedValue(value); }, delay);
    return () => { clearTimeout(handler); };
  }, [value, delay]);
  return debouncedValue;
};

export default function AddProductOverlay({ isOpen, onClose, onAddProducts, supplierId }: AddProductOverlayProps) {
  const { t } = useTranslation();
  const [products, setProducts]               = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm]           = useState('');
  const [loading, setLoading]                 = useState(true);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useEffect(() => {
    if (isOpen) {
      const fetchProducts = async () => {
        setLoading(true);
        try {
          const fetchedProducts = await ProductService.getProductsBySupplier(supplierId, { search: debouncedSearchTerm });
          setProducts(fetchedProducts.data);
        } catch (error) {
          console.error('Error fetching products:', error);
        }
        setLoading(false);
      };
      fetchProducts();
    }
  }, [isOpen, supplierId, debouncedSearchTerm]);

  const handleToggleProduct = (product: Product) => {
    setSelectedProducts(prev =>
      prev.some(p => p.id === product.id) ? prev.filter(p => p.id !== product.id) : [...prev, product]
    );
  };

  const handleAdd = () => {
    onAddProducts(selectedProducts);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg h-3/4 flex flex-col">
        <header className="p-4 border-b flex justify-between items-center">
          <h2 className="text-xl font-bold">{t('addProductOverlay.title')}</h2>
          <button onClick={onClose}><X className="w-6 h-6" /></button>
        </header>

        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder={t('addProductOverlay.searchPlaceholder')}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-gray-100 border border-gray-200 rounded-lg pl-10 pr-4 py-2"
            />
          </div>
        </div>

        <main className="flex-grow overflow-y-auto p-4 space-y-2">
          {loading ? (
            <p>{t('addProductOverlay.loading')}</p>
          ) : (
            products.map(product => (
              <div key={product.id} onClick={() => handleToggleProduct(product)}
                className={`p-3 rounded-lg flex items-center gap-4 cursor-pointer ${
                  selectedProducts.some(p => p.id === product.id) ? 'bg-green-100' : 'bg-white'
                }`}>
                <input type="checkbox" checked={selectedProducts.some(p => p.id === product.id)} readOnly
                  className="form-checkbox h-5 w-5 text-green-600 rounded focus:ring-green-500" />
                <img src={product.image_url || 'https://via.placeholder.com/60'} alt={product.name} className="w-14 h-14 rounded-lg object-cover" />
                <div>
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-sm text-gray-500">${product.price.toFixed(2)} / {product.unit}</p>
                </div>
              </div>
            ))
          )}
        </main>

        <footer className="p-4 border-t">
          <button onClick={handleAdd} disabled={selectedProducts.length === 0}
            className="w-full py-3 px-6 bg-green-600 text-white rounded-full font-bold disabled:bg-gray-400">
            {t('addProductOverlay.addButton', { count: selectedProducts.length })}
          </button>
        </footer>
      </div>
    </div>
  );
}