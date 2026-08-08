import { ChevronLeft, ChevronRight } from 'lucide-react';
import { classNames } from '@/utils/validation';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total: number;
  pageSize: number;
}

export function Pagination({ page, totalPages, onPageChange, total, pageSize }: PaginationProps) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-secondary-100">
      <p className="text-sm text-secondary-500">
        Showing <span className="font-medium text-secondary-700">{from}</span>–
        <span className="font-medium text-secondary-700">{to}</span> of{' '}
        <span className="font-medium text-secondary-700">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className={classNames(
            'p-1.5 rounded-lg transition-colors',
            page <= 1 ? 'text-secondary-300 cursor-not-allowed' : 'text-secondary-600 hover:bg-secondary-100'
          )}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {Array.from({ length: Math.min(totalPages, 7) }).map((_, i) => {
          let pageNum = i + 1;
          if (totalPages > 7) {
            if (page > 4) pageNum = page - 3 + i;
            if (page > totalPages - 3) pageNum = totalPages - 6 + i;
          }
          if (pageNum < 1 || pageNum > totalPages) return null;
          return (
            <button
              key={pageNum}
              onClick={() => onPageChange(pageNum)}
              className={classNames(
                'min-w-[32px] h-8 px-2 rounded-lg text-sm font-medium transition-colors',
                pageNum === page ? 'bg-primary-600 text-white' : 'text-secondary-600 hover:bg-secondary-100'
              )}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className={classNames(
            'p-1.5 rounded-lg transition-colors',
            page >= totalPages ? 'text-secondary-300 cursor-not-allowed' : 'text-secondary-600 hover:bg-secondary-100'
          )}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
