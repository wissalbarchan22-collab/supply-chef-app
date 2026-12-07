
import { useState, useEffect } from 'react';
import { Settings, UserPlus, Trash2, MessageSquare } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';

interface PreferenceOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PreferenceOverlay({ isOpen, onClose }: PreferenceOverlayProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { supplierId } = useParams();
  const [isWhatsAppSupplier, setIsWhatsAppSupplier] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && supplierId) {
      const fetchSupplierDetails = async () => {
        try {
          const businessData = localStorage.getItem('businessProfileData');
          if (businessData) {
            const { id } = JSON.parse(businessData);
            setBusinessId(id);
          }

          const { data, error } = await supabase
            .from('suppliers')
            .select('preferred_contact')
            .eq('id', supplierId)
            .maybeSingle();

          if (error && error.code !== 'PGRST116') throw error;
          setIsWhatsAppSupplier(data?.preferred_contact === 'whatsapp');
        } catch (error) {
          console.error('Error fetching supplier details:', error);
          setIsWhatsAppSupplier(false);
        }
      };

      fetchSupplierDetails();
    }
  }, [isOpen, supplierId]);

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/25 z-40"
        onClick={onClose}
      />

      <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[32px] z-50 animate-slide-up">
        <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto my-3" />
        
        <div className="p-4 space-y-4">
          <button 
            onClick={() => {
              onClose();
              navigate('/restaurant/chat_screens/chat-settings');
            }}
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 rounded-lg"
          >
            <Settings className="w-6 h-6 text-gray-900" />
            <span className="text-[17px] leading-5 text-gray-900">{t('preferenceOverlay.settings')}</span>
          </button>

          <button 
            onClick={() => {
              onClose();
              navigate('/restaurant/chat_screens/add-team-member');
            }}
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 rounded-lg"
          >
            <UserPlus className="w-6 h-6 text-gray-900" />
            <span className="text-[17px] leading-5 text-gray-900">{t('preferenceOverlay.addMember')}</span>
          </button>

          {isWhatsAppSupplier && businessId && supplierId && (
            <button 
              onClick={() => {
                onClose();
                navigate(`/restaurant/chat_screens/whatsapp-templates/${supplierId}`);
              }}
              className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 rounded-lg"
            >
              <MessageSquare className="w-6 h-6 text-gray-900" />
              <span className="text-[17px] leading-5 text-gray-900">{t('preferenceOverlay.whatsappTemplates')}</span>
            </button>
          )}

          <button 
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 rounded-lg"
          >
            <Trash2 className="w-6 h-6 text-red-600" />
            <span className="text-[17px] leading-5 text-red-600">{t('preferenceOverlay.deleteChat')}</span>
          </button>
        </div>
      </div>
    </>
  );
}
