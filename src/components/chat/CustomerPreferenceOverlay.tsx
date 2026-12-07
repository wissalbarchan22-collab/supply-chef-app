import { X, ChevronRight, FileText, Phone, BellOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const CustomerPreferenceOverlay = ({ isOpen, onClose, t }) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-end" onClick={onClose}>
      <div className="bg-white rounded-t-2xl w-full max-w-md p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-medium">Customer Preferences</h2>
          <button onClick={onClose} className="text-gray-500">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-2">
          <button 
            onClick={() => navigate('/supplier/order-guide')} 
            className="w-full flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-gray-900" />
              <span className="text-[17px] leading-5 text-gray-900">View Order Guide</span>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-500" />
          </button>

          <button className="w-full flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              <BellOff className="w-6 h-6 text-gray-900" />
              <span className="text-[17px] leading-5 text-gray-900">Mute Notifications</span>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-500" />
          </button>
          
          <button className="w-full flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              <Phone className="w-6 h-6 text-gray-900" />
              <span className="text-[17px] leading-5 text-gray-900">Call</span>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerPreferenceOverlay;
