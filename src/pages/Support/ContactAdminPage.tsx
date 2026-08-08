import { useState, useEffect, useCallback } from 'react';
import {
    MessageSquare, Plus, Search, Paperclip, Send, X, AlertCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
    fetchSupportTickets, createSupportTicket, replyToTicket, type TicketQuery, type CreateTicketInput
} from '@/services/supportTicketService';
import { logActivity } from '@/services/activityService';
import { createNotification, notifyAdmins } from '@/services/notificationService';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime, timeAgo } from '@/utils/format';
import type { SupportTicket, TicketCategory, TicketPriority, TicketStatus, CustomerAttachment } from '@/types';

const STATUS_BADGES: Record<TicketStatus, { color: 'primary' | 'warning' | 'success' | 'secondary'; label: string }> = {
    open: { color: 'warning', label: 'Open' },
    in_progress: { color: 'primary', label: 'In Progress' },
    resolved: { color: 'success', label: 'Resolved' },
    closed: { color: 'secondary', label: 'Closed' },
};

const PRIORITY_BADGES: Record<TicketPriority, { color: 'secondary' | 'primary' | 'warning' | 'danger'; label: string }> = {
    low: { color: 'secondary', label: 'Low' },
    medium: { color: 'primary', label: 'Medium' },
    high: { color: 'warning', label: 'High' },
    urgent: { color: 'danger', label: 'Urgent' },
};

