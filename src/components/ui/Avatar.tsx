import { classNames } from '@/utils/validation';
import { initials } from '@/utils/format';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-20 w-20 text-2xl',
};

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={classNames('rounded-full object-cover ring-2 ring-white', sizes[size], className)}
      />
    );
  }
  return (
    <div
      className={classNames(
        'rounded-full bg-gradient-to-br from-primary-500 to-accent-600 text-white font-semibold flex items-center justify-center ring-2 ring-white',
        sizes[size],
        className
      )}
    >
      {initials(name)}
    </div>
  );
}
