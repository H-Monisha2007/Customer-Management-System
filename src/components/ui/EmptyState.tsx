import { type ReactNode } from 'react';

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary-100">
        <Icon className="h-8 w-8 text-secondary-400" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-secondary-700">{title}</h3>
      {description && <p className="mt-1 text-sm text-secondary-400 max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
