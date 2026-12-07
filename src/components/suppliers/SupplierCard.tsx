
import { BookOpen, Clock, User, ChevronRight, MapPin } from 'lucide-react';
import { Supplier } from '../../lib/services/suppliers';

// Helpers
function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getAvatarBg(name: string) {
  const colors = ['#166534','#1E40AF','#9A3412','#065F46','#3730A3','#854D0E','#6B21A8'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

// The component itself
export default function SupplierCard({ supplier, navigate }: { supplier: Supplier; navigate: (path: string) => void }) {
  const supplierId = supplier.id;

  return (
    <div
      onClick={() => navigate(`/restaurant/chat_screens/supplier/${supplierId}`)}
      className="bg-white rounded-2xl border border-[#E5E7EB] cursor-pointer hover:border-green-300 hover:shadow-lg transition-all duration-200 overflow-hidden group"
    >
      {/* Card body */}
      <div className="p-4">
        <div className="flex items-start gap-3.5">
          {/* Avatar */}
          {supplier.logo ? (
            <img
              src={supplier.logo}
              alt={supplier.name}
              className="w-12 h-12 rounded-xl object-cover flex-shrink-0 shadow-sm"
            />
          ) : (
            <div
              className="w-12 h-12 rounded-xl flex-shrink-0 flex items-center justify-center text-white text-sm font-bold shadow-sm"
              style={{ background: getAvatarBg(supplier.name) }}
            >
              {getInitials(supplier.name)}
            </div>
          )}

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#111827] leading-snug truncate">
                {supplier.name}
              </h3>
              <ChevronRight className="w-4 h-4 text-[#D1D5DB] flex-shrink-0 mt-0.5 group-hover:text-[#22C55E] transition-colors" />
            </div>
            <p className="text-[13px] text-[#6B7280] mt-0.5 line-clamp-1">
              {supplier.description || 'Fournisseur de confiance'}
            </p>
            {supplier.city && (
              <div className="flex items-center gap-1 mt-1.5">
                <MapPin className="w-3 h-3 text-[#9CA3AF]" />
                <span className="text-[11px] text-[#9CA3AF] font-medium">{supplier.city}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-[#F3F4F6]" />

      {/* Action buttons */}
      <div className="px-4 py-3 flex items-center gap-2">
        <button
          onClick={e => {
            e.stopPropagation();
            navigate(`/supplier/catalog?supplierId=${supplierId}`);
          }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F0FDF4] text-[#166534] text-[12px] font-semibold hover:bg-[#DCFCE7] transition-colors border border-[#BBF7D0]"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Catalogue
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            navigate(`/restaurant/chat_screens/supplier-order-history?supplierId=${supplierId}`);
          }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#EFF6FF] text-[#1E40AF] text-[12px] font-semibold hover:bg-[#DBEAFE] transition-colors border border-[#BFDBFE]"
        >
          <Clock className="w-3.5 h-3.5" />
          Historique
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            navigate(`/restaurant/chat_screens/supplier/${supplierId}/profile`);
          }}
          className="flex items-center justify-center gap-1.5 w-9 h-9 rounded-xl bg-[#F9FAFB] text-[#374151] text-[12px] font-semibold hover:bg-[#F3F4F6] transition-colors border border-[#E5E7EB] flex-shrink-0"
        >
          <User className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
