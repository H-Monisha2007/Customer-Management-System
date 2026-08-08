/**
 * ============================================================
 * ONE AUTHORITATIVE METRICS ENGINE
 * ============================================================
 *
 * Every dashboard metric, sidebar count, report summary, and chart
 * MUST consume calculations from this module. No ad-hoc counting
 * is permitted in React components or other services.
 *
 * DATA SOURCE MAP:
 *
 * Metric               → Table      → Column      → Filter                    → Calculation  → Scope
 * ───────────────────── ─ ────────── ─ ─────────── ─ ───────────────────────── ─ ──────────── ─ ──────
 * Total Customers       → customers  → *            → none                      → COUNT(*)     → admin=all, user=own
 * Lead Customers        → customers  → status       → status='lead'             → COUNT(*)     → admin=all, user=own
 * Active Customers      → customers  → status       → status='active'           → COUNT(*)     → admin=all, user=own
 * Inactive Customers    → customers  → status       → status='inactive'         → COUNT(*)     → admin=all, user=own
 * Churned Customers     → customers  → status       → status='churned'          → COUNT(*)     → admin=all, user=own
 * New Customers Today   → customers  → created_at   → created_at >= today start → COUNT(*)     → admin=all, user=own
 * New Customers Week    → customers  → created_at   → created_at >= week start  → COUNT(*)     → admin=all, user=own
 * New Customers Month   → customers  → created_at   → created_at >= month start → COUNT(*)     → admin=all, user=own
 *
 * Total Users           → profiles   → *            → none                      → COUNT(*)     → admin only
 * Active Users          → profiles   → status       → status='active'           → COUNT(*)     → admin only
 * Inactive Users        → profiles   → status       → status='inactive'         → COUNT(*)     → admin only
 * Admin Users           → profiles   → role         → role='admin'              → COUNT(*)     → admin only
 * Regular Users         → profiles   → role         → role='user'               → COUNT(*)     → admin only
 * New Users Today       → profiles   → created_at   → created_at >= today start → COUNT(*)     → admin only
 * New Users Week        → profiles   → created_at   → created_at >= week start  → COUNT(*)     → admin only
 * New Users Month       → profiles   → created_at   → created_at >= month start → COUNT(*)     → admin only
 *
 * Open Tickets          → support_tickets → status  → status='open'             → COUNT(*)     → admin=all, user=own
 * In Progress Tickets   → support_tickets → status  → status='in_progress'      → COUNT(*)     → admin=all, user=own
 * Resolved Tickets      → support_tickets → status  → status='resolved'         → COUNT(*)     → admin=all, user=own
 * Closed Tickets        → support_tickets → status  → status='closed'           → COUNT(*)     → admin=all, user=own
 * Urgent Tickets        → support_tickets → priority→ priority='urgent' + not closed → COUNT(*) → admin=all, user=own
 *
 * Unread Notifications  → notifications   → read    → read=false                → COUNT(*)     → owner only (RLS)
 * Pending Follow-ups    → follow_ups      → status  → status='pending'          → COUNT(*)     → admin=all, user=own
 *
 * Revenue               → (NO REAL TABLE) → N/A     → N/A                       → N/A          → ESTIMATE ONLY
 */

import { supabase } from '@/lib/supabase';

// ============================================================
// DATE UTILITIES — Shared, timezone-aware, used by ALL consumers
// ============================================================

export function startOfDay(d: Date): Date {
    const r = new Date(d);
    r.setHours(0, 0, 0, 0);
    return r;
}

export function startOfWeek(d: Date): Date {
    const r = startOfDay(d);
    const day = r.getDay();
    const diff = r.getDate() - day + (day === 0 ? -6 : 1);
    r.setDate(diff);
    return r;
}

export function startOfMonth(d: Date): Date {
    const r = new Date(d);
    r.setDate(1);
    r.setHours(0, 0, 0, 0);
    return r;
}

export function endOfDay(d: Date): Date {
    const r = new Date(d);
    r.setHours(23, 59, 59, 999);
    return r;
}

// ============================================================
// SAFE COUNT — reusable counter with error propagation
// ============================================================

interface CountOptions {
    table: string;
    filters?: Record<string, { op: string; value: string }>;
    /** If provided, adds user_id = uid (for non-admin scoping) */
    userId?: string;
}

