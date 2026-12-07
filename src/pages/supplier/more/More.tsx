import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { CSSTransition } from 'react-transition-group';
import { moreMenuItems, handleLogout } from './menu';
import LogoutConfirmationModal from './LogoutConfirmationModal';

interface MoreMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

const MoreMenu: React.FC<MoreMenuProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const overlayRef = useRef(null);
  const menuRef = useRef(null);

  const onLogoutClick = () => {
    setShowLogoutConfirm(true);
  };

  const onConfirmLogout = () => {
    handleLogout(navigate);
    onClose();
  };

  const onCancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  return (
    <>
      {/* Overlay */}
      <CSSTransition nodeRef={overlayRef} in={isOpen} timeout={300} classNames="overlay-fade" unmountOnExit>
        <div ref={overlayRef} className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={onClose} />
      </CSSTransition>

      {/* Bottom Sheet Menu */}
      <CSSTransition nodeRef={menuRef} in={isOpen} timeout={300} classNames="menu-slide" unmountOnExit>
        <div ref={menuRef} className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-lg z-50">
          {/* Handle bar like in your screenshot */}
          <div className="flex justify-center py-2">
            <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
          </div>

          {/* Menu items */}
          <ul className="p-4 space-y-2">
            {moreMenuItems.map((item, index) => (
              <li key={index}>
                <button
                  onClick={() => {
                    if (item.label === 'Log Out') {
                      onLogoutClick();
                    } else if (item.path) {
                      navigate(item.path);
                      onClose();
                    }
                  }}
                  className={`flex items-center w-full p-3 text-left rounded-lg transition ${
                    item.label === 'Log Out'
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <item.icon
                    className={`w-6 h-6 mr-3 ${
                      item.label === 'Log Out' ? 'text-red-600' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </CSSTransition>

      <LogoutConfirmationModal
        isOpen={showLogoutConfirm}
        onClose={onCancelLogout}
        onConfirm={onConfirmLogout}
      />
    </>
  );
};

export default MoreMenu;