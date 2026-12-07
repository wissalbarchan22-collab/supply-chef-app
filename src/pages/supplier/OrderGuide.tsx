import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Loader2, AlertTriangle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useBusiness } from '../../lib/context/BusinessContext';
import ProductCard from '../../components/marketplace/ProductCard';
import EditableProductCard from '../../components/marketplace/EditableProductCard';
import EditOrderGuideOverlay from '../../components/marketplace/EditOrderGuideOverlay';
import { useOrderGuide, useToggleOrderGuideVisibility, useUpsertOrderGuideItem } from '../../lib/hooks/useOrderGuide';

// Embedded usage (desktop panel): all props are required.
// Standalone usage (mobile route /supplier/customers/:customerId/order-guide):
//   supplierBusinessId → resolved from BusinessContext
//   customerBusinessId → resolved from :customerId route param
//   isSupplierView     → automatically true
interface Props {
  embedded?: boolean;
  onClose?: () => void;
  supplierBusinessId?: string;
  customerBusinessId?: string;
  isSupplierView?: boolean;
}

export default function OrderGuide({
  embedded,
  onClose,
  supplierBusinessId: supplierBusinessIdProp,
  customerBusinessId: customerBusinessIdProp,
  isSupplierView = false,
}: Props) {
  const navigate = useNavigate();
  const { customerId: customerIdParam } = useParams<{ customerId: string }>();
  const { activeBusiness } = useBusiness();

  // Prefer explicit props (embedded/desktop), fall back to context + route param (standalone/mobile)
  const supplierBusinessId = supplierBusinessIdProp ?? activeBusiness?.id ?? '';
  const customerBusinessId = customerBusinessIdProp ?? customerIdParam ?? '';

  // Treat as supplier view when opened via the customer card route on mobile
  const isSupplier = isSupplierView || !!customerIdParam;

  const [searchQuery,    setSearchQuery]    = useState('');
  const [activeTab,      setActiveTab]      = useState('All');
  const [editMode,       setEditMode]       = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  // ── Data ──────────────────────────────────────────────────────────────────
  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useOrderGuide(supplierBusinessId, customerBusinessId);

  const toggleVisibility = useToggleOrderGuideVisibility(supplierBusinessId, customerBusinessId);
  const upsertItem       = useUpsertOrderGuideItem(supplierBusinessId, customerBusinessId);

  // ── Derived ───────────────────────────────────────────────────────────────
  const categories = ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean))) as string[]];

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
    (activeTab === 'All' || p.category === activeTab)
  );

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  const handleToggleVisible = (itemId: string, current: boolean) => {
    toggleVisibility.mutate({ itemId, isVisible: !current });
  };

  const queryClient = useQueryClient();

  const handleSaveOverride = (itemId: string, customPrice: number | null, customMinOrder: string | null) => {
    upsertItem.mutate(
      {
        supplier_business_id: supplierBusinessId,
        customer_business_id: customerBusinessId,
        item_id: itemId,
        is_visible: true,
        custom_price: customPrice,
        custom_min_order: customMinOrder,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: ['order-guide', 'customer', supplierBusinessId, customerBusinessId],
          });
        },
      }
    );
    setEditingProduct(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className={embedded ? 'flex flex-col h-full' : 'min-h-screen bg-white'}>

      <header className="sticky top-0 bg-white z-10 px-4 py-3 flex items-center justify-between border-b">
        <button onClick={handleBack}>
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-medium">Order guide</h1>
        {isSupplier ? (
          <button onClick={() => setEditMode(!editMode)} className="font-medium text-green-600">
            {editMode ? 'Done' : 'Edit'}
          </button>
        ) : (
          <div className="w-10" />
        )}
      </header>

      <div className={`p-4 ${embedded ? 'flex-1 overflow-y-auto' : ''}`}>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search.."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        <div className="flex space-x-4 border-b mb-4 overflow-x-auto">
          {categories.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`pb-2 whitespace-nowrap flex-shrink-0 ${activeTab === tab ? 'border-b-2 border-green-500 text-green-600' : 'text-gray-500'}`}>
              {tab}
            </button>
          ))}
        </div>

        {isLoading && (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-green-500 animate-spin" />
          </div>
        )}

        {isError && (
          <div className="flex items-center gap-2 text-red-500 py-6 px-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <p className="text-sm">{(error as Error)?.message ?? 'Failed to load order guide'}</p>
          </div>
        )}

        {!isLoading && !isError && (
          <div className="space-y-4 pb-20">
            {filteredProducts.map(product =>
              editMode && isSupplier
                ? (
                  <EditableProductCard
                    key={product.item_id}
                    product={{
                      id: product.item_id,
                      name: product.name,
                      supplier: product.brand ?? '',
                      price: product.display_price,
                      unit: product.unit,
                      image: product.image ?? '',
                      category: product.category ?? '',
                      isCustomized: product.is_customized,
                      customPrice: product.custom_price,
                      isVisible: product.is_visible,
                    }}
                    onEdit={() => setEditingProduct(product)}
                    onToggleVisible={() => handleToggleVisible(product.item_id, product.is_visible)}
                  />
                )
                : (
                  <ProductCard
                    key={product.item_id}
                    product={{
                      id: product.item_id,
                      name: product.name,
                      supplier: '',
                      price: product.display_price,
                      unit: product.unit,
                      image: product.image ?? '',
                      category: product.category ?? '',
                    }}
                    readonly={true}
                  />
                )
            )}

            {filteredProducts.length === 0 && (
              <p className="text-center text-gray-400 py-12 text-sm">No products found</p>
            )}
          </div>
        )}
      </div>

      <EditOrderGuideOverlay
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onSave={handleSaveOverride}
      />
    </div>
  );
}