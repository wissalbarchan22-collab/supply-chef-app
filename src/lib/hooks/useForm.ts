import { useState, useCallback, ChangeEvent, FormEvent } from 'react';
import { z } from 'zod';
import { validateWithZod } from '../utils/validation';
import { createLogger } from '../utils/logger';

const logger = createLogger('useForm');

/**
 * Custom hook for form handling with validation
 * 
 * @param initialValues - Initial form values
 * @param schema - Zod schema for validation
 * @param onSubmit - Submit handler
 * @returns Form state and handlers
 */
export function useForm<T extends Record<string, any>>(
  initialValues: T,
  schema?: z.ZodType<T>,
  onSubmit?: (values: T) => void | Promise<void>
) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isValid, setIsValid] = useState<boolean>(true);

  // Validate form values
  const validate = useCallback((formValues: T): Record<string, string> => {
    if (!schema) return {};

    try {
      validateWithZod(schema, formValues);
      return {};
    } catch (error: any) {
      if (error.details && Array.isArray(error.details)) {
        const validationErrors: Record<string, string> = {};
        
        error.details.forEach((err: { path: string; message: string }) => {
          validationErrors[err.path] = err.message;
        });
        
        return validationErrors;
      }
      
      logger.error('Validation error:', error);
      return { form: 'Invalid form data' };
    }
  }, [schema]);

  // Handle input change
  const handleChange = useCallback((
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    
    // Handle different input types
    const newValue = type === 'checkbox' 
      ? (e.target as HTMLInputElement).checked 
      : type === 'number' 
        ? parseFloat(value) 
        : value;
    
    setValues(prev => ({ ...prev, [name]: newValue }));
    
    // Mark field as touched
    setTouched(prev => ({ ...prev, [name]: true }));
  }, []);

  // Handle blur event
  const handleBlur = useCallback((e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name } = e.target;
    
    // Mark field as touched
    setTouched(prev => ({ ...prev, [name]: true }));
    
    // Validate field
    const fieldErrors = validate(values);
    setErrors(fieldErrors);
    setIsValid(Object.keys(fieldErrors).length === 0);
  }, [validate, values]);

  // Set a specific field value
  const setFieldValue = useCallback((name: string, value: any) => {
    setValues(prev => ({ ...prev, [name]: value }));
  }, []);

  // Set a specific field error
  const setFieldError = useCallback((name: string, error: string) => {
    setErrors(prev => ({ ...prev, [name]: error }));
  }, []);

  // Set a specific field as touched
  const setFieldTouched = useCallback((name: string, isTouched: boolean = true) => {
    setTouched(prev => ({ ...prev, [name]: isTouched }));
  }, []);

  // Reset form
  const resetForm = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
    setIsSubmitting(false);
    setIsValid(true);
  }, [initialValues]);

  // Handle form submission
  const handleSubmit = useCallback(async (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    
    // Validate all fields
    const formErrors = validate(values);
    setErrors(formErrors);
    
    // Mark all fields as touched
    const allTouched = Object.keys(values).reduce(
      (acc, key) => ({ ...acc, [key]: true }),
      {}
    );
    setTouched(allTouched);
    
    // Check if form is valid
    const valid = Object.keys(formErrors).length === 0;
    setIsValid(valid);
    
    if (!valid) {
      return;
    }
    
    // Submit form
    if (onSubmit) {
      try {
        setIsSubmitting(true);
        await onSubmit(values);
      } catch (error) {
        logger.error('Form submission error:', error as Error);
        setErrors(prev => ({ ...prev, form: 'Form submission failed' }));
      } finally {
        setIsSubmitting(false);
      }
    }
  }, [onSubmit, validate, values]);

  return {
    values,
    errors,
    touched,
    isSubmitting,
    isValid,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setFieldError,
    setFieldTouched,
    resetForm,
    setValues
  };
}

export default useForm;