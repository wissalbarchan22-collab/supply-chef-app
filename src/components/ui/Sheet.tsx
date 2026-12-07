import React from 'react';

interface SheetProps extends React.HTMLAttributes<HTMLDivElement> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const Sheet: React.FC<SheetProps> = ({ open, onOpenChange, children, ...props }) => {
  return (
    <div
      className={`fixed inset-0 z-50 transform transition-transform duration-300 ease-in-out
        ${open ? 'translate-x-0' : 'translate-x-full'}`}
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
      onClick={() => onOpenChange(false)}
      {...props}
    >
      <div
        className="absolute right-0 top-0 h-full w-3/4 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

interface SheetContentProps extends React.HTMLAttributes<HTMLDivElement> {
  side: 'top' | 'right' | 'bottom' | 'left';
}

const SheetContent: React.FC<SheetContentProps> = ({ side, className, children, ...props }) => {
  const sideClasses = {
    top: 'inset-x-0 top-0 border-b',
    right: 'inset-y-0 right-0 border-l',
    bottom: 'inset-x-0 bottom-0 border-t',
    left: 'inset-y-0 left-0 border-r',
  };
  return (
    <div
      className={`absolute bg-white z-50 shadow-lg ${sideClasses[side]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

const SheetHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={`flex flex-col space-y-2 text-center sm:text-left ${className}`} {...props}>
    {children}
  </div>
);

const SheetTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className, children, ...props }) => (
  <h2 className={`text-lg font-semibold text-gray-900 ${className}`} {...props}>
    {children}
  </h2>
);

export {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
};