async function safeCount(opts: CountOptions): Promise<number> {
    let q = supabase.from(opts.table).select('*', { count: 'exact', head: true });
    if (opts.userId) {
        q = q.eq('user_id', opts.userId);
    }
    if (opts.filters) {
        for (const [col, { op, value }] of Object.entries(opts.filters)) {
            q = q.filter(col, op, value);
        }
    }
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
}

// ============================================================
// CUSTOMER METRICS
// ============================================================

export interface CustomerMetrics {
    total: number;
    leads: number;
    active: number;
    inactive: number;
    churned: number;
    newToday: number;
    newThisWeek: number;
    newThisMonth: number;
}

export async function getCustomerMetrics(isAdmin: boolean, userId: string): Promise<CustomerMetrics> {
    const uid = isAdmin ? undefined : userId;
    const now = new Date();
    const todayStart = startOfDay(now).toISOString();
    const weekStart = startOfWeek(now).toISOString();
    const monthStart = startOfMonth(now).toISOString();

    const [total, leads, active, inactive, churned, newToday, newThisWeek, newThisMonth] = await Promise.all([
        safeCount({ table: 'customers', userId: uid }),
        safeCount({ table: 'customers', userId: uid, filters: { status: { op: 'eq', value: 'lead' } } }),
        safeCount({ table: 'customers', userId: uid, filters: { status: { op: 'eq', value: 'active' } } }),
        safeCount({ table: 'customers', userId: uid, filters: { status: { op: 'eq', value: 'inactive' } } }),
        safeCount({ table: 'customers', userId: uid, filters: { status: { op: 'eq', value: 'churned' } } }),
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: todayStart } } }),
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: weekStart } } }),
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: monthStart } } }),
    ]);

    return { total, leads, active, inactive, churned, newToday, newThisWeek, newThisMonth };
}

// ============================================================
// USER METRICS (Admin only — profiles table is globally readable)
// ============================================================

export interface UserMetrics {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    adminUsers: number;
    regularUsers: number;
    newUsersToday: number;
    newUsersThisWeek: number;
    newUsersThisMonth: number;
}

export async function getUserMetrics(): Promise<UserMetrics> {
    const now = new Date();
    const todayStart = startOfDay(now).toISOString();
    const weekStart = startOfWeek(now).toISOString();
    const monthStart = startOfMonth(now).toISOString();

    const [totalUsers, activeUsers, inactiveUsers, adminUsers, regularUsers, newUsersToday, newUsersThisWeek, newUsersThisMonth] = await Promise.all([
        safeCount({ table: 'profiles' }),
        safeCount({ table: 'profiles', filters: { status: { op: 'eq', value: 'active' } } }),
        safeCount({ table: 'profiles', filters: { status: { op: 'eq', value: 'inactive' } } }),
        safeCount({ table: 'profiles', filters: { role: { op: 'eq', value: 'admin' } } }),
        safeCount({ table: 'profiles', filters: { role: { op: 'eq', value: 'user' } } }),
        safeCount({ table: 'profiles', filters: { created_at: { op: 'gte', value: todayStart } } }),
        safeCount({ table: 'profiles', filters: { created_at: { op: 'gte', value: weekStart } } }),
        safeCount({ table: 'profiles', filters: { created_at: { op: 'gte', value: monthStart } } }),
    ]);

    return { totalUsers, activeUsers, inactiveUsers, adminUsers, regularUsers, newUsersToday, newUsersThisWeek, newUsersThisMonth };
}

// ============================================================
// SUPPORT TICKET METRICS
// ============================================================

export interface TicketMetrics {
    open: number;
    inProgress: number;
    resolved: number;
    closed: number;
    urgent: number;
}

export async function getTicketMetrics(isAdmin: boolean, userId: string): Promise<TicketMetrics> {
    const uid = isAdmin ? undefined : userId;

    const [open, inProgress, resolved, closed] = await Promise.all([
        safeCount({ table: 'support_tickets', userId: uid, filters: { status: { op: 'eq', value: 'open' } } }),
        safeCount({ table: 'support_tickets', userId: uid, filters: { status: { op: 'eq', value: 'in_progress' } } }),
        safeCount({ table: 'support_tickets', userId: uid, filters: { status: { op: 'eq', value: 'resolved' } } }),
        safeCount({ table: 'support_tickets', userId: uid, filters: { status: { op: 'eq', value: 'closed' } } }),
    ]);

    // Urgent: priority=urgent AND not closed
    let urgentQ = supabase.from('support_tickets').select('*', { count: 'exact', head: true }).eq('priority', 'urgent').neq('status', 'closed');
    if (uid) urgentQ = urgentQ.eq('user_id', uid);
    const { count: urgent, error } = await urgentQ;
    if (error) throw error;

    return { open, inProgress, resolved, closed, urgent: urgent ?? 0 };
}

