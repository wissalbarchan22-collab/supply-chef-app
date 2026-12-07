import { useState, useEffect } from 'react';
import { Database, ServerCrash, RefreshCw } from 'lucide-react';
import { DatabaseService } from '../lib/services/database';

interface DatabaseStatusIndicatorProps {
  showDetails?: boolean;
  className?: string;
}

export default function DatabaseStatusIndicator({
  showDetails = false,
  className = ''
}: DatabaseStatusIndicatorProps) {
  const [status, setStatus] = useState<'healthy' | 'degraded' | 'unhealthy' | 'unknown'>('unknown');
  const [details, setDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const healthCheck = await DatabaseService.runHealthCheck();
      setStatus(healthCheck.status);
      setDetails(healthCheck);
    } catch (error) {
      console.error('Error checking database status:', error);
      setStatus('unknown');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
    
    // Set up interval to check status periodically
    const interval = setInterval(checkStatus, 300000); // Check every 5 minutes
    
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = () => {
    switch (status) {
      case 'healthy':
        return 'text-green-500';
      case 'degraded':
        return 'text-yellow-500';
      case 'unhealthy':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'healthy':
        return 'Healthy';
      case 'degraded':
        return 'Degraded';
      case 'unhealthy':
        return 'Unhealthy';
      default:
        return 'Unknown';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'healthy':
        return <Database className={`w-4 h-4 ${getStatusColor()}`} />;
      case 'degraded':
      case 'unhealthy':
        return <ServerCrash className={`w-4 h-4 ${getStatusColor()}`} />;
      default:
        return <Database className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {getStatusIcon()}
      
      <span className={`text-sm ${getStatusColor()}`}>
        Database: {getStatusText()}
      </span>
      
      <button 
        onClick={checkStatus}
        className="p-1 hover:bg-gray-100 rounded-full"
        title="Refresh database status"
      >
        <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-gray-400' : 'text-gray-500'}`} />
      </button>
      
      {showDetails && details && (
        <div className="text-xs text-gray-500 mt-1">
          {details.message}
        </div>
      )}
    </div>
  );
}