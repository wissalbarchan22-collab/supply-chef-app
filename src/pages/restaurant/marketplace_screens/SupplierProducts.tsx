import { useState, useEffect } from 'react';
import { ArrowLeft, Search, ShoppingCart } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import BottomNavigation from '../../../components/BottomNavigation';
import ProductCard from '../../../components/marketplace/ProductCard';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { ProductService, Product } from '../../../lib/services/products';
import { SupplierService } from '../../../lib/services/suppliers';

interface Category {
  id: string;
  name: string;
  productCount: number;
}

export default function SupplierProducts() {
  const navigate = useNavigate();
  const { supplierId } = useParams();
  const { activeBusiness } = useBusiness();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [supplierName, setSupplierName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness || !supplierId) return;
      setLoading(true);
      try {
        const [productsData, supplierData] = await Promise.all([
          ProductService.getProductsBySupplier(supplierId),
          SupplierService.getSupplier(supplierId)
        ]);
        setProducts(productsData);
        setSupplierName(supplierData?.name || '');

        const categoryCounts = productsData.reduce((acc, product) => {
          const cat = product.category || 'Uncategorized';
          acc[cat] = (acc[cat] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        const categoriesData = Object.entries(categoryCounts).map(([name, count]) => ({
          id: name.toLowerCase().replace(/\s+/g, '-'),
          name,
          productCount: count
        }));
        setCategories(categoriesData);
      } catch (error) {
        console.error("Failed to fetch supplier products:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness, supplierId]);

  const handleQuantityChange = (productId: string, change: number) => {
    console.log('Quantity change:', productId, change);
  };

  const handleFavoriteToggle = (productId: string) => {
    console.log('Favorite toggle:', productId);
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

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
          <h1 className="text-[28px] leading-9 font-medium text-[#111827]">{supplierName}</h1>
        </div>
        <button onClick={() => navigate('/cart')}>
          <ShoppingCart className="w-6 h-6 text-[#111827]" />
        </button>
      </div>

      <div className="px-4 mb-6">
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

      <div className="h-[30px] px-4 mb-6">
        <div className="flex gap-4 overflow-x-auto pb-2">
          {['All', ...categories.map(c => c.name)].map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`px-4 py-2 whitespace-nowrap ${
                activeCategory === category
                  ? 'text-[#22C55E] border-b-2 border-[#22C55E]'
                  : 'text-[#6B7280]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {activeCategory === 'All' ? (
        <>
          <div className="mx-4 mb-8">
            <div className="h-[181px] bg-[#F3FAC7] rounded-[8px] p-4 flex justify-between items-start relative">
              <div className="flex flex-col h-full justify-between">
                <div>
                  <h2 className="h-[33px] text-[28px] leading-[33px] font-medium text-[#111827] mb-1">
                    Weekly Fresh Picks!
                  </h2>
                  <p className="w-[192px] h-[40px] text-[16px] leading-5 text-[#111827] mb-4">
                    Up to 25% off selected fresh produce.
                  </p>
                </div>
                <button className="w-[139px] h-[44px] bg-white rounded-[24px] border border-[#1D5E23] text-[#111827] font-medium flex items-center justify-center gap-2">
                  Shop Now
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M3.33331 8H12.6666M12.6666 8L8.66665 4M12.6666 8L8.66665 12" stroke="#181B18" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </div>
              <img
                src="https://images.unsplash.com/photo-1610348725531-843dff563e2c?w=120&h=119&fit=crop&auto=format&q=80"
                alt="Fresh produce"
                className="absolute top-[30px] right-[40px] w-[120px] h-[119px] object-cover"
              />
            </div>
          </div>

          {categories.map((category) => (
            <div key={category.id} className="mb-8">
              <div className="px-4 flex justify-between items-center mb-4">
                <h2 className="text-[22px] leading-[25px] font-medium text-[#181B18]">
                  {category.name}
                </h2>
                <button className="text-[14px] leading-[17.5px] font-medium text-[#111827]">
                  View All
                </button>
              </div>

              <div className="flex gap-4 overflow-x-auto pb-4 px-4">
                {filteredProducts
                  .filter(product => product.category === category.name)
                  .map((product) => (
                    <ProductCard
                      key={product.id}
                      {...product}
                      isVertical
                      quantity={1}
                      onQuantityChange={handleQuantityChange}
                      onFavoriteToggle={handleFavoriteToggle}
                    />
                  ))}
              </div>
            </div>
          ))}
        </>
      ) : (
        <div className="px-4 space-y-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              {...product}
              quantity={1}
              onQuantityChange={handleQuantityChange}
              onFavoriteToggle={handleFavoriteToggle}
            />
          ))}
        </div>
      )}

      <BottomNavigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}