// ============================================================
// OPERATIONS METRICS
// ============================================================

export interface OperationsMetrics {
    unreadNotifications: number;
    pendingFollowUps: number;
}

export async function getOperationsMetrics(userId: string): Promise<OperationsMetrics> {
    // Notifications are owner-scoped by RLS; we still filter by user_id for clarity
    const [unread, pending] = await Promise.all([
        safeCount({ table: 'notifications', userId: userId, filters: { read: { op: 'eq', value: 'false' } } }),
        safeCount({ table: 'follow_ups', userId: userId, filters: { status: { op: 'eq', value: 'pending' } } }),
    ]);
    return { unreadNotifications: unread, pendingFollowUps: pending };
}

// ============================================================
// GROWTH CALCULATIONS — Real database comparisons
// ============================================================

export interface GrowthMetrics {
    /** Total growth = (currentTotal - lastMonthTotal) / lastMonthTotal * 100 */
    overallGrowthPercent: number | null;
    dailyPercent: number | null;
    weeklyPercent: number | null;
    monthlyPercent: number | null;
}

export async function getGrowthMetrics(isAdmin: boolean, userId: string): Promise<GrowthMetrics> {
    const uid = isAdmin ? undefined : userId;
    const now = new Date();

    const todayStart = startOfDay(now);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const weekStart = startOfWeek(now);
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);

    const monthStart = startOfMonth(now);
    const prevMonthStart = new Date(monthStart);
    prevMonthStart.setMonth(prevMonthStart.getMonth() - 1);

    // Current period counts
    const [newToday, newThisWeek, newThisMonth, totalCurrent] = await Promise.all([
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: todayStart.toISOString() } } }),
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: weekStart.toISOString() } } }),
        safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'gte', value: monthStart.toISOString() } } }),
        safeCount({ table: 'customers', userId: uid }),
    ]);

    // Yesterday (single day): count from yesterday start to today start
    let ydQ = supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', yesterdayStart.toISOString()).lt('created_at', todayStart.toISOString());
    if (uid) ydQ = ydQ.eq('user_id', uid);
    const { count: yesterdayCount } = await ydQ;

    // Previous week (single week): count from prevWeekStart to weekStart
    let pwQ = supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', prevWeekStart.toISOString()).lt('created_at', weekStart.toISOString());
    if (uid) pwQ = pwQ.eq('user_id', uid);
    const { count: prevWeekCount } = await pwQ;

    // Previous month (single month): count from prevMonthStart to monthStart
    let pmQ = supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', prevMonthStart.toISOString()).lt('created_at', monthStart.toISOString());
    if (uid) pmQ = pmQ.eq('user_id', uid);
    const { count: prevMonthCount } = await pmQ;

    // Total as of end of last month (for overall growth)
    const prevTotalMonth = await safeCount({ table: 'customers', userId: uid, filters: { created_at: { op: 'lt', value: monthStart.toISOString() } } });

    const calcGrowth = (current: number, previous: number): number | null => {
        if (previous === 0) return current > 0 ? null : 0; // null = "New" / N/A
        return Math.round(((current - previous) / previous) * 100);
    };

    return {
        dailyPercent: calcGrowth(newToday, yesterdayCount ?? 0),
        weeklyPercent: calcGrowth(newThisWeek, prevWeekCount ?? 0),
        monthlyPercent: calcGrowth(newThisMonth, prevMonthCount ?? 0),
        overallGrowthPercent: calcGrowth(totalCurrent, prevTotalMonth),
    };
}

// ============================================================
// CHART DATA — Real database aggregates
// ============================================================

export interface MonthlyChartPoint {
    month: string;
    customers: number;
}

export interface AcquisitionChartPoint {
    month: string;
    leads: number;
    active: number;
    churned: number;
}

export interface DailyChartPoint {
    day: string;
    count: number;
}

export async function getMonthlyChartData(isAdmin: boolean, userId: string, months = 6): Promise<MonthlyChartPoint[]> {
    const uid = isAdmin ? undefined : userId;
    const result: MonthlyChartPoint[] = [];

    const promises = Array.from({ length: months }, (_, idx) => {
        const i = months - 1 - idx;
        const d = startOfMonth(new Date());
        d.setMonth(d.getMonth() - i);
        const next = new Date(d);
        next.setMonth(next.getMonth() + 1);
        const label = d.toLocaleDateString('en-US', { month: 'short' });

        let q = supabase.from('customers').select('*', { count: 'exact', head: true })
            .gte('created_at', d.toISOString()).lt('created_at', next.toISOString());
        if (uid) q = q.eq('user_id', uid);
        return q.then(res => ({ month: label, customers: res.count ?? 0 }));
    });

    const results = await Promise.all(promises);
    result.push(...results);
    return result;
}

