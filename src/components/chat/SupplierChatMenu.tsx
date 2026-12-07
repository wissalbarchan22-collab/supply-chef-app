import React from 'react';
import { Settings, Package, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface SupplierChatMenuProps {
  isOpen: boolean;
  onClose: () => void;
  chatId: string;
}

const SupplierChatMenu: React.FC<SupplierChatMenuProps> = ({ isOpen, onClose, chatId }) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  return (
      <div
        className="absolute top-full right-0 mt-2 w-60 bg-white rounded-md shadow-lg z-50 border border-gray-200"
      >
        <div className="py-1">
          <button
            onClick={() => {
              navigate(`/supplier/chat/${chatId}/settings`);
              onClose();
            }}
            className="w-full text-left flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
          >
            <Settings className="w-5 h-5 mr-3" />
            Settings
          </button>
          <button
            onClick={() => {
                navigate(`/supplier/customers/${chatId}/orders`);
                onClose();
            }}
            className="w-full text-left flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
          >
            <Package className="w-5 h-5 mr-3" />
            Customer orders
          </button>
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={onClose} // This should probably have its own logic for deleting
            className="w-full text-left flex items-center px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
          >
            <Trash2 className="w-5 h-5 mr-3" />
            Delete supplier chat
          </button>
        </div>
      </div>
  );
};

export default SupplierChatMenu;
