import { useState, useEffect } from 'react';
import { getConnectionStatus, ConnectionStatus } from '../utils/supabase';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface SupabaseConnectionStatusProps {
  showDetails?: boolean;
  className?: string;
}

export default function SupabaseConnectionStatus({ 
  showDetails = false,
  className = ''
}: SupabaseConnectionStatusProps) {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const checkConnection = async () => {
    setLoading(true);
    try {
      const connectionStatus = await getConnectionStatus();
      setStatus(connectionStatus);
    } catch (error) {
      console.error('Error checking connection status:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkConnection();
    
    // Set up interval to check connection periodically
    const interval = setInterval(checkConnection, 60000); // Check every minute
    
    return () => clearInterval(interval);
  }, []);

  if (loading && !status) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-sm text-gray-500">Checking connection...</span>
      </div>
    );
  }

  if (!status) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <WifiOff className="w-4 h-4 text-red-500" />
        <span className="text-sm text-red-500">Connection status unknown</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {status.connected ? (
        <Wifi className="w-4 h-4 text-green-500" />
      ) : (
        <WifiOff className="w-4 h-4 text-red-500" />
      )}
      
      <span className={`text-sm ${status.connected ? 'text-green-500' : 'text-red-500'}`}>
        {status.connected ? 'Connected' : 'Disconnected'}
      </span>
      
      {showDetails && status.connected && (
        <span className="text-xs text-gray-500">
          ({status.latency}ms)
        </span>
      )}
      
      <button 
        onClick={checkConnection}
        className="p-1 hover:bg-gray-100 rounded-full"
        title="Refresh connection status"
      >
        <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-gray-400' : 'text-gray-500'}`} />
      </button>
      
      {showDetails && status.error && (
        <div className="text-xs text-red-500 mt-1">
          Error: {status.error}
        </div>
      )}
    </div>
  );
}