export default function ContactAdminPage() {
    const { profile } = useAuth();
    const { toast } = useToast();

    const [tickets, setTickets] = useState<SupportTicket[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');

    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [ticketDetail, setTicketDetail] = useState<SupportTicket | null>(null);

    // New Ticket Form State
    const [subject, setSubject] = useState('');
    const [category, setCategory] = useState<TicketCategory>('general');
    const [priority, setPriority] = useState<TicketPriority>('medium');
    const [message, setMessage] = useState('');
    const [attachments, setAttachments] = useState<CustomerAttachment[]>([]);
    const [submitting, setSubmitting] = useState(false);

    // Reply State
    const [replyMsg, setReplyMsg] = useState('');
    const [replying, setReplying] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const query: TicketQuery = {
                search: search || undefined,
                status: statusFilter,
                priority: priorityFilter,
                page,
                pageSize: 10,
            };
            const res = await fetchSupportTickets(query);
            setTickets(res.data);
            setTotal(res.total);
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to load tickets';
            setError(msg);
            toast(msg, 'error');
        } finally {
            setLoading(false);
        }
    }, [search, statusFilter, priorityFilter, page, toast]);

    useEffect(() => { load(); }, [load]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const newAtts: CustomerAttachment[] = Array.from(files).map((f) => ({
            id: 'att-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            name: f.name,
            url: URL.createObjectURL(f),
            size: f.size,
            type: f.type,
            created_at: new Date().toISOString(),
        }));

        setAttachments((prev) => [...prev, ...newAtts]);
    };

    const removeAttachment = (id: string) => {
        setAttachments((prev) => prev.filter((a) => a.id !== id));
    };

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim() || !message.trim()) {
            toast('Please enter both subject and message', 'error');
            return;
        }

        setSubmitting(true);
        try {
            const input: CreateTicketInput = {
                subject: subject.trim(),
                category,
                priority,
                message: message.trim(),
                attachments,
            };
            const ticket = await createSupportTicket(input);
            await logActivity({ action: 'create', module: 'support', description: `Created support ticket: ${subject}` });
            await createNotification({ title: 'Support ticket submitted', message: `Your ticket regarding "${subject}" has been successfully created.`, type: 'success' });
            await notifyAdmins({ title: 'New support ticket received', message: `Ticket "${subject}" submitted.`, type: 'info' });
            toast('Support ticket created successfully', 'success');

            // Reset
            setSubject('');
            setCategory('general');
            setPriority('medium');
            setMessage('');
            setAttachments([]);
            setCreateModalOpen(false);
            load();
        } catch (err) {
            toast(err instanceof Error ? err.message : 'Failed to create ticket', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSendReply = async () => {
        if (!ticketDetail || !replyMsg.trim()) return;
        setReplying(true);
        try {
            const reply = await replyToTicket(ticketDetail.id, replyMsg.trim());
            await logActivity({ action: 'reply', module: 'support', description: `Replied to support ticket: ${ticketDetail.subject}` });
            await createNotification({ title: 'Ticket reply sent', message: `You replied to ticket: "${ticketDetail.subject}".`, type: 'info' });
            toast('Reply sent successfully', 'success');
            setReplyMsg('');
            setTicketDetail((prev) => {
                if (!prev) return null;
                return {
                    ...prev,
                    replies: [...(prev.replies || []), reply],
                    status: profile?.role === 'admin' ? 'in_progress' : prev.status,
                };
            });
            load();
        } catch (err) {
            toast(err instanceof Error ? err.message : 'Failed to send reply', 'error');
        } finally {
            setReplying(false);
        }
    };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-secondary-800">Contact Admin & Support</h1>
                    <p className="text-sm text-secondary-500">Submit tickets, request features, or get help from administration</p>
                </div>
                <Button icon={Plus} onClick={() => setCreateModalOpen(true)}>
                    New Support Ticket
                </Button>
            </div>

            {/* Filters */}
            <Card>
                <CardBody className="p-4 flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                        <Input
                            placeholder="Search tickets..."
                            icon={Search}
                            value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        />
                    </div>
                    <Select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        className="sm:w-40"
                    >
                        <option value="all">All Statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                    </Select>
                    <Select
                        value={priorityFilter}
                        onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
                        className="sm:w-40"
                    >
                        <option value="all">All Priorities</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                    </Select>
                </CardBody>
            </Card>

            {/* Tickets List / Table */}
            <Card>
                {loading ? (
                    <CardBody><TableSkeleton rows={6} /></CardBody>
                ) : error ? (
                    <EmptyState
                        icon={AlertCircle}
                        title="Failed to load support tickets"
                        description={error}
                        action={<Button onClick={load}>Retry</Button>}
                    />
                ) : tickets.length === 0 ? (
                    <EmptyState
                        icon={MessageSquare}
                        title="No support tickets found"
                        description="If you need help or have questions, submit a support ticket."
                        action={<Button icon={Plus} onClick={() => setCreateModalOpen(true)}>Create Ticket</Button>}
                    />
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-secondary-100 bg-secondary-50/50">
                                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Subject</th>
                                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Category</th>
                                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Priority</th>
                                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Status</th>
                                        <th className="hidden sm:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Created</th>
                                        <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-secondary-500">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-secondary-100">
                                    {tickets.map((t) => {
                                        const st = STATUS_BADGES[t.status] || { color: 'secondary', label: t.status };
                                        const pr = PRIORITY_BADGES[t.priority] || { color: 'secondary', label: t.priority };
                                        return (
                                            <tr key={t.id} className="hover:bg-secondary-50/50 transition-colors">
                                                <td className="px-5 py-3">
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-secondary-800 truncate">{t.subject}</p>
                                                        <p className="text-xs text-secondary-400 line-clamp-1">{t.message}</p>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3 text-sm text-secondary-600 capitalize">
                                                    {t.category.replace('_', ' ')}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <Badge color={pr.color} className="capitalize">{pr.label}</Badge>
                                                </td>
                                                <td className="px-5 py-3">
                                                    <Badge color={st.color} dot className="capitalize">{st.label}</Badge>
                                                </td>
                                                <td className="hidden sm:table-cell px-5 py-3 text-xs text-secondary-400">
                                                    {timeAgo(t.created_at)}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <Button size="sm" variant="outline" onClick={() => setTicketDetail(t)}>
                                                        View Ticket
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="p-4 border-t border-secondary-100">
                            <Pagination page={page} totalPages={Math.ceil(total / 10)} onPageChange={setPage} total={total} pageSize={10} />
                        </div>
                    </>
                )}
            </Card>

            {/* Create Ticket Modal */}
            <Modal open={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Create Support Ticket" size="lg">
                <form onSubmit={handleCreateTicket} className="space-y-4">
                    <Input
                        label="Subject"
                        placeholder="Brief summary of your inquiry or issue"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)}>
                            <option value="general">General Inquiry</option>
                            <option value="technical">Technical Support</option>
                            <option value="billing">Billing & Subscription</option>
                            <option value="feature_request">Feature Request</option>
                            <option value="bug_report">Bug Report</option>
                        </Select>

                        <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                        </Select>
                    </div>

                    <Textarea
                        label="Message"
                        placeholder="Describe your issue or request in detail..."
                        rows={5}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        required
                    />

                    <div>
                        <label className="block text-sm font-medium text-secondary-700 mb-1">Attachments</label>
                        <div className="flex items-center gap-3">
                            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-secondary-300 text-sm font-medium text-secondary-700 hover:bg-secondary-50 cursor-pointer">
                                <Paperclip className="h-4 w-4" /> Add Files
                                <input type="file" multiple onChange={handleFileUpload} className="hidden" />
                            </label>
                            <span className="text-xs text-secondary-400">Max 5MB per file</span>
                        </div>

                        {attachments.length > 0 && (
                            <div className="mt-2 space-y-1">
                                {attachments.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-secondary-100 text-xs">
                                        <span className="truncate font-medium text-secondary-700">{a.name}</span>
                                        <button type="button" onClick={() => removeAttachment(a.id)} className="text-danger-500 hover:text-danger-700">
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={submitting}>
                            Submit Ticket
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Ticket Detail & Reply Modal */}
            <Modal open={!!ticketDetail} onClose={() => setTicketDetail(null)} title="Support Ticket Details" size="xl">
                {ticketDetail && (
                    <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-secondary-100 pb-3">
                            <div>
                                <h3 className="text-lg font-bold text-secondary-800">{ticketDetail.subject}</h3>
                                <p className="text-xs text-secondary-400">Ticket ID: {ticketDetail.id} · {formatDateTime(ticketDetail.created_at)}</p>
                            </div>
                            <div className="flex gap-2">
                                <Badge color={PRIORITY_BADGES[ticketDetail.priority]?.color ?? 'secondary'} className="capitalize">
                                    {ticketDetail.priority}
                                </Badge>
                                <Badge color={STATUS_BADGES[ticketDetail.status]?.color ?? 'secondary'} dot className="capitalize">
                                    {STATUS_BADGES[ticketDetail.status]?.label ?? ticketDetail.status}
                                </Badge>
                            </div>
                        </div>

                        {/* Ticket original message */}
                        <div className="rounded-xl bg-secondary-50 p-4 space-y-2">
                            <div className="flex items-center gap-2">
                                <Avatar name={ticketDetail.user?.full_name ?? profile?.full_name ?? 'User'} size="sm" />
                                <div>
                                    <p className="text-sm font-medium text-secondary-800">{ticketDetail.user?.full_name ?? profile?.full_name ?? 'Customer'}</p>
                                    <p className="text-xs text-secondary-400">Original Inquiry</p>
                                </div>
                            </div>
                            <p className="text-sm text-secondary-700 whitespace-pre-wrap">{ticketDetail.message}</p>

                            {ticketDetail.attachments && ticketDetail.attachments.length > 0 && (
                                <div className="pt-2 border-t border-secondary-200/60">
                                    <p className="text-xs font-semibold text-secondary-500 mb-1">Attachments:</p>
                                    <div className="flex flex-wrap gap-2">
                                        {ticketDetail.attachments.map((att) => (
                                            <a key={att.id} href={att.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-secondary-200 text-xs text-primary-600 hover:underline">
                                                <Paperclip className="h-3 w-3" /> {att.name}
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Ticket Replies */}
                        <div className="space-y-3 pt-2">
                            <h4 className="text-sm font-bold text-secondary-800">Replies & Activity</h4>
                            {!ticketDetail.replies || ticketDetail.replies.length === 0 ? (
                                <p className="text-xs text-secondary-400 italic">No replies yet. An administrator will respond shortly.</p>
                            ) : (
                                ticketDetail.replies.map((rep) => {
                                    const isAdminReply = rep.user?.role === 'admin';
                                    return (
                                        <div key={rep.id} className={`rounded-xl p-4 ${isAdminReply ? 'bg-primary-50/70 border border-primary-100' : 'bg-secondary-50 border border-secondary-100'}`}>
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <div className="flex items-center gap-2">
                                                    <Avatar name={rep.user?.full_name ?? 'User'} src={rep.user?.avatar_url} size="sm" />
                                                    <div>
                                                        <p className="text-sm font-medium text-secondary-800">{rep.user?.full_name ?? 'User'}</p>
                                                        <p className="text-xs text-secondary-400">{isAdminReply ? 'Support Administrator' : 'Customer'}</p>
                                                    </div>
                                                </div>
                                                <span className="text-xs text-secondary-400">{formatDateTime(rep.created_at)}</span>
                                            </div>
                                            <p className="text-sm text-secondary-700 whitespace-pre-wrap">{rep.message}</p>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Reply Input Form */}
                        {ticketDetail.status !== 'closed' && (
                            <div className="pt-3 border-t border-secondary-100 space-y-3">
                                <Textarea
                                    placeholder="Write your reply here..."
                                    rows={3}
                                    value={replyMsg}
                                    onChange={(e) => setReplyMsg(e.target.value)}
                                />
                                <div className="flex justify-end">
                                    <Button icon={Send} loading={replying} onClick={handleSendReply}>
                                        Send Reply
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
}
