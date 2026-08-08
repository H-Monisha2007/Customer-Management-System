import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { fetchRecentActivity, fetchAllActivity } from '@/services/activityService';
import { fetchUpcomingFollowUps } from '@/services/followUpService';
import { getAllProfiles } from '@/services/authService';
import { fetchTimeline } from '@/services/timelineService';
import {
  getCustomerMetrics,
  getUserMetrics,
  getTicketMetrics,
  getOperationsMetrics,
  getGrowthMetrics,
  getMonthlyChartData,
  getAcquisitionChartData,
  getDailyChartData,
  getStatusBreakdown,
  getIndustryBreakdown,
  getLeadSourceBreakdown,
  getSystemHealth,
  formatGrowthLabel,
  type CustomerMetrics,
  type UserMetrics,
  type TicketMetrics,
  type OperationsMetrics,
  type GrowthMetrics,
  type SystemHealth,
} from '@/services/metricsService';
import type { ActivityLogWithUser, FollowUp, Profile, CustomerTimelineWithUser } from '@/types';

export interface DashboardStats {
  // Customer metrics (from authoritative source)
  customers: CustomerMetrics;
  // User metrics (admin only, otherwise null)
  users: UserMetrics | null;
  // Ticket metrics
  tickets: TicketMetrics;
  // Operations
  operations: OperationsMetrics;
  // Growth (null values = "New" / N/A)
  growth: GrowthMetrics;

  // System health (actual checks)
  systemHealth: SystemHealth;

  // Chart data
  statusBreakdown: { status: string; count: number }[];
  monthlyData: { month: string; customers: number }[];
  weeklyData: { day: string; count: number }[];
  industryData: { industry: string; count: number }[];
  leadSourceData: { source: string; count: number }[];
  acquisitionData: { month: string; leads: number; active: number; churned: number }[];
  activeVsInactive: { name: string; value: number }[];

  // Live feeds
  recentActivity: ActivityLogWithUser[];
  followUps: FollowUp[];
  recentCustomers: { id: string; name: string; email: string; company: string | null; status: string; created_at: string }[];
  recentRegistrations: Profile[];
  recentTimeline: CustomerTimelineWithUser[];
  recentAuditLogs: ActivityLogWithUser[];
  profiles: Profile[];
}

export function useDashboardData() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const isAdmin = profile.role === 'admin';
      const uid = profile.id;

      // Fetch ALL metrics from the ONE authoritative source
      const [customers, tickets, operations, growth, statusBreakdown, monthlyData, weeklyData, industryData, leadSourceData, acquisitionData, systemHealth] = await Promise.all([
        getCustomerMetrics(isAdmin, uid),
        getTicketMetrics(isAdmin, uid),
        getOperationsMetrics(uid),
        getGrowthMetrics(isAdmin, uid),
        getStatusBreakdown(isAdmin, uid),
        getMonthlyChartData(isAdmin, uid),
        getDailyChartData(isAdmin, uid),
        getIndustryBreakdown(isAdmin, uid),
        getLeadSourceBreakdown(isAdmin, uid),
        getAcquisitionChartData(isAdmin, uid),
        getSystemHealth(),
      ]);

      // User metrics - admin only
      const users = isAdmin ? await getUserMetrics() : null;

      // Active vs Inactive pie
      const activeVsInactive = [
        { name: 'Active', value: customers.active },
        { name: 'Inactive', value: customers.inactive + customers.churned },
      ];

      // --- Recent activity & audit logs ---
      const recentActivity = isAdmin ? await fetchAllActivity(8) : await fetchRecentActivity(8);
      const recentAuditLogs = isAdmin ? await fetchAllActivity(6) : [];

      // --- Follow-ups ---
      const followUps = await fetchUpcomingFollowUps(5);

      // --- Recent customers ---
      let rcQ = supabase.from('customers').select('id, name, email, company, status, created_at').order('created_at', { ascending: false }).limit(5);
      if (!isAdmin) rcQ = rcQ.eq('user_id', uid);
      const { data: recentCustomers } = await rcQ;

      // --- Recent registrations (admin only) ---
      const profiles = await getAllProfiles().catch(() => []);
      const recentRegistrations = isAdmin ? profiles.slice(0, 5) : [];

      // --- Recent timeline events ---
      let recentTimeline: CustomerTimelineWithUser[] = [];
      if (recentCustomers && recentCustomers.length > 0) {
        const timelinePromises = (recentCustomers as { id: string }[]).slice(0, 3).map((c) => fetchTimeline(c.id).catch(() => []));
        const timelineResults = await Promise.all(timelinePromises);
        recentTimeline = timelineResults.flat().slice(0, 6);
      }

      setStats({
        customers,
        users,
        tickets,
        operations,
        growth,
        systemHealth,
        statusBreakdown,
        monthlyData,
        weeklyData,
        industryData,
        leadSourceData,
        acquisitionData,
        activeVsInactive,
        recentActivity,
        followUps,
        recentCustomers: (recentCustomers as DashboardStats['recentCustomers']) ?? [],
        recentRegistrations,
        recentTimeline,
        recentAuditLogs,
        profiles,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime subscriptions — refresh metrics when data changes
  useEffect(() => {
    if (!profile) return;

    const channels = [
      supabase.channel('dashboard_customers')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, () => load())
        .subscribe(),
      supabase.channel('dashboard_tickets')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => load())
        .subscribe(),
      supabase.channel('dashboard_notifications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => load())
        .subscribe(),
      supabase.channel('dashboard_profiles')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => load())
        .subscribe(),
    ];

    return () => {
      channels.forEach(ch => supabase.removeChannel(ch));
    };
  }, [profile, load]);

  return { stats, loading, error, reload: load, formatGrowthLabel };
}
