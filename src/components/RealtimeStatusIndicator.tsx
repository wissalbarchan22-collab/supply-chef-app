import { useState, useEffect } from 'react';
import { Radio, RefreshCw } from 'lucide-react';
import { RealtimeService } from '../lib/services/realtime';

interface RealtimeStatusIndicatorProps {
  showDetails?: boolean;
  className?: string;
}

export default function RealtimeStatusIndicator({
  showDetails = false,
  className = ''
}: RealtimeStatusIndicatorProps) {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [activeChannels, setActiveChannels] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const connected = await RealtimeService.checkRealtimeConnection();
      setIsConnected(connected);
      setActiveChannels(RealtimeService.getActiveChannelCount());
    } catch (error) {
      console.error('Error checking realtime status:', error);
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
    
    // Set up interval to check status periodically
    const interval = setInterval(checkStatus, 60000); // Check every minute
    
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {isConnected === null ? (
        <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
      ) : isConnected ? (
        <Radio className="w-4 h-4 text-green-500" />
      ) : (
        <Radio className="w-4 h-4 text-red-500" />
      )}
      
      <span className={`text-sm ${isConnected ? 'text-green-500' : 'text-red-500'}`}>
        {isConnected ? 'Realtime Connected' : 'Realtime Disconnected'}
      </span>
      
      {showDetails && isConnected && (
        <span className="text-xs text-gray-500">
          ({activeChannels} active {activeChannels === 1 ? 'channel' : 'channels'})
        </span>
      )}
      
      <button 
        onClick={checkStatus}
        className="p-1 hover:bg-gray-100 rounded-full"
        title="Refresh realtime status"
      >
        <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-gray-400' : 'text-gray-500'}`} />
      </button>
    </div>
  );
}