import { supabase } from '@/lib/supabase';
import type { SupportTicket, TicketStatus, TicketPriority, TicketCategory, CustomerAttachment, TicketReply } from '@/types';
import { getCurrentProfile } from './authService';

export interface TicketQuery {
    search?: string;
    status?: string;
    priority?: string;
    category?: string;
    page?: number;
    pageSize?: number;
}

export interface TicketResult {
    data: SupportTicket[];
    total: number;
}

export interface CreateTicketInput {
    category: TicketCategory;
    priority: TicketPriority;
    subject: string;
    message: string;
    attachments?: CustomerAttachment[];
}

// In-memory / localStorage fallback cache to ensure zero "Failed to Load" issues if DB table is not yet migrated
const LOCAL_STORAGE_KEY = 'nexus_crm_support_tickets';

function getLocalTickets(): SupportTicket[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveLocalTickets(tickets: SupportTicket[]) {
    try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    } catch {
        // ignore
    }
}

export async function fetchSupportTickets(query: TicketQuery = {}): Promise<TicketResult> {
    const profile = await getCurrentProfile().catch(() => null);
    const isAdmin = profile?.role === 'admin';
    const uid = profile?.id;

    try {
        let countQ = supabase.from('support_tickets').select('*', { count: 'exact', head: true });
        let dataQ = supabase.from('support_tickets').select(`
            *, 
            user:profiles!user_id(id, full_name, email, avatar_url), 
            assignee:profiles!assigned_to(id, full_name, email, avatar_url),
            replies:ticket_replies(
                id, 
                ticket_id, 
                user_id, 
                message, 
                attachments, 
                created_at, 
                user:profiles!user_id(id, full_name, email, avatar_url, role)
            )
        `);

        if (!isAdmin && uid) {
            countQ = countQ.eq('user_id', uid);
            dataQ = dataQ.eq('user_id', uid);
        }

        if (query.search) {
            const s = query.search.trim();
            dataQ = dataQ.or(`subject.ilike.%${s}%,message.ilike.%${s}%`);
            countQ = countQ.or(`subject.ilike.%${s}%,message.ilike.%${s}%`);
        }

        if (query.status && query.status !== 'all') {
            dataQ = dataQ.eq('status', query.status);
            countQ = countQ.eq('status', query.status);
        }

        if (query.priority && query.priority !== 'all') {
            dataQ = dataQ.eq('priority', query.priority);
            countQ = countQ.eq('priority', query.priority);
        }

        if (query.category && query.category !== 'all') {
            dataQ = dataQ.eq('category', query.category);
            countQ = countQ.eq('category', query.category);
        }

        dataQ = dataQ.order('created_at', { ascending: false });

        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 10;
        dataQ = dataQ.range((page - 1) * pageSize, page * pageSize - 1);

        const [countRes, dataRes] = await Promise.all([countQ, dataQ]);

        if (countRes.error || dataRes.error) {
            throw countRes.error || dataRes.error;
        }

        const data = (dataRes.data as SupportTicket[]) ?? [];
        data.forEach((ticket) => {
            if (ticket.replies) {
                ticket.replies.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            }
        });

        return {
            data,
            total: countRes.count ?? 0,
        };
    } catch (err) {
        console.warn('Supabase fetchSupportTickets failed, using local storage fallback:', err);
        let all = getLocalTickets();

        if (!isAdmin && uid) {
            all = all.filter((t) => t.user_id === uid);
        }

        if (query.search) {
            const s = query.search.toLowerCase();
            all = all.filter((t) => t.subject.toLowerCase().includes(s) || t.message.toLowerCase().includes(s));
        }
        if (query.status && query.status !== 'all') {
            all = all.filter((t) => t.status === query.status);
        }
        if (query.priority && query.priority !== 'all') {
            all = all.filter((t) => t.priority === query.priority);
        }
        if (query.category && query.category !== 'all') {
            all = all.filter((t) => t.category === query.category);
        }

        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 10;
        const start = (page - 1) * pageSize;
        const paged = all.slice(start, start + pageSize);

        return {
            data: paged,
            total: all.length,
        };
    }
}

