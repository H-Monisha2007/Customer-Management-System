import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
    getCustomerMetrics,
    getTicketMetrics,
    getOperationsMetrics,
} from '@/services/metricsService';

export interface SidebarCounts {
    customers: number;
    notifications: number;
    tickets: number;
    reports: number;
}

export function useSidebarCounts(): SidebarCounts {
    const { profile } = useAuth();
    const [counts, setCounts] = useState<SidebarCounts>({ customers: 0, notifications: 0, tickets: 0, reports: 0 });
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!profile) return;
        const isAdmin = profile.role === 'admin';
        const uid = profile.id;

        try {
            setError(null);
            // Use the same authoritative metrics source as the dashboard
            const [customerMetrics, ticketMetrics, opsMetrics] = await Promise.all([
                getCustomerMetrics(isAdmin, uid),
                getTicketMetrics(isAdmin, uid),
                getOperationsMetrics(uid), // Notifications are always user-scoped
            ]);

            setCounts({
                customers: customerMetrics.total,
                notifications: opsMetrics.unreadNotifications,
                tickets: ticketMetrics.open + ticketMetrics.inProgress,
                reports: 0, // Reports are generated on-demand, no pending count
            });
        } catch (err) {
            // Don't silently swallow errors — set error state but keep stale counts
            setError(err instanceof Error ? err.message : 'Failed to load counts');
            console.error('Sidebar counts error:', err);
        }
    }, [profile]);

    useEffect(() => {
        load();

        // Subscribe to realtime changes for live updates
        const channels = [
            supabase.channel('sidebar_customers').on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, load).subscribe(),
            supabase.channel('sidebar_notifications').on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, load).subscribe(),
            supabase.channel('sidebar_tickets').on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, load).subscribe(),
        ];

        return () => {
            channels.forEach((ch) => supabase.removeChannel(ch));
        };
    }, [load]);

    // expose error for potential future use in sidebar UI
    void error;

    return counts;
}