export async function getAcquisitionChartData(isAdmin: boolean, userId: string, months = 6): Promise<AcquisitionChartPoint[]> {
    const uid = isAdmin ? undefined : userId;
    const result: AcquisitionChartPoint[] = [];

    const promises = Array.from({ length: months }, (_, idx) => {
        const i = months - 1 - idx;
        const d = startOfMonth(new Date());
        d.setMonth(d.getMonth() - i);
        const next = new Date(d);
        next.setMonth(next.getMonth() + 1);
        const label = d.toLocaleDateString('en-US', { month: 'short' });

        let q = supabase.from('customers').select('status')
            .gte('created_at', d.toISOString()).lt('created_at', next.toISOString());
        if (uid) q = q.eq('user_id', uid);
        return q.then(res => {
            let leads = 0, active = 0, churned = 0;
            (res.data ?? []).forEach((r: { status: string }) => {
                if (r.status === 'lead') leads++;
                else if (r.status === 'active') active++;
                else if (r.status === 'churned') churned++;
            });
            return { month: label, leads, active, churned };
        });
    });

    const results = await Promise.all(promises);
    result.push(...results);
    return result;
}

export async function getDailyChartData(isAdmin: boolean, userId: string, days = 7): Promise<DailyChartPoint[]> {
    const uid = isAdmin ? undefined : userId;
    const result: DailyChartPoint[] = [];

    const promises = Array.from({ length: days }, (_, idx) => {
        const i = days - 1 - idx;
        const d = startOfDay(new Date());
        d.setDate(d.getDate() - i);
        const next = new Date(d);
        next.setDate(next.getDate() + 1);

        let q = supabase.from('customers').select('*', { count: 'exact', head: true })
            .gte('created_at', d.toISOString()).lt('created_at', next.toISOString());
        if (uid) q = q.eq('user_id', uid);
        return q.then(res => ({ day: d.toLocaleDateString('en-US', { weekday: 'short' }), count: res.count ?? 0 }));
    });

    const results = await Promise.all(promises);
    result.push(...results);
    return result;
}

export interface StatusBreakdownPoint {
    status: string;
    count: number;
}

export async function getStatusBreakdown(isAdmin: boolean, userId: string): Promise<StatusBreakdownPoint[]> {
    let q = supabase.from('customers').select('status');
    if (!isAdmin) q = q.eq('user_id', userId);
    const { data, error } = await q;
    if (error) throw error;

    const map = new Map<string, number>();
    (data ?? []).forEach((r: { status: string }) => map.set(r.status, (map.get(r.status) ?? 0) + 1));
    return Array.from(map, ([status, count]) => ({ status, count }));
}

export interface IndustryPoint { industry: string; count: number }

export async function getIndustryBreakdown(isAdmin: boolean, userId: string): Promise<IndustryPoint[]> {
    let q = supabase.from('customers').select('industry').not('industry', 'is', null);
    if (!isAdmin) q = q.eq('user_id', userId);
    const { data, error } = await q;
    if (error) throw error;

    const map = new Map<string, number>();
    (data ?? []).forEach((r: { industry: string }) => map.set(r.industry, (map.get(r.industry) ?? 0) + 1));
    return Array.from(map, ([industry, count]) => ({ industry, count })).sort((a, b) => b.count - a.count).slice(0, 6);
}

export interface LeadSourcePoint { source: string; count: number }

