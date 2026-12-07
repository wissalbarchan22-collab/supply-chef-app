import React from 'react';
import { MessageSquare, Trash2, PieChart, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CustomerCardMenuOverlayProps {
  onClose: () => void;
  onChat: (customerId: string) => void;
  onDelete: () => void;
  customerId: string;
}

const CustomerCardMenuOverlay: React.FC<CustomerCardMenuOverlayProps> = ({
  onClose,
  onChat,
  onDelete,
  customerId,
}) => {
  const navigate = useNavigate();

  const handleChatClick = () => {
    onChat(customerId);
    navigate(`/supplier/chat/${customerId}`);
    onClose();
  };

  const handleOrdersHistoryClick = () => {
    navigate(`/supplier/chat/${customerId}/order-history`);
    onClose();
  };

  const handleOrdersAnalyticsClick = () => {
    navigate(`/supplier/customers/${customerId}/orders`);
    onClose();
  };

  return (
    <div 
      className="absolute right-4 top-14 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-20 border border-gray-100"
      onClick={(e) => e.stopPropagation()} // Prevent clicks inside from closing the menu immediately
    >
      <button 
        onClick={handleOrdersHistoryClick}
        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
      >
        <Clock className="w-4 h-4 mr-2" /> Orders history
      </button>
      <button 
        onClick={handleOrdersAnalyticsClick}
        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
      >
        <PieChart className="w-4 h-4 mr-2" /> Orders analytics
      </button>
      <button 
        onClick={handleChatClick}
        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
      >
        <MessageSquare className="w-4 h-4 mr-2" /> Open to chat
      </button>
      <button 
        onClick={onDelete}
        className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
      >
        <Trash2 className="w-4 h-4 mr-2" /> Delete customer
      </button>
    </div>
  );
};

export default CustomerCardMenuOverlay;
