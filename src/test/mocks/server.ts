import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// Set up MSW server
export const server = setupServer(...handlers);