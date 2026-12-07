import { useState, useEffect } from 'react';
import { Search, Plus, Filter, MapPin, ShoppingCart, Heart, Minus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomNavigation from '../../../components/BottomNavigation';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { ProductService, Product } from '../../../lib/services/products';
import { SupplierService, Supplier } from '../../../lib/services/suppliers';
import { Category } from '../../../lib/services/categories';

export default function Marketplace() {
  const navigate = useNavigate();
  const { activeBusiness } = useBusiness();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [cartItems, setCartItems] = useState<{ quantity: number; total: number }>({
    quantity: 2,
    total: 4
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness) return;
      setLoading(true);
      try {
        const [categoriesData, productsData, suppliersData] = await Promise.all([
          ProductService.getTopCategories(),
          ProductService.getRecommendedProducts(activeBusiness.id),
          SupplierService.getNearbySuppliers(activeBusiness.id)
        ]);
        setCategories(categoriesData);
        setProducts(productsData);
        setSuppliers(suppliersData);
      } catch (error) {
        console.error("Failed to fetch marketplace data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness]);
  
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="px-4 pt-5">
        <div className="flex items-center justify-between mb-4">
          <button className="flex items-center gap-2 text-[#586159]">
            <MapPin className="w-4 h-4" />
            <span className="text-[14px] font-switzer">{activeBusiness?.address || '456 Elm Street, Springfield, IL'}</span>
          </button>
          <button 
            onClick={() => navigate('/restaurant/marketplace_screens/cart')}
            className="relative"
          >
            <ShoppingCart className="w-6 h-6 text-[#111827]" />
            {cartItems.quantity > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-[#22C55E] text-white text-xs flex items-center justify-center rounded-full">
                {cartItems.quantity}
              </span>
            )}
          </button>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder="Search.."
            className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#909891] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button 
            onClick={() => navigate('/restaurant/marketplace_screens/filter')}
            className="absolute right-4 top-1/2 transform -translate-y-1/2"
          >
            <Filter className="w-5 h-5 text-[#3B403C]" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-8">
          {categories.map((category) => (
            <button 
              key={category.id} 
              onClick={() => navigate(`/marketplace/category/${category.id}`)}
              className="flex flex-col items-center gap-2"
            >
              <div className="w-12 h-12 rounded-full bg-[#F6F7F6] flex items-center justify-center text-2xl">
                {category.icon || '🥩'}
              </div>
              <span className="font-switzer text-[11px] text-[#3B403C] text-center">
                {category.name}
              </span>
            </button>
          ))}
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18]">
              New deals
            </h2>
            <a 
              href="#" 
              className="font-switzer text-[16px] leading-[20px] font-semibold text-[#082B0D] underline p-2"
            >
              View All
            </a>
          </div>

          <div className="relative">
            <div className="h-[181px] bg-[#F3FAC7] rounded-lg p-4">
              <div className="relative z-10">
                <h3 className="text-[22px] leading-[25px] font-medium text-[#181B18] mb-2">Weekly Fresh Picks!</h3>
                <p className="text-[14px] leading-[17.5px] text-[#3B403C] mb-4">Up to 25% off selected fresh produce.</p>
                <button className="px-4 py-2 bg-white rounded-full text-[14px] leading-[17.5px] font-medium text-[#181B18] flex items-center gap-2">
                  Shop Now
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M3.33331 8H12.6666M12.6666 8L8.66665 4M12.6666 8L8.66665 12" stroke="#181B18" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </div>
              <img
                src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop&auto=format&q=80"
                alt="Weekly Fresh Picks"
                className="absolute right-0 bottom-0 h-[181px] object-cover rounded-r-lg"
              />
            </div>
            
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
              {[0, 1, 2].map((index) => (
                <button
                  key={index}
                  onClick={() => setActiveSlide(index)}
                  className={`w-2 h-2 rounded-full ${
                    activeSlide === index ? 'bg-[#22C55E]' : 'bg-[#D9D9D9]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18]">
              Recommended items
            </h2>
            <a 
              href="#" 
              className="font-switzer text-[16px] leading-[20px] font-semibold text-[#082B0D] underline p-2"
            >
              View All
            </a>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4">
            {products.map((product) => (
              <div 
                key={product.id}
                className="flex-shrink-0 w-[150px] bg-white rounded-lg border border-[#E5E7EB] p-3 space-y-2"
              >
                <div className="relative w-full h-[100px] bg-[#F3F4F6] rounded-lg overflow-hidden">
                  {product.image && (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <button 
                    className="absolute top-2 right-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Heart 
                      className={`w-5 h-5 ${
                        product.is_favorite ? 'fill-red-500 text-red-500' : 'text-[#D1D5DB]'
                      }`}
                    />
                  </button>
                </div>
                <div>
                  <h3 className="text-[14px] leading-[17.5px] font-medium text-[#111827]">
                    {product.name}
                  </h3>
                  <p className="text-[12px] leading-[15px] text-[#6B7280]">
                    {product.supplier?.name}
                  </p>
                  <p className="text-[14px] leading-[17.5px] font-medium text-[#111827]">
                    ${product.price.toFixed(2)}/{product.unit}
                  </p>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <button
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-[14px] leading-[17.5px] font-medium w-8 text-center">
                    1
                  </span>
                  <button
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18]">
              Nearby Suppliers
            </h2>
            <a 
              href="#" 
              className="font-switzer text-[16px] leading-[20px] font-semibold text-[#082B0D] underline p-2"
            >
              View All
            </a>
          </div>

          <div className="space-y-4">
            {suppliers.map((supplier) => (
              <div 
                key={supplier.id}
                className="flex items-start gap-3 p-4 border border-[#EBEDEC] rounded-lg"
              >
                <img
                  src={supplier.logo}
                  alt={supplier.name}
                  className="w-14 h-14 rounded-full object-cover"
                />
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-[17px] leading-5 font-medium text-[#111827] mb-1">
                        {supplier.name}
                      </h3>
                      <p className="text-[14px] leading-5 text-[#6B7280] mb-2">
                        {supplier.description}
                      </p>
                      <div className="flex items-center gap-4 text-[12px] leading-[15px] text-[#6B7280]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          <span>{supplier.city}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M8 4V8L10 10M14 8C14 11.3137 11.3137 14 8 14C4.68629 14 2 11.3137 2 8C2 4.68629 4.68629 2 8 2C11.3137 2 14 4.68629 14 8Z" stroke="#6B7280" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                          <span>Cut-off at {supplier.cutoff_time}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {cartItems.quantity > 0 && (
        <div 
          onClick={() => navigate('/restaurant/marketplace_screens/cart')}
          className="fixed bottom-20 left-4 right-4 h-[52px] bg-[#22C55E] rounded-[14px] flex items-center justify-between px-4 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-white" />
            <span className="text-white font-medium">{cartItems.quantity} Items</span>
          </div>
          <span className="text-white font-medium">${cartItems.total}</span>
        </div>
      )}

      <BottomNavigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}
