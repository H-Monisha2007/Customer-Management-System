import { type ReactNode } from 'react';
import { classNames } from '@/utils/validation';

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}

export function Card({ children, className, hover }: CardProps) {
  return (
    <div
      className={classNames(
        'bg-white rounded-xl border border-secondary-200/60 shadow-card',
        hover && 'transition-shadow hover:shadow-soft',
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={classNames('px-5 py-4 border-b border-secondary-100', className)}>{children}</div>;
}

export function CardBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={classNames('p-5', className)}>{children}</div>;
}

export function CardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={classNames('text-base font-semibold text-secondary-800', className)}>{children}</h3>;
}
