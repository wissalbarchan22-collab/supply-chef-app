/**
 * DOM utility functions
 */

/**
 * Get an element by ID
 * 
 * @param id - Element ID
 * @returns Element or null
 */
export function getElementById<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

/**
 * Query selector
 * 
 * @param selector - CSS selector
 * @param parent - Parent element
 * @returns Element or null
 */
export function querySelector<T extends HTMLElement = HTMLElement>(
  selector: string,
  parent: Element | Document = document
): T | null {
  return parent.querySelector(selector) as T | null;
}

/**
 * Query selector all
 * 
 * @param selector - CSS selector
 * @param parent - Parent element
 * @returns NodeList of elements
 */
export function querySelectorAll<T extends HTMLElement = HTMLElement>(
  selector: string,
  parent: Element | Document = document
): NodeListOf<T> {
  return parent.querySelectorAll(selector) as NodeListOf<T>;
}

/**
 * Create an element
 * 
 * @param tagName - Tag name
 * @param options - Element options
 * @returns Created element
 */
export function createElement<T extends HTMLElement = HTMLElement>(
  tagName: string,
  options?: {
    id?: string;
    className?: string;
    attributes?: Record<string, string>;
    innerHTML?: string;
    textContent?: string;
    style?: Partial<CSSStyleDeclaration>;
    parent?: HTMLElement;
  }
): T {
  const element = document.createElement(tagName) as T;
  
  if (options) {
    if (options.id) {
      element.id = options.id;
    }
    
    if (options.className) {
      element.className = options.className;
    }
    
    if (options.attributes) {
      Object.entries(options.attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    }
    
    if (options.innerHTML) {
      element.innerHTML = options.innerHTML;
    }
    
    if (options.textContent) {
      element.textContent = options.textContent;
    }
    
    if (options.style) {
      Object.assign(element.style, options.style);
    }
    
    if (options.parent) {
      options.parent.appendChild(element);
    }
  }
  
  return element;
}

/**
 * Add event listener
 * 
 * @param element - Element to add listener to
 * @param eventType - Event type
 * @param listener - Event listener
 * @param options - Event listener options
 * @returns Function to remove event listener
 */
export function addEventListener<K extends keyof HTMLElementEventMap>(
  element: HTMLElement,
  eventType: K,
  listener: (event: HTMLElementEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions
): () => void {
  element.addEventListener(eventType, listener as EventListener, options);
  
  return () => {
    element.removeEventListener(eventType, listener as EventListener, options);
  };
}

/**
 * Add multiple event listeners
 * 
 * @param element - Element to add listeners to
 * @param listeners - Event listeners
 * @returns Function to remove all event listeners
 */
export function addEventListeners(
  element: HTMLElement,
  listeners: Record<string, EventListener>
): () => void {
  const removeListeners: (() => void)[] = [];
  
  Object.entries(listeners).forEach(([eventType, listener]) => {
    element.addEventListener(eventType, listener);
    
    removeListeners.push(() => {
      element.removeEventListener(eventType, listener);
    });
  });
  
  return () => {
    removeListeners.forEach(remove => remove());
  };
}

/**
 * Get element position
 * 
 * @param element - Element to get position of
 * @returns Element position
 */
export function getElementPosition(element: HTMLElement): { top: number; left: number } {
  const rect = element.getBoundingClientRect();
  
  return {
    top: rect.top + window.scrollY,
    left: rect.left + window.scrollX
  };
}

/**
 * Get element dimensions
 * 
 * @param element - Element to get dimensions of
 * @returns Element dimensions
 */
export function getElementDimensions(element: HTMLElement): { width: number; height: number } {
  const rect = element.getBoundingClientRect();
  
  return {
    width: rect.width,
    height: rect.height
  };
}

/**
 * Check if an element is visible
 * 
 * @param element - Element to check
 * @returns Whether the element is visible
 */
export function isElementVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= window.innerHeight &&
    rect.right <= window.innerWidth
  );
}

/**
 * Check if an element is partially visible
 * 
 * @param element - Element to check
 * @returns Whether the element is partially visible
 */
export function isElementPartiallyVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  
  return (
    rect.top < window.innerHeight &&
    rect.bottom > 0 &&
    rect.left < window.innerWidth &&
    rect.right > 0
  );
}

/**
 * Scroll to element
 * 
 * @param element - Element to scroll to
 * @param options - Scroll options
 */
export function scrollToElement(
  element: HTMLElement,
  options?: {
    behavior?: ScrollBehavior;
    block?: ScrollLogicalPosition;
    inline?: ScrollLogicalPosition;
  }
): void {
  element.scrollIntoView({
    behavior: options?.behavior || 'smooth',
    block: options?.block || 'start',
    inline: options?.inline || 'nearest'
  });
}

/**
 * Scroll to top
 * 
 * @param behavior - Scroll behavior
 */
export function scrollToTop(behavior: ScrollBehavior = 'smooth'): void {
  window.scrollTo({
    top: 0,
    behavior
  });
}

/**
 * Scroll to bottom
 * 
 * @param behavior - Scroll behavior
 */
export function scrollToBottom(behavior: ScrollBehavior = 'smooth'): void {
  window.scrollTo({
    top: document.body.scrollHeight,
    behavior
  });
}

export default {
  getElementById,
  querySelector,
  querySelectorAll,
  createElement,
  addEventListener,
  addEventListeners,
  getElementPosition,
  getElementDimensions,
  isElementVisible,
  isElementPartiallyVisible,
  scrollToElement,
  scrollToTop,
  scrollToBottom
};