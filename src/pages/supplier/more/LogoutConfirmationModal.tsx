import React, { useRef } from 'react';
import { CSSTransition } from 'react-transition-group';

interface LogoutConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const LogoutConfirmationModal: React.FC<LogoutConfirmationModalProps> = ({ isOpen, onClose, onConfirm }) => {
  const modalRef = useRef(null);
  return (
    <CSSTransition
      nodeRef={modalRef}
      in={isOpen}
      timeout={300}
      classNames="overlay-fade"
      unmountOnExit
    >
      <div ref={modalRef} className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center">
        <div className="bg-white p-6 rounded-lg shadow-xl text-center max-w-sm w-full mx-4">
          <h4 className="font-bold text-lg mb-3">Are you sure?</h4>
          <p className="text-gray-600 mb-5">
            You will be logged out of your account.
          </p>
          <div className="flex justify-center gap-4">
            <button
              onClick={onClose}
              className="px-6 py-2 rounded-lg border border-gray-300 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="px-6 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </CSSTransition>
  );
};

export default LogoutConfirmationModal;