export async function getLeadSourceBreakdown(isAdmin: boolean, userId: string): Promise<LeadSourcePoint[]> {
    let q = supabase.from('customers').select('lead_source').not('lead_source', 'is', null);
    if (!isAdmin) q = q.eq('user_id', userId);
    const { data, error } = await q;
    if (error) throw error;

    const map = new Map<string, number>();
    (data ?? []).forEach((r: { lead_source: string }) => map.set(r.lead_source, (map.get(r.lead_source) ?? 0) + 1));
    return Array.from(map, ([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count);
}

// ============================================================
// SYSTEM HEALTH — Actual checks, not hard-coded
// ============================================================

export type HealthStatus = 'Healthy' | 'Warning' | 'Critical' | 'Unknown';

export interface SystemHealth {
    database: HealthStatus;
    api: HealthStatus;
    realtime: HealthStatus;
}

export async function getSystemHealth(): Promise<SystemHealth> {
    let dbStatus: HealthStatus = 'Unknown';
    let apiStatus: HealthStatus = 'Unknown';
    let realtimeStatus: HealthStatus = 'Unknown';

    try {
        // Test database connectivity with a simple query
        const start = performance.now();
        const { error } = await supabase.from('profiles').select('id', { count: 'exact', head: true });
        const elapsed = performance.now() - start;

        if (error) {
            dbStatus = 'Critical';
            apiStatus = 'Critical';
        } else if (elapsed > 5000) {
            dbStatus = 'Warning';
            apiStatus = 'Warning';
        } else {
            dbStatus = 'Healthy';
            apiStatus = 'Healthy';
        }
    } catch {
        dbStatus = 'Critical';
        apiStatus = 'Critical';
    }

    // Check realtime connectivity
    try {
        const channels = supabase.getChannels();
        // If at least one channel is subscribed, realtime is working
        const hasSubscribed = channels.some(ch => ch.state === 'joined');
        realtimeStatus = hasSubscribed ? 'Healthy' : 'Warning';
    } catch {
        realtimeStatus = 'Unknown';
    }

    return { database: dbStatus, api: apiStatus, realtime: realtimeStatus };
}

// ============================================================
// ADMIN GROWTH CHART (Users + Customers per month)
// ============================================================

export interface AdminGrowthPoint {
    month: string;
    users: number;
    customers: number;
}

export async function getAdminGrowthChartData(months = 6): Promise<AdminGrowthPoint[]> {
    const promises = Array.from({ length: months }, (_, idx) => {
        const i = months - 1 - idx;
        const d = startOfMonth(new Date());
        d.setMonth(d.getMonth() - i);
        const next = new Date(d);
        next.setMonth(next.getMonth() + 1);
        const label = d.toLocaleDateString('en-US', { month: 'short' });

        return Promise.all([
            supabase.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', d.toISOString()).lt('created_at', next.toISOString()),
            supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', d.toISOString()).lt('created_at', next.toISOString()),
        ]).then(([uc, cc]) => ({ month: label, users: uc.count ?? 0, customers: cc.count ?? 0 }));
    });

    return Promise.all(promises);
}

// ============================================================
// GROWTH FORMATTING HELPER
// ============================================================

export function formatGrowthLabel(value: number | null): { text: string; up: boolean | null } {
    if (value === null) return { text: 'New', up: null };
    if (value === 0) return { text: '0% change', up: null };
    return {
        text: `${value >= 0 ? '+' : ''}${value}%`,
        up: value > 0,
    };
}

// ============================================================
// USER-TO-CUSTOMER OWNERSHIP SUMMARIES — Global Admin Breakdown
// ============================================================

export interface UserCustomerSummary {
    user: import('@/types').Profile;
    totalCustomers: number;
    activeCustomers: number;
    inactiveCustomers: number;
    leads: number;
    churned: number;
}

export async function getUserCustomerSummaries(): Promise<UserCustomerSummary[]> {
    const [profilesRes, customersRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('customers').select('user_id, status'),
    ]);

    if (profilesRes.error) throw profilesRes.error;
    const profiles = (profilesRes.data as import('@/types').Profile[]) ?? [];
    const customers = customersRes.data ?? [];

    const userMap = new Map<string, { total: number; active: number; inactive: number; leads: number; churned: number }>();

    customers.forEach((c: { user_id: string | null; status: string }) => {
        if (!c.user_id) return;
        const entry = userMap.get(c.user_id) ?? { total: 0, active: 0, inactive: 0, leads: 0, churned: 0 };
        entry.total += 1;
        if (c.status === 'active') entry.active += 1;
        else if (c.status === 'inactive') entry.inactive += 1;
        else if (c.status === 'lead') entry.leads += 1;
        else if (c.status === 'churned') entry.churned += 1;
        userMap.set(c.user_id, entry);
    });

    return profiles.map((p) => {
        const stats = userMap.get(p.id) ?? { total: 0, active: 0, inactive: 0, leads: 0, churned: 0 };
        return {
            user: p,
            totalCustomers: stats.total,
            activeCustomers: stats.active,
            inactiveCustomers: stats.inactive,
            leads: stats.leads,
            churned: stats.churned,
        };
    });
}
