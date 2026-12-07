import { useBusiness } from '../lib/context/BusinessContext';

interface SwitchBusinessOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (businessId: string) => void;
}

export default function SwitchBusinessOverlay({ 
  isOpen, 
  onClose, 
  onSelect,
}: SwitchBusinessOverlayProps) {
  const { businesses, activeBusiness } = useBusiness();

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/25 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto my-3" />
        
        <div className="p-4">
          <h2 className="font-switzer text-[22px] leading-[25px] font-medium text-[#3B403C] mb-2">
            Choose your added business
          </h2>
          <p className="font-switzer text-[14px] leading-[17.5px] text-[#586159] mb-6">
            Switch between your businesses to choose business location that you will work with.
          </p>

          <div className="space-y-4">
            {businesses.map((business) => {
              const isSelected = activeBusiness?.id === business.id;
              return (
                <button
                  key={business.id}
                  onClick={() => onSelect(business.id)}
                  className={`w-full flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    isSelected 
                      ? 'border-[#1D5E23] bg-[#F6F7F6]'
                      : 'border-[#EBEDEC] bg-[#F6F7F6]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img 
                      src={business.logo_url || 'https://via.placeholder.com/50'}
                      alt={business.name}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                    <span className="font-switzer text-[18px] leading-[22.5px] font-medium text-[#3B403C]">
                      {business.name}
                    </span>
                  </div>
                  <div className={`w-6 h-6 rounded-full border-2 ${
                    isSelected
                      ? 'border-[#1D5E23] bg-[#1D5E23]'
                      : 'border-[#D1D5DB]'
                  }`}>
                    {isSelected && (
                      <svg viewBox="0 0 24 24" fill="none" className="w-full h-full text-white">
                        <path 
                          d="M20 6L9 17L4 12" 
                          stroke="currentColor" 
                          strokeWidth="2" 
                          strokeLinecap="round" 
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </>
  );
}