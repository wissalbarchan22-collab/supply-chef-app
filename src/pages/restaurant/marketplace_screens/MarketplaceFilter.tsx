import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface FilterState {
  sortBy: 'highest' | 'lowest';
  supplierType: 'popular' | 'nearby';
  supplierName: string;
  productStatus: 'all' | 'unavailable' | 'available';
  categories: string[];
}

export default function MarketplaceFilter() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FilterState>({
    sortBy: 'highest',
    supplierType: 'popular',
    supplierName: 'all',
    productStatus: 'all',
    categories: []
  });

  const categories = [
    'Seafood',
    'Bakery & Pastry',
    'Produce',
    'Meat & Poultry',
    'Dairy & Eggs',
    'Grains & Pasta',
    'Beverages',
    'Frozen Foods',
    'Pantry Staples',
    'Snacks & Appetizers',
    'Paper Goods',
    'Cleaning Supplies'
  ];

  const handleApplyFilter = () => {
    // Here you would implement the actual filtering logic
    navigate('/restaurant/marketplace_screens/marketplace', { state: { filters } });
  };

  const handleClearAll = () => {
    setFilters({
      sortBy: 'highest',
      supplierType: 'popular',
      supplierName: 'all',
      productStatus: 'all',
      categories: []
    });
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[28px] leading-9 font-medium text-[#111827]">Filter</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-[88px]">
        <div className="p-4 space-y-8">
          {/* Sort by price */}
          <div>
            <h2 className="text-[20px] leading-6 font-medium text-[#111827] mb-4">Sort by price</h2>
            <div className="space-y-3">
              <button
                onClick={() => setFilters({ ...filters, sortBy: 'highest' })}
                className={`w-full p-4 rounded-lg border ${
                  filters.sortBy === 'highest'
                    ? 'border-[#22C55E] bg-[#F0FDF4]'
                    : 'border-[#E5E7EB] bg-white'
                } flex items-center justify-between`}
              >
                <span className="text-[#111827]">Highest price</span>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  filters.sortBy === 'highest'
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`} />
              </button>
              <button
                onClick={() => setFilters({ ...filters, sortBy: 'lowest' })}
                className={`w-full p-4 rounded-lg border ${
                  filters.sortBy === 'lowest'
                    ? 'border-[#22C55E] bg-[#F0FDF4]'
                    : 'border-[#E5E7EB] bg-white'
                } flex items-center justify-between`}
              >
                <span className="text-[#111827]">Lowest price</span>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  filters.sortBy === 'lowest'
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`} />
              </button>
            </div>
          </div>

          {/* Suppliers selection */}
          <div>
            <h2 className="text-[20px] leading-6 font-medium text-[#111827] mb-4">Suppliers selection</h2>
            <div className="space-y-3">
              <button
                onClick={() => setFilters({ ...filters, supplierType: 'popular' })}
                className={`w-full p-4 rounded-lg border ${
                  filters.supplierType === 'popular'
                    ? 'border-[#22C55E] bg-[#F0FDF4]'
                    : 'border-[#E5E7EB] bg-white'
                } flex items-center justify-between`}
              >
                <span className="text-[#111827]">Most Popular Supplier</span>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  filters.supplierType === 'popular'
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`} />
              </button>
              <button
                onClick={() => setFilters({ ...filters, supplierType: 'nearby' })}
                className={`w-full p-4 rounded-lg border ${
                  filters.supplierType === 'nearby'
                    ? 'border-[#22C55E] bg-[#F0FDF4]'
                    : 'border-[#E5E7EB] bg-white'
                } flex items-center justify-between`}
              >
                <span className="text-[#111827]">Nearby Supplier</span>
                <div className={`w-6 h-6 rounded-full border-2 ${
                  filters.supplierType === 'nearby'
                    ? 'border-[#22C55E] bg-[#22C55E]'
                    : 'border-[#D1D5DB]'
                }`} />
              </button>
            </div>
          </div>

          {/* Product status */}
          <div>
            <h2 className="text-[20px] leading-6 font-medium text-[#111827] mb-4">Product status</h2>
            <div className="flex flex-wrap gap-2">
              {['All', 'Unavailable', 'Available'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilters({ ...filters, productStatus: status.toLowerCase() as any })}
                  className={`px-4 py-2 rounded-full ${
                    filters.productStatus === status.toLowerCase()
                      ? 'bg-[#22C55E] text-white'
                      : 'bg-[#F3F4F6] text-[#111827]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <h2 className="text-[20px] leading-6 font-medium text-[#111827] mb-4">Category</h2>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setFilters({ ...filters, categories: [] })}
                className={`px-4 py-2 rounded-full ${
                  filters.categories.length === 0
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#F3F4F6] text-[#111827]'
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => {
                    const newCategories = filters.categories.includes(category)
                      ? filters.categories.filter(c => c !== category)
                      : [...filters.categories, category];
                    setFilters({ ...filters, categories: newCategories });
                  }}
                  className={`px-4 py-2 rounded-full ${
                    filters.categories.includes(category)
                      ? 'bg-[#22C55E] text-white'
                      : 'bg-[#F3F4F6] text-[#111827]'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB] flex gap-4">
        <button
          onClick={handleClearAll}
          className="flex-1 py-4 rounded-xl font-medium text-[#111827]"
        >
          Clear All
        </button>
        <button
          onClick={handleApplyFilter}
          className="flex-1 py-4 rounded-xl bg-[#22C55E] text-white font-medium"
        >
          Apply Filter
        </button>
      </div>
    </div>
  );
}