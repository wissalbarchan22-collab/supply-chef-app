import { useState, useEffect } from 'react';
import { ArrowLeft, Heart, MoreVertical, Minus, Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import ProductCard from '../../../components/marketplace/ProductCard';
import { ProductService, Product } from '../../../lib/services/products';

interface SimilarProduct {
  id: string;
  name: string;
  supplier: string;
  price: number;
  unit: string;
  image?: string;
  isFavorite: boolean;
}

export default function ItemDetails() {
  const navigate = useNavigate();
  const { productId } = useParams<{ productId: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [similarProducts, setSimilarProducts] = useState<SimilarProduct[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProductDetails = async () => {
      if (!productId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const productData = await ProductService.getProductById(productId);
        setProduct(productData);

        if (productData) {
          setIsFavorite(productData.is_favorite || false);
          const similarData = await ProductService.getProductsByCategory(productData.category, 4);
          setSimilarProducts(
            similarData
              .filter(p => p.id !== productId) // Exclude the current product
              .map(p => ({
                id: p.id,
                name: p.name,
                supplier: p.supplier?.name || 'N/A',
                price: p.price,
                unit: p.unit,
                image: p.image,
                isFavorite: p.is_favorite || false,
              }))
          );
        }
      } catch (error) {
        console.error('Failed to fetch product details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProductDetails();
  }, [productId]);

  const handleQuantityChange = async (change: number) => {
    setIsLoading(true);
    const newQuantity = Math.max(1, quantity + change);
    setQuantity(newQuantity);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setIsLoading(false);
  };

  const handleSendOrder = () => {
    // This should eventually add the item to a cart or create an order
    navigate('/orders/send');
  };
  
  const handleSimilarProductQuantityChange = (prodId: string, change: number) => {
    console.log('Similar product quantity change:', prodId, change);
  };

  const handleSimilarProductFavoriteToggle = (prodId: string) => {
    console.log('Similar product favorite toggle:', prodId);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center">
        <p className="text-red-600 mb-4">Product not found.</p>
        <button onClick={() => navigate(-1)} className="px-4 py-2 bg-gray-200 rounded-lg">Go Back</button>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-white pb-32">
      <div className="relative h-[304px] bg-[#F6F7F6]">
        <div className="absolute top-4 left-4 z-10">
          <button 
            onClick={() => navigate(-1)}
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg"
          >
            <ArrowLeft className="w-6 h-6 text-[#111827]" />
          </button>
        </div>
        <div className="absolute top-4 right-4 z-10 flex gap-2">
          <button 
            onClick={() => setIsFavorite(!isFavorite)}
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg"
          >
            <Heart 
              className={`w-6 h-6 ${isFavorite ? 'fill-red-500 text-red-500' : 'text-[#111827]'}`}
            />
          </button>
          <button className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg">
            <MoreVertical className="w-6 h-6 text-[#111827]" />
          </button>
        </div>
        <img 
          src={product.image || 'https://via.placeholder.com/400x300'}
          alt={product.name}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="px-4 py-6 bg-[#FFFBFF]">
        <h1 className="text-[28px] leading-9 font-medium text-[#111827] mb-2">
          {product.name}
        </h1>
        <p className="text-[14px] leading-[17.5px] text-[#586159]">
          {product.description}
        </p>
      </div>

      <div className="border-t border-[#D7DBD7]">
        <div className="flex justify-between items-center px-4 py-4 border-b border-[#D7DBD7]">
          <span className="text-[14px] leading-[17.5px] text-[#586159]">Unit</span>
          <span className="text-[14px] leading-[17.5px] text-[#586159]">{product.unit}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-4 border-b border-[#D7DBD7]">
          <span className="text-[14px] leading-[17.5px] text-[#586159]">Price</span>
          <span className="text-[14px] leading-[17.5px] text-[#586159]">${product.price.toFixed(2)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-4 border-b border-[#D7DBD7]">
          <span className="text-[14px] leading-[17.5px] text-[#586159]">Status</span>
          <span className="text-[14px] leading-[17.5px] text-[#586159]">{product.status}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-4 border-b border-[#D7DBD7]">
          <span className="text-[14px] leading-[17.5px] text-[#586159]">Minimum Order</span>
          <span className="text-[14px] leading-[17.5px] text-[#586159]">{product.minimum_order}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-4 border-b border-[#D7DBD7]">
          <span className="text-[14px] leading-[17.5px] text-[#586159]">Brand</span>
          <span className="text-[14px] leading-[17.5px] text-[#586159]">{product.brand}</span>
        </div>
      </div>

      {product.supplier && (
        <button 
          onClick={() => navigate(`/marketplace/supplier/${product.supplier.name.toLowerCase().replace(/\s+/g, '-')}`)}
          className="w-full h-[88px] px-4 py-4 bg-[#F6F7F6] flex items-center gap-4"
        >
          <img
            src={product.supplier.logo || 'https://via.placeholder.com/56'}
            alt={product.supplier.name}
            className="w-14 h-14 rounded-full object-cover"
          />
          <span className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C]">
            {product.supplier.name}
          </span>
        </button>
      )}

      <div className="px-4 pt-10">
        <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-6">
          Frequently Ordered
        </h2>
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4">
          {similarProducts.map((p) => (
            <ProductCard
              key={p.id}
              {...p}
              isVertical
              quantity={1} // Default quantity for similar items
              onQuantityChange={handleSimilarProductQuantityChange}
              onFavoriteToggle={handleSimilarProductFavoriteToggle}
            />
          ))}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#E5E7EB] p-4">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => handleQuantityChange(-1)}
              className="w-10 h-10 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
              disabled={isLoading}
            >
              <Minus className="w-5 h-5" />
            </button>
            <span className="text-[17px] leading-5 font-medium w-8 text-center">
              {isLoading ? (
                <div className="w-4 h-4 border border-[#22C55E] border-t-transparent rounded-full animate-spin mx-auto" />
              ) : (
                quantity
              )}
            </span>
            <button
              onClick={() => handleQuantityChange(1)}
              className="w-10 h-10 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
              disabled={isLoading}
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
          <div className="text-right">
            <p className="text-[14px] leading-5 text-[#6B7280]">Subtotal</p>
            <p className="text-[17px] leading-5 font-medium text-[#111827]">
              ${(quantity * product.price).toFixed(2)}
            </p>
          </div>
        </div>
        <button
          onClick={handleSendOrder}
          className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium"
        >
          Send Order
        </button>
      </div>
    </div>
  );
}
