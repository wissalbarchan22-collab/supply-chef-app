import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import ProductCard from '../../components/marketplace/ProductCard';
import EditableProductCard from '../../components/marketplace/EditableProductCard';
import EditProductOverlay from '../../components/marketplace/EditProductOverlay';

// Mock data for products
const products = [
  { id: 1, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
  { id: 2, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
  { id: 3, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
  { id: 4, name: 'Fresh Eggs', supplier: 'Happy Hens', price: 5.00, unit: 'dozen', image: '', category: 'Dairy & Eggs' },
  { id: 5, name: 'Wild Salmon', supplier: 'Ocean Fresh', price: 25.00, unit: 'kg', image: '', category: 'Seafood' },
  { id: 6, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
  { id: 7, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
  { id: 8, name: 'Organic Olive Oil', supplier: 'Green Farms Co', price: 15.00, unit: 'litre', image: '', category: 'Produce' },
];

const categories = ['All', 'Dairy & Eggs', 'Seafood', 'Produce'];

export default function OrderGuide() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [editMode, setEditMode] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
    (activeTab === 'All' || p.category === activeTab)
  );

  const handleEdit = (product) => {
    setEditingProduct(product);
  };

  const handleSave = () => {
    // Here you would typically save the changes to your backend
    setEditingProduct(null);
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 bg-white z-10 px-4 py-3 flex items-center justify-between border-b">
        <button onClick={() => navigate(-1)}>
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-medium">Order guide</h1>
        <button 
          onClick={() => setEditMode(!editMode)}
          className="font-medium text-green-600"
        >
          {editMode ? 'Done' : 'Edit'}
        </button>
      </header>

      <div className="p-4">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search.."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        <div className="flex space-x-4 border-b mb-4">
          {categories.map(tab => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-2 ${activeTab === tab ? 'border-b-2 border-green-500 text-green-600' : 'text-gray-500'}`}
            >
              {tab}
            </button>
          ))}
        </div>
        
        <div className="space-y-4 pb-20">
          {filteredProducts.map(product => 
            editMode ? (
              <EditableProductCard key={product.id} product={product} onEdit={handleEdit} />
            ) : (
              <ProductCard key={product.id} product={product} />
            )
          )}
        </div>
      </div>

      <EditProductOverlay
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onSave={handleSave}
        categories={categories.filter(c => c !== 'All')}
      />
    </div>
  );
}
