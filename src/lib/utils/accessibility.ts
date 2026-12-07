/**
 * Accessibility utility functions
 */

/**
 * Focus first focusable element in a container
 * 
 * @param container - Container element
 * @returns Whether an element was focused
 */
export function focusFirstElement(container: HTMLElement): boolean {
  const focusableElements = getFocusableElements(container);
  
  if (focusableElements.length > 0) {
    focusableElements[0].focus();
    return true;
  }
  
  return false;
}

/**
 * Trap focus within a container
 * 
 * @param container - Container element
 * @returns Function to remove event listeners
 */
export function trapFocus(container: HTMLElement): () => void {
  const focusableElements = getFocusableElements(container);
  
  if (focusableElements.length === 0) {
    return () => {};
  }
  
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') {
      return;
    }
    
    // Shift + Tab
    if (event.shiftKey) {
      if (document.activeElement === firstElement) {
        lastElement.focus();
        event.preventDefault();
      }
    }
    // Tab
    else {
      if (document.activeElement === lastElement) {
        firstElement.focus();
        event.preventDefault();
      }
    }
  };
  
  document.addEventListener('keydown', handleKeyDown);
  
  return () => {
    document.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Get all focusable elements in a container
 * 
 * @param container - Container element
 * @returns Array of focusable elements
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(', ');
  
  return Array.from(container.querySelectorAll(selector)) as HTMLElement[];
}

/**
 * Announce a message to screen readers
 * 
 * @param message - Message to announce
 * @param politeness - Politeness level
 */
export function announce(
  message: string,
  politeness: 'polite' | 'assertive' = 'polite'
): void {
  // Find existing announcer
  let announcer = document.getElementById(`announcer-${politeness}`);
  
  // Create announcer if it doesn't exist
  if (!announcer) {
    announcer = document.createElement('div');
    announcer.id = `announcer-${politeness}`;
    announcer.setAttribute('aria-live', politeness);
    announcer.setAttribute('aria-atomic', 'true');
    announcer.setAttribute('role', 'status');
    announcer.style.position = 'absolute';
    announcer.style.width = '1px';
    announcer.style.height = '1px';
    announcer.style.padding = '0';
    announcer.style.margin = '-1px';
    announcer.style.overflow = 'hidden';
    announcer.style.clip = 'rect(0, 0, 0, 0)';
    announcer.style.whiteSpace = 'nowrap';
    announcer.style.border = '0';
    
    document.body.appendChild(announcer);
  }
  
  // Clear announcer
  announcer.textContent = '';
  
  // Set message after a short delay
  setTimeout(() => {
    announcer!.textContent = message;
  }, 50);
}

/**
 * Check if reduced motion is preferred
 * 
 * @returns Whether reduced motion is preferred
 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Check if high contrast is preferred
 * 
 * @returns Whether high contrast is preferred
 */
export function prefersHighContrast(): boolean {
  return window.matchMedia('(prefers-contrast: more)').matches;
}

/**
 * Check if dark mode is preferred
 * 
 * @returns Whether dark mode is preferred
 */
export function prefersDarkMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default {
  focusFirstElement,
  trapFocus,
  getFocusableElements,
  announce,
  prefersReducedMotion,
  prefersHighContrast,
  prefersDarkMode
};