import { renderHook, act } from '@testing-library/react';
import { useLocalStorage } from './useLocalStorage';

describe('useLocalStorage hook', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    window.localStorage.clear();
  });

  it('should initialize with the provided initial value', () => {
    const { result } = renderHook(() => useLocalStorage('test-key', 'initial value'));
    expect(result.current[0]).toBe('initial value');
  });

  it('should update the state and localStorage when setValue is called', () => {
    const { result } = renderHook(() => useLocalStorage('test-key', 'initial value'));
    
    act(() => {
      result.current[1]('new value');
    });
    
    expect(result.current[0]).toBe('new value');
    expect(window.localStorage.getItem('test-key')).toBe(JSON.stringify('new value'));
  });

  it('should retrieve existing values from localStorage', () => {
    // Set a value in localStorage
    window.localStorage.setItem('existing-key', JSON.stringify('existing value'));
    
    const { result } = renderHook(() => useLocalStorage('existing-key', 'initial value'));
    
    expect(result.current[0]).toBe('existing value');
  });

  it('should handle complex objects', () => {
    const complexObject = { foo: 'bar', baz: [1, 2, 3], qux: { nested: true } };
    
    const { result } = renderHook(() => useLocalStorage('complex-key', complexObject));
    
    expect(result.current[0]).toEqual(complexObject);
    
    const newComplexObject = { ...complexObject, foo: 'updated' };
    
    act(() => {
      result.current[1](newComplexObject);
    });
    
    expect(result.current[0]).toEqual(newComplexObject);
    expect(JSON.parse(window.localStorage.getItem('complex-key') || '')).toEqual(newComplexObject);
  });

  it('should handle function updates', () => {
    const { result } = renderHook(() => useLocalStorage('counter-key', 0));
    
    act(() => {
      result.current[1](prev => prev + 1);
    });
    
    expect(result.current[0]).toBe(1);
    expect(JSON.parse(window.localStorage.getItem('counter-key') || '')).toBe(1);
  });

  it('should handle localStorage errors gracefully', () => {
    // Mock localStorage.getItem to throw an error
    const originalGetItem = Storage.prototype.getItem;
    Storage.prototype.getItem = vi.fn(() => {
      throw new Error('getItem error');
    });
    
    const { result } = renderHook(() => useLocalStorage('error-key', 'fallback'));
    
    expect(result.current[0]).toBe('fallback');
    
    // Restore original method
    Storage.prototype.getItem = originalGetItem;
  });

  it('should handle localStorage setItem errors gracefully', () => {
    // Mock localStorage.setItem to throw an error
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = vi.fn(() => {
      throw new Error('setItem error');
    });
    
    const { result } = renderHook(() => useLocalStorage('error-key', 'initial'));
    
    act(() => {
      result.current[1]('updated');
    });
    
    // State should still update even if localStorage fails
    expect(result.current[0]).toBe('updated');
    
    // Restore original method
    Storage.prototype.setItem = originalSetItem;
  });
});