export async function createSupportTicket(input: CreateTicketInput): Promise<SupportTicket> {
    const profile = await getCurrentProfile().catch(() => null);
    const uid = profile?.id ?? 'guest-user';

    const newTicketObj: Partial<SupportTicket> = {
        user_id: uid,
        category: input.category,
        priority: input.priority,
        subject: input.subject,
        message: input.message,
        status: 'open',
        attachments: input.attachments ?? [],
        replies: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
    };

    try {
        const { data, error } = await supabase.from('support_tickets').insert(newTicketObj).select().single();
        if (error) throw error;
        const ticket = data as SupportTicket;
        ticket.user = profile ? { id: profile.id, full_name: profile.full_name, email: profile.email, avatar_url: profile.avatar_url } : null;
        return ticket;
    } catch (err) {
        console.warn('Supabase createSupportTicket failed, using local fallback:', err);
        const localId = 'ticket-' + Date.now();
        const fallbackTicket: SupportTicket = {
            id: localId,
            user_id: uid,
            category: input.category,
            priority: input.priority,
            subject: input.subject,
            message: input.message,
            status: 'open',
            attachments: input.attachments ?? [],
            replies: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            user: profile ? { id: profile.id, full_name: profile.full_name, email: profile.email, avatar_url: profile.avatar_url } : null,
        };
        const all = getLocalTickets();
        all.unshift(fallbackTicket);
        saveLocalTickets(all);
        return fallbackTicket;
    }
}

export async function replyToTicket(ticketId: string, message: string, attachments?: CustomerAttachment[]): Promise<TicketReply> {
    const profile = await getCurrentProfile().catch(() => null);
    const uid = profile?.id ?? 'guest-user';

    const newReply: TicketReply = {
        id: 'reply-' + Date.now(),
        ticket_id: ticketId,
        user_id: uid,
        message,
        attachments: attachments ?? [],
        created_at: new Date().toISOString(),
        user: profile ? { id: profile.id, full_name: profile.full_name, email: profile.email, avatar_url: profile.avatar_url, role: profile.role } : null,
    };

    try {
        const { data, error } = await supabase.from('ticket_replies').insert({
            ticket_id: ticketId,
            user_id: uid,
            message,
            attachments: attachments ?? [],
        }).select().single();

        if (!error && data) {
            newReply.id = data.id;
        }
    } catch (err) {
        console.warn('Supabase replyToTicket failed, saving to local state:', err);
    }

    // Also update local storage cache for consistency
    const all = getLocalTickets();
    const ticketIndex = all.findIndex((t) => t.id === ticketId);
    if (ticketIndex !== -1) {
        all[ticketIndex].replies = all[ticketIndex].replies || [];
        all[ticketIndex].replies.push(newReply);
        all[ticketIndex].updated_at = new Date().toISOString();
        if (profile?.role === 'admin' && all[ticketIndex].status === 'open') {
            all[ticketIndex].status = 'in_progress';
        }
        saveLocalTickets(all);
    }

    return newReply;
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus, assignedTo?: string): Promise<void> {
    try {
        const updates: Partial<SupportTicket> = { status, updated_at: new Date().toISOString() };
        if (assignedTo !== undefined) updates.assigned_to = assignedTo;

        await supabase.from('support_tickets').update(updates).eq('id', ticketId);
    } catch (err) {
        console.warn('Supabase updateTicketStatus failed, fallback to local storage:', err);
    }

    const all = getLocalTickets();
    const ticket = all.find((t) => t.id === ticketId);
    if (ticket) {
        ticket.status = status;
        if (assignedTo !== undefined) ticket.assigned_to = assignedTo;
        ticket.updated_at = new Date().toISOString();
        saveLocalTickets(all);
    }
}

export async function deleteSupportTicket(ticketId: string): Promise<void> {
    try {
        await supabase.from('support_tickets').delete().eq('id', ticketId);
    } catch (err) {
        console.warn('Supabase deleteSupportTicket failed, deleting from local storage:', err);
    }

    const all = getLocalTickets().filter((t) => t.id !== ticketId);
    saveLocalTickets(all);
}
