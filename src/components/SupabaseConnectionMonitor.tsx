import { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, AlertTriangle, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { connectionManager, ConnectionDetails } from '../utils/supabaseConnectionManager';

interface SupabaseConnectionMonitorProps {
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  showOnlyOnError?: boolean;
}

export default function SupabaseConnectionMonitor({
  position = 'bottom-right',
  showOnlyOnError = false,
}: SupabaseConnectionMonitorProps) {
  const { t } = useTranslation();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionDetails>(connectionManager.getStatus());
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible,  setIsVisible]  = useState(true);

  useEffect(() => {
    if (!connectionManager.getStatus().lastChecked) connectionManager.initialize();
    const removeListener = connectionManager.addListener(status => setConnectionStatus(status));
    return () => { removeListener(); };
  }, []);

  if (showOnlyOnError && connectionStatus.status === 'CONNECTED') return null;
  if (!isVisible) return null;

  const positionClasses = {
    'top-right':    'top-4 right-4',
    'top-left':     'top-4 left-4',
    'bottom-right': 'bottom-24 right-4',
    'bottom-left':  'bottom-24 left-4',
  };

  const getStatusColor = () => {
    switch (connectionStatus.status) {
      case 'CONNECTED':    return 'text-green-500 bg-green-50';
      case 'DISCONNECTED': return 'text-red-500 bg-red-50';
      case 'RECONNECTING': return 'text-yellow-500 bg-yellow-50';
      case 'ERROR':        return 'text-red-500 bg-red-50';
      default:             return 'text-gray-500 bg-gray-50';
    }
  };

  const getStatusIcon = () => {
    switch (connectionStatus.status) {
      case 'CONNECTED':    return <Wifi className="w-5 h-5 text-green-500" />;
      case 'DISCONNECTED': return <WifiOff className="w-5 h-5 text-red-500" />;
      case 'RECONNECTING': return <RefreshCw className="w-5 h-5 text-yellow-500 animate-spin" />;
      case 'ERROR':        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      default:             return <WifiOff className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusLabel = () => {
    switch (connectionStatus.status) {
      case 'CONNECTED':    return t('connectionMonitor.status.connected');
      case 'DISCONNECTED': return t('connectionMonitor.status.disconnected');
      case 'RECONNECTING': return t('connectionMonitor.status.reconnecting');
      case 'ERROR':        return t('connectionMonitor.status.error');
      default:             return connectionStatus.status;
    }
  };

  return (
    <div className={`fixed ${positionClasses[position]} z-50 max-w-xs`}>
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className={`px-4 py-3 flex items-center justify-between ${getStatusColor()}`}>
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className="font-medium">{getStatusLabel()}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => connectionManager.checkConnection()} className="p-1 hover:bg-white/20 rounded-full" title={t('connectionMonitor.actions.refresh')}>
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={() => setIsExpanded(!isExpanded)} className="p-1 hover:bg-white/20 rounded-full" title={isExpanded ? t('connectionMonitor.actions.hideDetails') : t('connectionMonitor.actions.showDetails')}>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            <button onClick={() => setIsVisible(false)} className="p-1 hover:bg-white/20 rounded-full" title={t('connectionMonitor.actions.close')}>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 py-3 bg-white">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">{t('connectionMonitor.details.status')}</span>
                <span className={connectionStatus.status === 'CONNECTED' ? 'text-green-600' : connectionStatus.status === 'RECONNECTING' ? 'text-yellow-600' : 'text-red-600'}>
                  {connectionStatus.status}
                </span>
              </div>

              {connectionStatus.latency !== undefined && (
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('connectionMonitor.details.latency')}</span>
                  <span>{t('connectionMonitor.details.latencyMs', { ms: connectionStatus.latency })}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-gray-500">{t('connectionMonitor.details.lastChecked')}</span>
                <span>{connectionStatus.lastChecked.toLocaleTimeString()}</span>
              </div>

              {connectionStatus.status === 'RECONNECTING' && (
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('connectionMonitor.details.retryAttempt')}</span>
                  <span>{t('connectionMonitor.details.retryOf', { count: connectionStatus.retryCount, max: connectionStatus.maxRetries })}</span>
                </div>
              )}

              {connectionStatus.error && (
                <div className="mt-2 p-2 bg-red-50 rounded text-red-700 text-xs">
                  {connectionStatus.error}
                </div>
              )}
            </div>

            {(connectionStatus.status === 'DISCONNECTED' || connectionStatus.status === 'ERROR') && (
              <div className="mt-3">
                <button onClick={() => connectionManager.forceReconnect()} className="w-full py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors">
                  {t('connectionMonitor.actions.forceReconnect')}
                </button>
              </div>
            )}

            <div className="mt-3">
              <button onClick={async () => {
                const diagnostics = await connectionManager.runDiagnostics();
                console.log('Supabase Diagnostics:', diagnostics);
                alert(t('connectionMonitor.actions.diagnosticsLogged'));
              }} className="w-full py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
                {t('connectionMonitor.actions.runDiagnostics')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}