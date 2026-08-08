import { type ReactNode } from 'react';
import { classNames } from '@/utils/validation';

type Color = 'primary' | 'success' | 'warning' | 'danger' | 'secondary' | 'info';

interface BadgeProps {
  children: ReactNode;
  color?: Color;
  className?: string;
  dot?: boolean;
}

const colors: Record<Color, string> = {
  primary: 'bg-primary-50 text-primary-700 border-primary-200',
  success: 'bg-success-50 text-success-700 border-success-200',
  warning: 'bg-warning-50 text-warning-700 border-warning-200',
  danger: 'bg-danger-50 text-danger-700 border-danger-200',
  secondary: 'bg-secondary-100 text-secondary-700 border-secondary-200',
  info: 'bg-accent-50 text-accent-700 border-accent-200',
};

const dotColors: Record<Color, string> = {
  primary: 'bg-primary-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  danger: 'bg-danger-500',
  secondary: 'bg-secondary-500',
  info: 'bg-accent-500',
};

export function Badge({ children, color = 'secondary', className, dot }: BadgeProps) {
  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        colors[color],
        className
      )}
    >
      {dot && <span className={classNames('h-1.5 w-1.5 rounded-full', dotColors[color])} />}
      {children}
    </span>
  );
}
