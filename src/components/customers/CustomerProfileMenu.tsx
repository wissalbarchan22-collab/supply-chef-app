import React, { useState } from 'react';
import { MoreVertical, Pencil, MessageSquare, Trash2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const CustomerProfileMenu = ({ customerId }: { customerId: string }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleEditClick = () => {
    setIsMenuOpen(false);
    navigate('/supplier/customers/edit-customer-profile');
  };

  const handleChatClick = () => {
    setIsMenuOpen(false);
    navigate(`/supplier/chat/${customerId}`);
  };

  const handleOrdersHistoryClick = () => {
    setIsMenuOpen(false);
    navigate(`/supplier/chat/${customerId}/order-history`);
  };

  return (
    <div className="absolute top-4 right-4">
      <div className="p-2 bg-white rounded-full shadow-md cursor-pointer" onClick={() => setIsMenuOpen(!isMenuOpen)}>
        <MoreVertical className="w-6 h-6 text-gray-800" />
      </div>
      {isMenuOpen && (
        <div className="absolute top-12 right-0 bg-white rounded-lg shadow-lg p-2 w-56 z-10">
          <ul>
            <li
              className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer rounded-md"
              onClick={handleOrdersHistoryClick}
            >
              <Clock className="w-4 h-4 mr-3" />
              <span>Orders history</span>
            </li>
            <li
              className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer rounded-md"
              onClick={handleEditClick}
            >
              <Pencil className="w-4 h-4 mr-3" />
              <span>Edit customer info</span>
            </li>
            <li
              className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer rounded-md"
              onClick={handleChatClick}
            >
              <MessageSquare className="w-4 h-4 mr-3" />
              <span>Open to chat</span>
            </li>
            <li
              className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer text-red-600 rounded-md"
              onClick={() => setIsMenuOpen(false)}
            >
              <Trash2 className="w-4 h-4 mr-3" />
              <span>Delete customer</span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default CustomerProfileMenu;
