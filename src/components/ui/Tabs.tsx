import React, { useState } from 'react';

export interface Tab {
  id: string;
  label: React.ReactNode;
  content: React.ReactNode;
}

interface TabsProps {
  tabs?: Tab[];
  defaultTabId?: string;
  defaultValue?: string;
  onChange?: (tabId: string) => void;
  variant?: 'default' | 'pills' | 'underline';
  className?: string;
  children?: React.ReactNode;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  defaultTabId,
  defaultValue,
  onChange,
  variant = 'default',
  className = '',
  children
}) => {
  const [activeTabId, setActiveTabId] = useState(defaultValue || defaultTabId || tabs?.[0]?.id || '');

  const handleTabClick = (tabId: string) => {
    setActiveTabId(tabId);
    if (onChange) {
      onChange(tabId);
    }
  };

  if (children) {
    return (
      <div className={className}>
        {React.Children.map(children, child => {
          if (React.isValidElement(child)) {
            return React.cloneElement(child as React.ReactElement<any>, { activeTabId, setActiveTabId });
          }
          return child;
        })}
      </div>
    );
  }

  if (!tabs) return null;

  const getTabHeaderClasses = (tabId: string) => {
    const isActive = activeTabId === tabId;
    
    switch (variant) {
      case 'pills':
        return `px-4 py-2 rounded-full text-sm font-medium ${
          isActive
            ? 'bg-green-500 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        }`;
      case 'underline':
        return `px-4 py-2 text-sm font-medium border-b-2 ${
          isActive
            ? 'border-green-500 text-green-600'
            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
        }`;
      default:
        return `px-4 py-2 rounded-t-lg text-sm font-medium ${
          isActive
            ? 'bg-white border-l border-r border-t border-gray-200 text-green-600'
            : 'bg-gray-100 text-gray-500 hover:text-gray-700 hover:bg-gray-50 border border-transparent'
        }`;
    }
  };

  const activeTab = tabs.find(tab => tab.id === activeTabId);

  return (
    <div className={className}>
      <div className={`flex ${variant === 'underline' ? 'border-b border-gray-200' : ''}`}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={getTabHeaderClasses(tab.id)}
            onClick={() => handleTabClick(tab.id)}
            aria-selected={activeTabId === tab.id}
            role="tab"
            aria-controls={`tabpanel-${tab.id}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="mt-4" role="tabpanel" id={`tabpanel-${activeTabId}`}>
        {activeTab?.content}
      </div>
    </div>
  );
};

export const TabsList: React.FC<{ children: React.ReactNode; className?: string; activeTabId?: string; setActiveTabId?: (id: string) => void }> = ({ children, className = '', activeTabId, setActiveTabId }) => {
  return (
    <div className={`flex border-b border-gray-200 ${className}`}>
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child as React.ReactElement<any>, { activeTabId, setActiveTabId });
        }
        return child;
      })}
    </div>
  );
};

export const TabsTrigger: React.FC<{ value: string; children: React.ReactNode; className?: string; activeTabId?: string; setActiveTabId?: (id: string) => void }> = ({ value, children, className = '', activeTabId, setActiveTabId }) => {
  const isActive = activeTabId === value;
  return (
    <button
      onClick={() => setActiveTabId?.(value)}
      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
        isActive
          ? 'border-green-500 text-green-600'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
      } ${className}`}
    >
      {children}
    </button>
  );
};

export const TabsContent: React.FC<{ value: string; children: React.ReactNode; className?: string; activeTabId?: string }> = ({ value, children, className = '', activeTabId }) => {
  if (activeTabId !== value) return null;
  return <div className={className}>{children}</div>;
};

export default Tabs;