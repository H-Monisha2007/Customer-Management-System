import { type ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';
import { classNames } from '@/utils/validation';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizes = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-secondary-900/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        className={classNames(
          'relative w-full bg-white rounded-2xl shadow-elevated animate-scale-in max-h-[90vh] flex flex-col',
          sizes[size]
        )}
      >
        {(title || description) && (
          <div className="flex items-start justify-between px-6 py-4 border-b border-secondary-100">
            <div>
              {title && <h2 className="text-lg font-semibold text-secondary-800">{title}</h2>}
              {description && <p className="mt-0.5 text-sm text-secondary-500">{description}</p>}
            </div>
            <button onClick={onClose} className="text-secondary-400 hover:text-secondary-600 transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-secondary-100 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
