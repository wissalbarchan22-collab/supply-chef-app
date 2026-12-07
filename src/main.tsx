import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter as Router } from 'react-router-dom';
import { store } from './store';
import App from './App';
import './index.css';
import { ErrorBoundary } from 'react-error-boundary';
import ErrorFallback from './components/layout/ErrorFallback';
import { initializeSupabase } from './utils/supabase';
import { connectionManager } from './utils/supabaseConnectionManager';
import { createLogger } from './lib/utils/logger';
import { I18nextProvider } from 'react-i18next';
import i18n from './i18n';
import { Providers } from './Providers';

const logger = createLogger('Application');

// Initialize Supabase connection
initializeSupabase()
  .then(() => {
    logger.info('Supabase initialized successfully');
    connectionManager.initialize();
    connectionManager.addListener((status) => {
      if (status.status === 'DISCONNECTED' || status.status === 'ERROR') {
        logger.warn('Supabase connection issue detected:', status);
      }
    });
  })
  .catch((error) => {
    logger.error('Failed to initialize Supabase:', error);
  });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Provider store={store}>
        <I18nextProvider i18n={i18n}>
          <Router>
            <Providers>
              <App />
            </Providers>
          </Router>
        </I18nextProvider>
      </Provider>
    </ErrorBoundary>
  </StrictMode>
);
