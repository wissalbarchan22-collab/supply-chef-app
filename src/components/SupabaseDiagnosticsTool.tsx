import { useState } from 'react';
import { Database, Server, Wifi, RefreshCw, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { connectionManager } from '../utils/supabaseConnectionManager';
import { supabase } from '../utils/supabase';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('SupabaseDiagnosticsTool');

interface DiagnosticsResult {
  timestamp: string;
  connection: {
    status: string;
    latency?: number;
    error?: string;
  };
  database: {
    tables: Record<string, boolean>;
    queries: Record<string, boolean>;
  };
  realtime: {
    connected: boolean;
    channels: number;
  };
  auth: {
    session: boolean;
  };
  environment: {
    variables: Record<string, boolean>;
  };
}

export default function SupabaseDiagnosticsTool() {
  const [results, setResults] = useState<DiagnosticsResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const runDiagnostics = async () => {
    setIsRunning(true);
    setShowResults(true);
    
    try {
      logger.info('Running Supabase diagnostics...');
      
      // Check connection
      const connectionStatus = await connectionManager.checkConnection();
      
      // Check database tables
      const tables = ['suppliers', 'inventory_items', 'orders', 'conversations', 'storage_areas'];
      const tableResults: Record<string, boolean> = {};
      
      for (const table of tables) {
        try {
          const { error } = await supabase.from(table as any).select('count').limit(1);
          tableResults[table] = !error;
        } catch {
          tableResults[table] = false;
        }
      }
      
      // Check queries
      const queryResults: Record<string, boolean> = {};
      
      // Test a join query
      try {
        const { error } = await supabase
          .from('orders')
          .select(`
            id,
            suppliers (
              name
            )
          `)
          .limit(1);
          
        queryResults['join'] = !error;
      } catch {
        queryResults['join'] = false;
      }
      
      // Test a filter query
      try {
        const { error } = await supabase
          .from('inventory_items')
          .select('id')
          .lt('quantity', 10)
          .limit(1);
          
        queryResults['filter'] = !error;
      } catch {
        queryResults['filter'] = false;
      }
      
      // Check realtime
      let realtimeConnected = false;
      try {
        const channel = supabase.channel('diagnostics');
        const status = await new Promise<string>((resolve) => {
          const timeout = setTimeout(() => resolve('timeout'), 5000);
          
          channel.subscribe((status) => {
            clearTimeout(timeout);
            resolve(status);
          });
        });
        
        realtimeConnected = status === 'SUBSCRIBED';
        supabase.removeChannel(channel);
      } catch {
        realtimeConnected = false;
      }
      
      // Check auth
      const { data: { session } } = await supabase.auth.getSession();
      
      // Check environment variables
      const envVars = {
        'VITE_SUPABASE_URL': !!import.meta.env.VITE_SUPABASE_URL,
        'VITE_SUPABASE_ANON_KEY': !!import.meta.env.VITE_SUPABASE_ANON_KEY,
        'NEXT_PUBLIC_SUPABASE_URL': !!import.meta.env.NEXT_PUBLIC_SUPABASE_URL,
        'NEXT_PUBLIC_SUPABASE_ANON_KEY': !!import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      };
      
      // Compile results
      const diagnosticsResult: DiagnosticsResult = {
        timestamp: new Date().toISOString(),
        connection: {
          status: connectionStatus.status,
          latency: connectionStatus.latency,
          error: connectionStatus.error
        },
        database: {
          tables: tableResults,
          queries: queryResults
        },
        realtime: {
          connected: realtimeConnected,
          channels: 0 // We don't have a way to get this currently
        },
        auth: {
          session: !!session
        },
        environment: {
          variables: envVars
        }
      };
      
      setResults(diagnosticsResult);
      logger.info('Diagnostics completed:', diagnosticsResult);
      
    } catch (error) {
      logger.error('Error running diagnostics:', error as Error);
      
      // Set error results
      setResults({
        timestamp: new Date().toISOString(),
        connection: {
          status: 'ERROR',
          error: error instanceof Error ? error.message : 'Unknown error'
        },
        database: {
          tables: {},
          queries: {}
        },
        realtime: {
          connected: false,
          channels: 0
        },
        auth: {
          session: false
        },
        environment: {
          variables: {}
        }
      });
    } finally {
      setIsRunning(false);
    }
  };

  const getStatusIcon = (status: boolean) => {
    return status ? (
      <CheckCircle className="w-4 h-4 text-green-500" />
    ) : (
      <XCircle className="w-4 h-4 text-red-500" />
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden">
      <div className="px-4 py-3 bg-blue-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-blue-600" />
          <h2 className="font-medium text-blue-800">Supabase Diagnostics Tool</h2>
        </div>
        <button
          onClick={runDiagnostics}
          disabled={isRunning}
          className="px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors disabled:bg-blue-300 flex items-center gap-1"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Running...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              Run Diagnostics
            </>
          )}
        </button>
      </div>
      
      {showResults && (
        <div className="p-4">
          {!results ? (
            <div className="flex items-center justify-center h-40">
              <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-blue-500" />
                  Connection Status
                </h3>
                <div className="bg-gray-50 p-3 rounded-md">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Status:</span>
                    <span className={
                      results.connection.status === 'CONNECTED' ? 'text-green-600' :
                      results.connection.status === 'RECONNECTING' ? 'text-yellow-600' :
                      'text-red-600'
                    }>
                      {results.connection.status}
                    </span>
                  </div>
                  {results.connection.latency !== undefined && (
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-gray-600">Latency:</span>
                      <span>{results.connection.latency}ms</span>
                    </div>
                  )}
                  {results.connection.error && (
                    <div className="mt-2 p-2 bg-red-50 rounded text-red-700 text-xs">
                      {results.connection.error}
                    </div>
                  )}
                </div>
              </div>
              
              <div>
                <h3 className="font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Database className="w-4 h-4 text-blue-500" />
                  Database
                </h3>
                <div className="bg-gray-50 p-3 rounded-md">
                  <h4 className="text-sm font-medium text-gray-600 mb-1">Tables:</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(results.database.tables).map(([table, status]) => (
                      <div key={table} className="flex items-center gap-2">
                        {getStatusIcon(status)}
                        <span className="text-sm">{table}</span>
                      </div>
                    ))}
                  </div>
                  
                  <h4 className="text-sm font-medium text-gray-600 mt-3 mb-1">Queries:</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(results.database.queries).map(([query, status]) => (
                      <div key={query} className="flex items-center gap-2">
                        {getStatusIcon(status)}
                        <span className="text-sm">{query}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-500" />
                  Realtime
                </h3>
                <div className="bg-gray-50 p-3 rounded-md">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(results.realtime.connected)}
                    <span className="text-sm">
                      {results.realtime.connected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-blue-500" />
                  Environment
                </h3>
                <div className="bg-gray-50 p-3 rounded-md">
                  <h4 className="text-sm font-medium text-gray-600 mb-1">Variables:</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {Object.entries(results.environment.variables).map(([variable, status]) => (
                      <div key={variable} className="flex items-center gap-2">
                        {getStatusIcon(status)}
                        <span className="text-sm">{variable}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="text-xs text-gray-500">
                Diagnostics run at: {new Date(results.timestamp).toLocaleString()}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
