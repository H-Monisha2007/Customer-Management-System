import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Bell,
    CheckCircle2,
    Trash2,
    Filter,
    Search,
    CheckCheck,
    AlertCircle,
    Clock,
    Building2,
    MessageSquare,
    ShieldAlert,
    User,
    Info,
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import {
    fetchNotificationsQuery,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    type NotificationResult,
} from '@/services/notificationService';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { formatDateTime, timeAgo } from '@/utils/format';
import type { Notification } from '@/types';

export default function NotificationsPage() {
    const { toast } = useToast();
    const navigate = useNavigate();
    const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [page, setPage] = useState(1);
    const [result, setResult] = useState<NotificationResult>({
        data: [],
        total: 0,
        unreadCount: 0,
        readCount: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 350);
        return () => clearTimeout(t);
    }, [search]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetchNotificationsQuery({
                filter,
                search: debouncedSearch,
                page,
                pageSize: 15,
            });
            setResult(res);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to load notifications');
        } finally {
            setLoading(false);
        }
    }, [filter, debouncedSearch, page]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleMarkRead = async (id: string) => {
        try {
            await markNotificationRead(id);
            toast('Notification marked as read', 'success');
            loadData();
        } catch (err) {
            toast(err instanceof Error ? err.message : 'Failed to mark as read', 'error');
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsRead();
            toast('All notifications marked as read', 'success');
            loadData();
        } catch (err) {
            toast(err instanceof Error ? err.message : 'Failed to mark all read', 'error');
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await deleteNotification(id);
            toast('Notification deleted', 'success');
            loadData();
        } catch (err) {
            toast(err instanceof Error ? err.message : 'Failed to delete notification', 'error');
        }
    };

    const getNotificationIcon = (title: string, type: string) => {
        const lower = title.toLowerCase();
        if (lower.includes('customer')) return <Building2 className="h-5 w-5 text-primary-500" />;
        if (lower.includes('ticket')) return <MessageSquare className="h-5 w-5 text-accent-500" />;
        if (lower.includes('password') || lower.includes('security')) return <ShieldAlert className="h-5 w-5 text-warning-500" />;
        if (lower.includes('user') || lower.includes('profile')) return <User className="h-5 w-5 text-success-500" />;
        if (type === 'error') return <AlertCircle className="h-5 w-5 text-danger-500" />;
        if (type === 'warning') return <AlertCircle className="h-5 w-5 text-warning-500" />;
        if (type === 'success') return <CheckCircle2 className="h-5 w-5 text-success-500" />;
        return <Info className="h-5 w-5 text-primary-500" />;
    };

    const handleNotificationNavigation = (n: Notification) => {
        if (!n.read) handleMarkRead(n.id);
        const title = n.title.toLowerCase();
        if (title.includes('customer')) {
            navigate('/customers');
        } else if (title.includes('ticket')) {
            navigate('/contact-admin');
        } else if (title.includes('profile') || title.includes('password')) {
            navigate('/profile');
        } else if (title.includes('user') || title.includes('role')) {
            navigate('/admin');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-secondary-800 dark:text-white flex items-center gap-2.5">
                        <Bell className="h-6 w-6 text-primary-600" /> Notifications
                    </h1>
                    <p className="text-sm text-secondary-500 dark:text-secondary-400">
                        System activity alerts and notifications
                    </p>
                </div>

                {result.unreadCount > 0 && (
                    <Button variant="outline" icon={CheckCheck} onClick={handleMarkAllRead}>
                        Mark All as Read
                    </Button>
                )}
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card>
                    <CardBody className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-secondary-500">All Notifications</p>
                            <p className="text-2xl font-bold text-secondary-800 dark:text-white">{result.total}</p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-600">
                            <Bell className="h-5 w-5" />
                        </div>
                    </CardBody>
                </Card>

                <Card>
                    <CardBody className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-secondary-500">Unread</p>
                            <p className="text-2xl font-bold text-danger-600 dark:text-danger-400">{result.unreadCount}</p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-danger-100 dark:bg-danger-900/30 text-danger-600">
                            <Clock className="h-5 w-5" />
                        </div>
                    </CardBody>
                </Card>

                <Card>
                    <CardBody className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-secondary-500">Read</p>
                            <p className="text-2xl font-bold text-success-600 dark:text-success-400">{result.readCount}</p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success-100 dark:bg-success-900/30 text-success-600">
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                    </CardBody>
                </Card>
            </div>

            {/* Filter and Search Bar */}
            <Card>
                <CardBody className="p-4 flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                        <Input
                            placeholder="Search notifications..."
                            icon={Search}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Select
                        value={filter}
                        onChange={(e) => {
                            setFilter(e.target.value as 'all' | 'unread' | 'read');
                            setPage(1);
                        }}
                        className="sm:w-44"
                    >
                        <option value="all">All ({result.total})</option>
                        <option value="unread">Unread ({result.unreadCount})</option>
                        <option value="read">Read ({result.readCount})</option>
                    </Select>
                </CardBody>
            </Card>

            {/* Main List / Table */}
            <Card>
                {loading ? (
                    <div className="p-6">
                        <TableSkeleton rows={5} />
                    </div>
                ) : error ? (
                    <EmptyState
                        icon={AlertCircle}
                        title="Unable to load notifications"
                        description={error}
                        action={<Button onClick={loadData}>Retry</Button>}
                    />
                ) : result.data.length === 0 ? (
                    <EmptyState
                        icon={Bell}
                        title={filter === 'unread' ? "You're all caught up!" : 'No notifications found'}
                        description={
                            filter === 'unread'
                                ? 'You have no unread notifications.'
                                : 'There are no notifications matching your filter criteria.'
                        }
                    />
                ) : (
                    <div className="divide-y divide-secondary-100 dark:divide-secondary-800">
                        {result.data.map((n) => (
                            <div
                                key={n.id}
                                className={`p-4 sm:p-5 flex items-start gap-4 transition-colors ${n.read
                                    ? 'hover:bg-secondary-50/50 dark:hover:bg-secondary-800/50'
                                    : 'bg-primary-50/40 dark:bg-primary-950/20 hover:bg-primary-50/70'
                                    }`}
                            >
                                <div className="mt-0.5 shrink-0 flex items-center justify-center h-9 w-9 rounded-xl bg-white dark:bg-secondary-800 border border-secondary-200 dark:border-secondary-700 shadow-xs">
                                    {getNotificationIcon(n.title, n.type)}
                                </div>

                                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => handleNotificationNavigation(n)}>
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <h3 className={`text-sm font-semibold ${n.read ? 'text-secondary-800 dark:text-secondary-200' : 'text-secondary-900 dark:text-white'}`}>
                                            {n.title}
                                        </h3>
                                        {!n.read && (
                                            <Badge color="primary" dot className="text-[10px]">
                                                New
                                            </Badge>
                                        )}
                                    </div>
                                    {n.message && (
                                        <p className="text-sm text-secondary-600 dark:text-secondary-400 mb-2">
                                            {n.message}
                                        </p>
                                    )}
                                    <p className="text-xs text-secondary-400">
                                        {formatDateTime(n.created_at)} ({timeAgo(n.created_at)})
                                    </p>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    {!n.read && (
                                        <button
                                            onClick={() => handleMarkRead(n.id)}
                                            className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-white dark:hover:bg-secondary-800"
                                            title="Mark as read"
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleDelete(n.id)}
                                        className="p-1.5 rounded-lg text-secondary-400 hover:text-danger-600 hover:bg-white dark:hover:bg-secondary-800"
                                        title="Delete notification"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && !error && result.total > 15 && (
                    <div className="p-4 border-t border-secondary-100 dark:border-secondary-800">
                        <Pagination
                            page={page}
                            totalPages={Math.ceil((filter === 'all' ? result.total : filter === 'unread' ? result.unreadCount : result.readCount) / 15)}
                            total={filter === 'all' ? result.total : filter === 'unread' ? result.unreadCount : result.readCount}
                            pageSize={15}
                            onPageChange={setPage}
                        />
                    </div>
                )}
            </Card>
        </div>
    );
}
