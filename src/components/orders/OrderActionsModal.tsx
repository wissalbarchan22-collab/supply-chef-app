import { useState, useEffect } from 'react';
import { CheckCircle2, Pencil, XCircle } from 'lucide-react';
import useMediaQuery from '../../hooks/useMediaQuery';

interface OrderActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onEdit: () => void;
  onReject: () => void;
  anchorEl: HTMLElement | null;
}

export default function OrderActionsModal({
  isOpen,
  onClose,
  onConfirm,
  onEdit,
  onReject,
  anchorEl,
}: OrderActionsModalProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (anchorEl && isDesktop && isOpen) {
      const rect = anchorEl.getBoundingClientRect();
      const modalWidth = 220;
      let left = rect.left + window.scrollX - modalWidth + rect.width;
      if (left < 0) {
        left = rect.left + window.scrollX;
      }
      
      setPosition({
        top: rect.bottom + window.scrollY + 8,
        left: left,
      });
    }
  }, [anchorEl, isDesktop, isOpen]);

  const actions = [
    { label: 'Confirm order', icon: CheckCircle2, handler: onConfirm, color: 'text-green-600' },
    { label: 'Edit order', icon: Pencil, handler: onEdit, color: 'text-gray-800' },
    { label: 'Reject order', icon: XCircle, handler: onReject, color: 'text-red-600' },
  ];

  if (!isOpen) return null;

  if (isDesktop) {
    return (
      <div className="fixed inset-0 z-40" onClick={onClose}>
        <div
          style={{ top: position.top, left: position.left }}
          className="absolute bg-white rounded-xl shadow-lg z-50 w-56"
          onClick={(e) => e.stopPropagation()}
        >
          <ul className="p-2">
            {actions.map((action, index) => (
              <li key={index}>
                <button
                  onClick={() => { action.handler(); onClose(); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-base font-medium rounded-lg hover:bg-gray-100 ${action.color}`}
                >
                  <action.icon className="w-5 h-5" />
                  <span>{action.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={onClose}>
      <div
        className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl p-4 z-50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-4" />
        <ul className="space-y-1">
          {actions.map((action, index) => (
             <li key={index}>
                <button
                  onClick={() => { action.handler(); onClose(); }}
                  className={`w-full flex items-center gap-3 px-3 py-3 text-lg font-medium rounded-lg hover:bg-gray-100 ${action.color}`}
                >
                  <action.icon className="w-6 h-6" />
                  <span>{action.label}</span>
                </button>
              </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
