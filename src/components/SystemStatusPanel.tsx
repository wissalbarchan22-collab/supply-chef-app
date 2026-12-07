import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import SupabaseConnectionStatus from './SupabaseConnectionStatus';
import DatabaseStatusIndicator from './DatabaseStatusIndicator';
import RealtimeStatusIndicator from './RealtimeStatusIndicator';

interface SystemStatusPanelProps {
  className?: string;
}

export default function SystemStatusPanel({ className = '' }: SystemStatusPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={`bg-white rounded-lg shadow-lg overflow-hidden ${className}`}>
      <div 
        className="px-4 py-3 flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <h3 className="font-medium text-gray-700">System Status</h3>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-gray-500" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-500" />
        )}
      </div>
      
      {isExpanded && (
        <div className="px-4 py-3 border-t border-gray-100 space-y-3">
          <SupabaseConnectionStatus showDetails />
          <DatabaseStatusIndicator showDetails />
          <RealtimeStatusIndicator showDetails />
          
          <div className="text-xs text-gray-500 mt-2">
            Last updated: {new Date().toLocaleTimeString()}
          </div>
        </div>
      )}
    </div>
  );
}