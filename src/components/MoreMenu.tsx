import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, HelpCircle, Settings } from 'lucide-react';

interface MoreMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MoreMenu({ isOpen, onClose }: MoreMenuProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const menuItems = [
    { 
      icon: Building2, 
      label: t('moreMenu.myBusiness'), 
      path: '/restaurant/my_business_screens/business-preferences'
    },
    { 
      icon: HelpCircle, 
      label: t('moreMenu.helpAndSupport'), 
      path: '/restaurant/help_and_support' 
    },
    { 
      icon: Settings, 
      label: t('moreMenu.settings'), 
      path: '/settings' 
    },
  ];

  const handleItemClick = (path: string) => {
    onClose();
    navigate(path);
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/25 z-40"
        onClick={onClose}
      />
      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[24px] max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto my-3" />
        
        <div className="p-4">
          {menuItems.map((item, index) => (
            <button
              key={index}
              onClick={() => handleItemClick(item.path)}
              className="w-full flex items-center gap-4 p-4 hover:bg-gray-50 rounded-lg"
            >
              <item.icon className="w-6 h-6 text-gray-900" />
              <span className="text-[17px] leading-5 text-gray-900">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
