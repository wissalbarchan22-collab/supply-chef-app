import { useState } from 'react';
import { ArrowLeft, RefreshCw, Database, Server, Wifi, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SupabaseDiagnosticsTool from '../../components/SupabaseDiagnosticsTool';
import { connectionManager } from '../../utils/supabaseConnectionManager';
import { supabase } from '../../utils/supabase';
import { DatabaseService } from '../../lib/services/database';
import { RealtimeService } from '../../lib/services/realtime';
import { useTranslation } from 'react-i18next';

export default function SupabaseDiagnostics() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);

  const runConnectionTests = async () => {
    setIsRunningTests(true);
    
    try {
      // Run comprehensive tests
      const results = {
        connection: await connectionManager.checkConnection(),
        database: await DatabaseService.runHealthCheck(),
        realtime: await RealtimeService.checkRealtimeConnection(),
        auth: await testAuthConnection(),
        storage: await testStorageConnection(),
        functions: await testFunctionsConnection(),
        performance: await testPerformance()
      };
      
      setTestResults(results);
    } catch (error) {
      console.error('Error running tests:', error);
      setTestResults({
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    } finally {
      setIsRunningTests(false);
    }
  };

  const testAuthConnection = async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      return { success: !error, session: !!data.session, error: error?.message };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  };

  const testStorageConnection = async () => {
    try {
      // Just check if we can list buckets
      const { data, error } = await supabase.storage.listBuckets();
      return { success: !error, buckets: data?.length || 0, error: error?.message };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  };

  const testFunctionsConnection = async () => {
    try {
      // We don't have a way to test functions directly without invoking one
      // So we'll just return a placeholder
      return { success: true, note: t('supabaseDiagnostics.functions.notTested') };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  };

  const testPerformance = async () => {
    try {
      const results = [];
      
      // Test simple query performance
      const simpleStart = performance.now();
      await supabase.from('suppliers').select('count').limit(1);
      const simpleEnd = performance.now();
      results.push({ name: t('supabaseDiagnostics.performance.simpleQuery'), time: simpleEnd - simpleStart });
      
      // Test join query performance
      const joinStart = performance.now();
      await supabase.from('orders').select(`
        id,
        suppliers (
          name
        )
      `).limit(5);
      const joinEnd = performance.now();
      results.push({ name: t('supabaseDiagnostics.performance.joinQuery'), time: joinEnd - joinStart });
      
      // Test filter query performance
      const filterStart = performance.now();
      await supabase.from('inventory_items').select('id').lt('quantity', 100).limit(10);
      const filterEnd = performance.now();
      results.push({ name: t('supabaseDiagnostics.performance.filterQuery'), time: filterEnd - filterStart });
      
      return {
        success: true,
        results,
        averageTime: results.reduce((sum, result) => sum + result.time, 0) / results.length
      };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 py-3 flex items-center gap-4 border-b border-gray-200 shadow-sm">
        <button onClick={() => navigate(-1)} className="text-gray-600">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-medium text-gray-900">{t('supabaseDiagnostics.title')}</h1>
      </header>
      
      <div className="max-w-4xl mx-auto p-4 space-y-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">{t('supabaseDiagnostics.connectionStatus.title')}</h2>
            <button
              onClick={() => connectionManager.checkConnection()}
              className="px-3 py-1 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors flex items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              {t('supabaseDiagnostics.connectionStatus.checkNow')}
            </button>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center gap-3">
              {connectionManager.getStatus().status === 'CONNECTED' ? (
                <Wifi className="w-6 h-6 text-green-500" />
              ) : connectionManager.getStatus().status === 'RECONNECTING' ? (
                <RefreshCw className="w-6 h-6 text-yellow-500 animate-spin" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-red-500" />
              )}
              
              <div>
                <h3 className="font-medium text-gray-900">
                  {connectionManager.getStatus().status === 'CONNECTED' ? t('supabaseDiagnostics.connectionStatus.connected') :
                   connectionManager.getStatus().status === 'RECONNECTING' ? t('supabaseDiagnostics.connectionStatus.reconnecting') :
                   t('supabaseDiagnostics.connectionStatus.disconnected')}
                </h3>
                <p className="text-sm text-gray-500">
                  {t('supabaseDiagnostics.connectionStatus.lastChecked', { time: connectionManager.getStatus().lastChecked.toLocaleTimeString() })}
                </p>
              </div>
            </div>
            
            {connectionManager.getStatus().error && (
              <div className="mt-3 p-3 bg-red-50 rounded-md text-red-700 text-sm">
                {connectionManager.getStatus().error}
              </div>
            )}
            
            {connectionManager.getStatus().status !== 'CONNECTED' && (
              <button
                onClick={() => connectionManager.forceReconnect()}
                className="mt-3 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
              >
                {t('supabaseDiagnostics.connectionStatus.forceReconnect')}
              </button>
            )}
          </div>
        </div>
        
        <SupabaseDiagnosticsTool />
        
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">{t('supabaseDiagnostics.connectionTests.title')}</h2>
            <button
              onClick={runConnectionTests}
              disabled={isRunningTests}
              className="px-3 py-1 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors flex items-center gap-1 disabled:bg-gray-100 disabled:text-gray-400"
            >
              {isRunningTests ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  {t('supabaseDiagnostics.connectionTests.running')}
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  {t('supabaseDiagnostics.connectionTests.runTests')}
                </>
              )}
            </button>
          </div>
          
          {testResults && (
            <div className="space-y-4">
              {testResults.error ? (
                <div className="p-4 bg-red-50 rounded-lg text-red-700">
                  <h3 className="font-medium mb-2">{t('supabaseDiagnostics.connectionTests.errorTitle')}</h3>
                  <p>{testResults.error}</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Database className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium text-gray-900">{t('supabaseDiagnostics.results.database')}</h3>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">{t('supabaseDiagnostics.results.status')}</span>
                          <span className={
                            testResults.database.status === 'healthy' ? 'text-green-600' :
                            testResults.database.status === 'degraded' ? 'text-yellow-600' :
                            'text-red-600'
                          }>
                            {testResults.database.status}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">{t('supabaseDiagnostics.results.message')}</span>
                          <span className="text-gray-900">{testResults.database.message}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Wifi className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium text-gray-900">{t('supabaseDiagnostics.results.realtime')}</h3>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">{t('supabaseDiagnostics.results.connected')}</span>
                        <span className={testResults.realtime ? 'text-green-600' : 'text-red-600'}>
                          {testResults.realtime ? t('supabaseDiagnostics.results.yes') : t('supabaseDiagnostics.results.no')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Server className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium text-gray-900">{t('supabaseDiagnostics.results.auth')}</h3>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">{t('supabaseDiagnostics.results.success')}</span>
                          <span className={testResults.auth.success ? 'text-green-600' : 'text-red-600'}>
                            {testResults.auth.success ? t('supabaseDiagnostics.results.yes') : t('supabaseDiagnostics.results.no')}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">{t('supabaseDiagnostics.results.session')}</span>
                          <span className={testResults.auth.session ? 'text-green-600' : 'text-gray-600'}>
                            {testResults.auth.session ? t('supabaseDiagnostics.results.active') : t('supabaseDiagnostics.results.none')}
                          </span>
                        </div>
                        {testResults.auth.error && (
                          <div className="text-red-600 text-sm">
                            {t('supabaseDiagnostics.results.error')} {testResults.auth.error}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Server className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium text-gray-900">{t('supabaseDiagnostics.results.storage')}</h3>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">{t('supabaseDiagnostics.results.success')}</span>
                          <span className={testResults.storage.success ? 'text-green-600' : 'text-red-600'}>
                            {testResults.storage.success ? t('supabaseDiagnostics.results.yes') : t('supabaseDiagnostics.results.no')}
                          </span>
                        </div>
                        {testResults.storage.buckets !== undefined && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">{t('supabaseDiagnostics.results.buckets')}</span>
                            <span className="text-gray-900">{testResults.storage.buckets}</span>
                          </div>
                        )}
                        {testResults.storage.error && (
                          <div className="text-red-600 text-sm">
                            {t('supabaseDiagnostics.results.error')} {testResults.storage.error}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {testResults.performance && testResults.performance.success && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <RefreshCw className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium text-gray-900">{t('supabaseDiagnostics.results.performance')}</h3>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm text-gray-600 font-medium">
                          <span>{t('supabaseDiagnostics.results.query')}</span>
                          <span>{t('supabaseDiagnostics.results.time')}</span>
                        </div>
                        {testResults.performance.results.map((result: any, index: number) => (
                          <div key={index} className="flex justify-between">
                            <span className="text-gray-600">{result.name}:</span>
                            <span className={
                              result.time < 100 ? 'text-green-600' :
                              result.time < 500 ? 'text-yellow-600' :
                              'text-red-600'
                            }>
                              {result.time.toFixed(2)}ms
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between font-medium pt-2 border-t border-gray-200">
                          <span className="text-gray-900">{t('supabaseDiagnostics.results.average')}</span>
                          <span className={
                            testResults.performance.averageTime < 100 ? 'text-green-600' :
                            testResults.performance.averageTime < 500 ? 'text-yellow-600' :
                            'text-red-600'
                          }>
                            {testResults.performance.averageTime.toFixed(2)}ms
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}