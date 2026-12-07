import { useState, useEffect } from 'react';
import { ArrowLeft, Search, ShoppingCart } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import Navigation from '../../../components/Navigation';
import ProductCard from '../../../components/marketplace/ProductCard';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { ProductService, Product } from '../../../lib/services/products';
import { SupplierService, Supplier } from '../../../lib/services/suppliers';

export default function CategoryItems() {
  const navigate = useNavigate();
  const { categoryId } = useParams();
  const { activeBusiness } = useBusiness();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness || !categoryId) return;

      setLoading(true);
      try {
        const [productsData, suppliersData] = await Promise.all([
          ProductService.getProductsByCategory(categoryId),
          SupplierService.getSuppliersByCategory(activeBusiness.id, categoryId)
        ]);
        setProducts(productsData);
        setSuppliers(suppliersData);
      } catch (error) {
        console.error("Failed to fetch category items:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness, categoryId]);

  const handleQuantityChange = (productId: string, change: number) => {
    console.log('Quantity change:', productId, change);
  };

  const handleFavoriteToggle = (productId: string) => {
    console.log('Favorite toggle:', productId);
  };

  const categoryName = categoryId?.split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)}>
            <ArrowLeft className="w-6 h-6 text-[#111827]" />
          </button>
          <h1 className="text-[28px] leading-9 font-medium text-[#111827]">{categoryName}</h1>
        </div>
        <button onClick={() => navigate('/cart')}>
          <ShoppingCart className="w-6 h-6 text-[#111827]" />
        </button>
      </div>

      <div className="px-4 mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder="Search.."
            className="w-full h-[44px] pl-12 pr-4 bg-[#EBEDEC] rounded-[24px] text-[#111827] placeholder-[#909891] focus:outline-none"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="px-4 mb-8">
        <h2 className="text-[22px] leading-[25px] font-medium text-[#111827] mb-6">Popular suppliers</h2>
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4">
          {suppliers.map((supplier) => (
            <button
              key={supplier.id}
              onClick={() => navigate(`/marketplace/supplier/${supplier.name.toLowerCase().replace(/\s+/g, '-')}`)}
              className="flex flex-col items-center gap-2"
            >
              <div className={`w-16 h-16 rounded-full overflow-hidden border-2 ${
                selectedSupplier === supplier.id ? 'border-[#22C55E]' : 'border-transparent'
              }`}>
                <img
                  src={supplier.logo}
                  alt={supplier.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-[12px] leading-[15px] text-[#111827] text-center whitespace-nowrap">
                {supplier.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4">
        <h2 className="text-[22px] leading-[25px] font-medium text-[#111827] mb-6">Explore items</h2>
        <div className="space-y-4">
          {products
            .filter(product => 
              product.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((product) => (
              <ProductCard
                key={product.id}
                {...product}
                isFavorite={false}
                onQuantityChange={handleQuantityChange}
                onFavoriteToggle={handleFavoriteToggle}
              />
            ))}
        </div>
      </div>

      <Navigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}
