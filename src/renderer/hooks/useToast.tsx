import { useState, useCallback, createContext, useContext, ReactNode } from 'react';
import { v4 as uuidv4 } from 'uuid';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
  icon?: ReactNode;
}

interface ToastOptions {
  type?: ToastType;
  duration?: number;
  icon?: ReactNode;
}

interface UseToastReturn {
  toasts: Toast[];
  addToast: (message: string, options?: ToastOptions) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  success: (message: string, duration?: number) => string;
  error: (message: string, duration?: number) => string;
  warning: (message: string, duration?: number) => string;
  info: (message: string, duration?: number) => string;
}

const DEFAULT_DURATION = 3000;
const MAX_TOASTS = 5;

export function useToast(): UseToastReturn {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);

  const addToast = useCallback((message: string, options: ToastOptions = {}): string => {
    const id = uuidv4();
    const duration = options.duration ?? DEFAULT_DURATION;

    const newToast: Toast = {
      id,
      message,
      type: options.type ?? 'info',
      duration,
      icon: options.icon,
    };

    setToasts(current => {
      // Limit number of toasts
      const updated = [...current, newToast];
      if (updated.length > MAX_TOASTS) {
        return updated.slice(-MAX_TOASTS);
      }
      return updated;
    });

    // Auto-remove toast after duration
    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }

    return id;
  }, [removeToast]);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const success = useCallback((message: string, duration?: number): string => {
    return addToast(message, { type: 'success', duration });
  }, [addToast]);

  const error = useCallback((message: string, duration?: number): string => {
    return addToast(message, { type: 'error', duration });
  }, [addToast]);

  const warning = useCallback((message: string, duration?: number): string => {
    return addToast(message, { type: 'warning', duration });
  }, [addToast]);

  const info = useCallback((message: string, duration?: number): string => {
    return addToast(message, { type: 'info', duration });
  }, [addToast]);

  return {
    toasts,
    addToast,
    removeToast,
    clearToasts,
    success,
    error,
    warning,
    info,
  };
}

// Context for sharing toasts across components
interface ToastContextValue extends UseToastReturn {}

const ToastContext = createContext<ToastContextValue | null>(null);

interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const toastValue = useToast();

  return (
    <ToastContext.Provider value={toastValue}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToastContext(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToastContext must be used within a ToastProvider');
  }
  return context;
}
