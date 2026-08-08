import { type InputHTMLAttributes, forwardRef } from 'react';
import { classNames } from '@/utils/validation';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ComponentType<{ className?: string }>;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon: Icon, hint, className, id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-secondary-700 mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          {Icon && (
            <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-secondary-400 pointer-events-none" />
          )}
          <input
            ref={ref}
            id={inputId}
            className={classNames(
              'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 transition-colors',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500',
              Icon && 'pl-10',
              error ? 'border-danger-300 focus:ring-danger-500 focus:border-danger-500' : 'border-secondary-300',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p className="mt-1 text-xs text-danger-600">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-xs text-secondary-400">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';
