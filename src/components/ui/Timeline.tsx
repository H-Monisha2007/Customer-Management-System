import { useState } from 'react';
import {
  UserPlus, Pencil, Trash2, RefreshCw, UserCheck, FileText, Calendar,
  Bell, Activity as ActivityIcon, ChevronDown, ChevronRight, Clock,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { classNames } from '@/utils/validation';
import { formatDateTime, timeAgo } from '@/utils/format';
import type { CustomerTimelineWithUser } from '@/types';

interface TimelineEventMeta {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badgeColor: 'primary' | 'success' | 'warning' | 'danger' | 'secondary' | 'info';
}

const EVENT_META: Record<string, TimelineEventMeta> = {
  customer_created: { icon: UserPlus, color: 'bg-success-100 text-success-600', badgeColor: 'success' },
  customer_updated: { icon: Pencil, color: 'bg-primary-100 text-primary-600', badgeColor: 'primary' },
  customer_deleted: { icon: Trash2, color: 'bg-danger-100 text-danger-600', badgeColor: 'danger' },
  status_changed: { icon: RefreshCw, color: 'bg-warning-100 text-warning-600', badgeColor: 'warning' },
  assigned_user_changed: { icon: UserCheck, color: 'bg-accent-100 text-accent-600', badgeColor: 'info' },
  notes_added: { icon: FileText, color: 'bg-secondary-100 text-secondary-600', badgeColor: 'secondary' },
  follow_up_created: { icon: Calendar, color: 'bg-primary-100 text-primary-600', badgeColor: 'primary' },
  follow_up_completed: { icon: Bell, color: 'bg-success-100 text-success-600', badgeColor: 'success' },
  customer_reactivated: { icon: ActivityIcon, color: 'bg-success-100 text-success-600', badgeColor: 'success' },
  profile_updated: { icon: Pencil, color: 'bg-secondary-100 text-secondary-600', badgeColor: 'secondary' },
};

function getEventMeta(eventType: string): TimelineEventMeta {
  return EVENT_META[eventType] ?? { icon: ActivityIcon, color: 'bg-secondary-100 text-secondary-600', badgeColor: 'secondary' };
}

function formatEventLabel(eventType: string): string {
  return eventType
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

interface TimelineItemProps {
  entry: CustomerTimelineWithUser;
  isLast: boolean;
}

function TimelineItem({ entry, isLast }: TimelineItemProps) {
  const [expanded, setExpanded] = useState(false);
  const meta = getEventMeta(entry.event_type);
  const Icon = meta.icon;
  const hasDetails = !!(entry.previous_value || entry.new_value || entry.description);

  return (
    <div className="relative flex gap-4 pb-6">
      {!isLast && (
        <div className="absolute left-[19px] top-11 bottom-0 w-0.5 bg-secondary-200" />
      )}
      <div className={classNames('relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-4 ring-white', meta.color)}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge color={meta.badgeColor}>{formatEventLabel(entry.event_type)}</Badge>
          <span className="text-xs text-secondary-400 flex items-center gap-1">
            <Clock className="h-3 w-3" /> {formatDateTime(entry.created_at)}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Avatar name={entry.user?.full_name ?? 'Unknown'} src={entry.user?.avatar_url} size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-secondary-800 truncate">{entry.user?.full_name ?? 'Unknown'}</p>
            <p className="text-xs text-secondary-400">{timeAgo(entry.created_at)}</p>
          </div>
        </div>
        {entry.description && !hasDetails && (
          <p className="mt-2 text-sm text-secondary-600">{entry.description}</p>
        )}
        {hasDetails && (
          <div className="mt-2">
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700"
            >
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {expanded ? 'Hide details' : 'View details'}
            </button>
            {expanded && (
              <div className="mt-2 space-y-2 rounded-lg border border-secondary-200 bg-secondary-50/50 p-3 animate-slide-down">
                {entry.description && (
                  <p className="text-sm text-secondary-600">{entry.description}</p>
                )}
                {entry.previous_value && (
                  <div className="flex gap-2">
                    <span className="text-xs font-medium text-secondary-500 shrink-0 w-20">Previous:</span>
                    <span className="text-xs text-secondary-700 break-words">{entry.previous_value}</span>
                  </div>
                )}
                {entry.new_value && (
                  <div className="flex gap-2">
                    <span className="text-xs font-medium text-secondary-500 shrink-0 w-20">New:</span>
                    <span className="text-xs text-secondary-700 break-words">{entry.new_value}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface TimelineProps {
  entries: CustomerTimelineWithUser[];
  loading?: boolean;
}

export function Timeline({ entries, loading }: TimelineProps) {
  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-4">
            <div className="skeleton h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-3 w-48" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-100">
          <ActivityIcon className="h-7 w-7 text-secondary-400" />
        </div>
        <p className="mt-3 text-sm font-medium text-secondary-600">No timeline events yet</p>
        <p className="mt-1 text-xs text-secondary-400">Events will appear here as this customer is updated.</p>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {entries.map((entry, i) => (
        <TimelineItem key={entry.id} entry={entry} isLast={i === entries.length - 1} />
      ))}
    </div>
  );
}
