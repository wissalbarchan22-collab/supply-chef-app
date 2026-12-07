
import { useTranslation } from 'react-i18next';

interface WhatsAppStatusBadgeProps {
  isWhatsAppEnabled: boolean;
  hasInteractiveButtons?: boolean;
}

export default function WhatsAppStatusBadge({ isWhatsAppEnabled, hasInteractiveButtons = false }: WhatsAppStatusBadgeProps) {
  const { t } = useTranslation();
  if (!isWhatsAppEnabled) return null;
  
  return (
    <div className="flex items-center gap-2 px-3 py-1 bg-[#F0FDF4] rounded-full">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M8.00004 14.6667C11.6819 14.6667 14.6667 11.6819 14.6667 8.00004C14.6667 4.31814 11.6819 1.33337 8.00004 1.33337C4.31814 1.33337 1.33337 4.31814 1.33337 8.00004C1.33337 9.0947 1.60452 10.1267 2.08161 11.0347L1.41791 14.1707C1.37856 14.3657 1.46337 14.5641 1.63689 14.6632C1.81042 14.7623 2.02741 14.7451 2.18271 14.6187L5.02271 12.5987C5.93937 13.1867 6.93404 13.5227 8.00004 13.5227" stroke="#22C55E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M11.7334 9.60003L10.2667 8.13336C10.0667 7.93336 9.7334 7.93336 9.5334 8.13336L8.6667 9.00003C8.4667 9.20003 8.1334 9.20003 7.9334 9.00003C7.4667 8.53336 6.8667 7.93336 6.4 7.46669C5.9334 7.00003 5.3334 6.40003 4.8667 5.93336C4.6667 5.73336 4.6667 5.40003 4.8667 5.20003L5.7334 4.33336C5.9334 4.13336 5.9334 3.80003 5.7334 3.60003L4.2667 2.13336C4.0667 1.93336 3.7334 1.93336 3.5334 2.13336L2.8667 2.80003C2.2 3.46669 2.0667 4.46669 2.6 5.26669C3.4 6.53336 4.6 8.00003 6 9.40003C7.4 10.8 8.8667 12 10.1334 12.8C10.9334 13.3334 11.9334 13.2 12.6 12.5334L13.2667 11.8667C13.4667 11.6667 13.4667 11.3334 13.2667 11.1334L11.7334 9.60003Z" stroke="#22C55E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <div className="flex flex-col">
        <span className="text-xs font-medium text-[#166534]">{t('whatsAppStatusBadge.whatsApp')}</span>
        {hasInteractiveButtons && (
          <span className="text-[10px] text-[#166534]">{t('whatsAppStatusBadge.interactive')}</span>
        )}
      </div>
    </div>
  );
}
