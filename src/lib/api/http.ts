import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { supabase } from '../supabase';
import { createLogger } from '../utils/logger';
import { handleError, createNetworkError, createServerError } from '../utils/errorHandler';
import { rateLimiter } from '../utils/security';

const logger = createLogger('http');

// Create axios instance with default config
const axiosInstance: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

// Request interceptor
axiosInstance.interceptors.request.use(
  async (config) => {
    // Rate limiting for API calls
    const endpoint = `${config.method}:${config.url}`;
    if (!rateLimiter.isAllowed(endpoint, 10, 1000)) {
      throw new Error('Too many requests. Please try again later.');
    }
    
    // Add authentication token if available
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Log request (without sensitive data)
    logger.debug(`Request: ${config.method?.toUpperCase()} ${config.url}`, {
      params: config.params,
      // Don't log request body for security
    });
    
    return config;
  },
  (error) => {
    logger.error('Request error:', error);
    return Promise.reject(handleError(error, 'http:request'));
  }
);

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => {
    // Log response (without sensitive data)
    logger.debug(`Response: ${response.status} ${response.config.url}`, {
      status: response.status,
      statusText: response.statusText,
      // Don't log response data for security
    });
    
    return response;
  },
  (error: AxiosError) => {
    // Handle network errors
    if (!error.response) {
      const networkError = createNetworkError(
        'Network error. Please check your connection and try again.',
        error
      );
      logger.error('Network error:', networkError);
      return Promise.reject(networkError);
    }
    
    // Handle server errors
    const errorMessage = (error.response.data as any)?.message || 'Server error. Please try again later.';
    const serverError = createServerError(
      errorMessage,
      error.response?.status,
      error
    );
    
    logger.error(`Response error: ${error.response?.status || 500} ${error.config?.url}`, {
      // Removing statusCode from here, as it's already encapsulated in serverError object
      statusText: error.response?.statusText,
      data: error.response?.data,
      serverError: serverError
    });
    
    return Promise.reject(serverError);
  }
);

/**
 * HTTP client for making API requests
 */
export const http = {
  /**
   * Make a GET request
   * 
   * @param url - Request URL
   * @param config - Axios request config
   * @returns Promise with response data
   */
  get: async <T = any>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.get(url, config);
      return response.data;
    } catch (error) {
      throw handleError(error, `http:get:${url}`);
    }
  },
  
  /**
   * Make a POST request
   * 
   * @param url - Request URL
   * @param data - Request data
   * @param config - Axios request config
   * @returns Promise with response data
   */
  post: async <T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.post(url, data, config);
      return response.data;
    } catch (error) {
      throw handleError(error, `http:post:${url}`);
    }
  },
  
  /**
   * Make a PUT request
   * 
   * @param url - Request URL
   * @param data - Request data
   * @param config - Axios request config
   * @returns Promise with response data
   */
  put: async <T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.put(url, data, config);
      return response.data;
    } catch (error) {
      throw handleError(error, `http:put:${url}`);
    }
  },
  
  /**
   * Make a PATCH request
   * 
   * @param url - Request URL
   * @param data - Request data
   * 
   * @param config - Axios request config
   * @returns Promise with response data
   */
  patch: async <T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.patch(url, data, config);
      return response.data;
    } catch (error) {
      throw handleError(error, `http:patch:${url}`);
    }
  },
  
  /**
   * Make a DELETE request
   * 
   * @param url - Request URL
   * @param config - Axios request config
   * @returns Promise with response data
   */
  delete: async <T = any>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.delete(url, config);
      return response.data;
    } catch (error) {
      throw handleError(error, `http:delete:${url}`);
    }
  }
};

export default http;