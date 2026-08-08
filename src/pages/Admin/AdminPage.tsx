import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Building2, Activity as ActivityIcon, DollarSign, ShieldCheck, Search,
  UserCheck, UserX, Trash2, KeyRound, TrendingUp, Server, Cpu, HardDrive,
  ScrollText, Download, FileText, MessageSquare, AlertCircle, Eye, Clock,
  Phone, Mail, Calendar, MapPin, Briefcase, Tag, Globe, ExternalLink, Filter, Printer,
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { getAllProfiles, updateProfileStatus, updateUserRole, adminResetUserPassword } from '@/services/authService';
import { fetchAllActivity, logActivity, fetchAuditLogs, type AuditLogQuery } from '@/services/activityService';
import { createNotification } from '@/services/notificationService';
import { fetchCustomers } from '@/services/customerService';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { CardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { exportToCSV, exportToExcel, exportToPDF } from '@/utils/export';
import { formatDate, formatDateTime, formatNumber, timeAgo } from '@/utils/format';
import {
  getUserMetrics,
  getCustomerMetrics,
  getTicketMetrics,
  getAdminGrowthChartData,
  getSystemHealth,
  getUserCustomerSummaries,
  type SystemHealth,
  type UserCustomerSummary,
} from '@/services/metricsService';

import { fetchSupportTickets, updateTicketStatus, replyToTicket, type TicketQuery } from '@/services/supportTicketService';
import type { Profile, ActivityLogWithUser, SupportTicket, TicketStatus, TicketPriority, CustomerWithAssignee } from '@/types';

type Tab = 'overview' | 'users' | 'tickets' | 'activity' | 'audit' | 'system';

export default function AdminPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('overview');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activity, setActivity] = useState<ActivityLogWithUser[]>([]);
  const [userCustomerSummaries, setUserCustomerSummaries] = useState<UserCustomerSummary[]>([]);
  const [selectedUserSummary, setSelectedUserSummary] = useState<UserCustomerSummary | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerWithAssignee | null>(null);
  const [userCustomers, setUserCustomers] = useState<CustomerWithAssignee[]>([]);
  const [userCustomersLoading, setUserCustomersLoading] = useState(false);
  const [userExportOpen, setUserExportOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalCustomers: 0,
    activeCustomers: 0,
    openTickets: 0,
    resolvedTickets: 0,
    pendingTickets: 0,
    growthData: [] as { month: string; users: number; customers: number }[],
    systemHealth: { database: 'Unknown', api: 'Unknown', realtime: 'Unknown' } as SystemHealth,
  });

  // Load user customers when selectedUserSummary changes
  useEffect(() => {
    if (selectedUserSummary) {
      setUserCustomersLoading(true);
      fetchCustomers({ assignedUserId: selectedUserSummary.user.id, pageSize: 100 })
        .then((res) => setUserCustomers(res.data))
        .catch(() => setUserCustomers([]))
        .finally(() => setUserCustomersLoading(false));
    } else {
      setUserCustomers([]);
    }
  }, [selectedUserSummary]);

  // Tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketTotal, setTicketTotal] = useState(0);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketDebouncedSearch, setTicketDebouncedSearch] = useState('');
  const [ticketStatus, setTicketStatus] = useState('all');
  const [ticketPriority, setTicketPriority] = useState('all');
  const [ticketDetail, setTicketDetail] = useState<SupportTicket | null>(null);
  const [ticketReply, setTicketReply] = useState('');

  // Audit log state
  const [auditLogs, setAuditLogs] = useState<ActivityLogWithUser[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditDebouncedSearch, setAuditDebouncedSearch] = useState('');
  const [auditModule, setAuditModule] = useState('all');
  const [auditAction, setAuditAction] = useState('all');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [auditDetail, setAuditDetail] = useState<ActivityLogWithUser | null>(null);
  const [auditExportOpen, setAuditExportOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, aRes, userMRes, custMRes, tickMRes, growthDataRes, systemHealthRes, ucsRes] = await Promise.allSettled([
        getAllProfiles(),
        fetchAllActivity(50),
        getUserMetrics(),
        getCustomerMetrics(true, ''),
        getTicketMetrics(true, ''),
        getAdminGrowthChartData(6),
        getSystemHealth(),
        getUserCustomerSummaries(),
      ]);

      if (pRes.status === 'rejected' && userMRes.status === 'rejected') {
        throw pRes.reason || userMRes.reason;
      }

      const p = pRes.status === 'fulfilled' ? pRes.value : [];
      const a = aRes.status === 'fulfilled' ? aRes.value : [];
      const userM = userMRes.status === 'fulfilled' ? userMRes.value : { totalUsers: 0, activeUsers: 0, inactiveUsers: 0, adminUsers: 0, regularUsers: 0, newUsersToday: 0, newUsersThisWeek: 0, newUsersThisMonth: 0 };
      const custM = custMRes.status === 'fulfilled' ? custMRes.value : { total: 0, leads: 0, active: 0, inactive: 0, churned: 0, newToday: 0, newThisWeek: 0, newThisMonth: 0 };
      const tickM = tickMRes.status === 'fulfilled' ? tickMRes.value : { open: 0, inProgress: 0, resolved: 0, closed: 0, urgent: 0 };
      const growthData = growthDataRes.status === 'fulfilled' ? growthDataRes.value : [];
      const systemHealth = systemHealthRes.status === 'fulfilled' ? systemHealthRes.value : { database: 'Unknown' as const, api: 'Unknown' as const, realtime: 'Unknown' as const };
      const ucs = ucsRes.status === 'fulfilled' ? ucsRes.value : [];

      setProfiles(p);
      setActivity(a);
      setUserCustomerSummaries(ucs);

      setStats({
        totalUsers: userM.totalUsers,
        activeUsers: userM.activeUsers,
        totalCustomers: custM.total,
        activeCustomers: custM.active,
        openTickets: tickM.open,
        resolvedTickets: tickM.resolved,
        pendingTickets: tickM.inProgress,
        growthData,
        systemHealth,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin data';
      setError(msg);
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // Debounce ticket search
  useEffect(() => {
    const t = setTimeout(() => { setTicketDebouncedSearch(ticketSearch); setTicketPage(1); }, 350);
    return () => clearTimeout(t);
  }, [ticketSearch]);

  const loadTickets = useCallback(async () => {
    setTicketLoading(true);
    try {
      const query: TicketQuery = {
        search: ticketDebouncedSearch || undefined,
        status: ticketStatus !== 'all' ? ticketStatus as TicketStatus : undefined,
        priority: ticketPriority !== 'all' ? ticketPriority as TicketPriority : undefined,
        page: ticketPage,
        pageSize: 15,
      };
      const result = await fetchSupportTickets(query);
      setTickets(result.data);
      setTicketTotal(result.total);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load tickets', 'error');
    } finally {
      setTicketLoading(false);
    }
  }, [ticketDebouncedSearch, ticketStatus, ticketPriority, ticketPage, toast]);

  useEffect(() => {
    if (tab === 'tickets') loadTickets();
  }, [tab, loadTickets]);

  const handleUpdateTicketStatus = async (id: string, st: TicketStatus) => {
    try {
      await updateTicketStatus(id, st);
      toast('Ticket status updated', 'success');
      loadTickets();
      if (ticketDetail?.id === id) {
        setTicketDetail(prev => prev ? { ...prev, status: st } : null);
        await createNotification({
          title: 'Ticket Status Updated',
          message: `Your support ticket "${ticketDetail.subject}" was moved to ${st.replace('_', ' ')}.`,
          type: st === 'resolved' ? 'success' : 'info',
          userId: ticketDetail.user_id,
        });
      } else {
        const found = tickets.find(t => t.id === id);
        if (found) {
          await createNotification({
            title: 'Ticket Status Updated',
            message: `Your support ticket "${found.subject}" was moved to ${st.replace('_', ' ')}.`,
            type: st === 'resolved' ? 'success' : 'info',
            userId: found.user_id,
          });
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  const handleReplyTicket = async () => {
    if (!ticketDetail || !ticketReply.trim()) return;
    try {
      await replyToTicket(ticketDetail.id, ticketReply);
      await createNotification({
        title: 'New support reply',
        message: `Admin replied to your ticket: "${ticketDetail.subject}".`,
        type: 'info',
        userId: ticketDetail.user_id,
      });
      toast('Reply posted', 'success');
      setTicketReply('');
      loadTickets();
      setTicketDetail(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to reply', 'error');
    }
  };

  // Debounce audit search
  useEffect(() => {
    const t = setTimeout(() => { setAuditDebouncedSearch(auditSearch); setAuditPage(1); }, 350);
    return () => clearTimeout(t);
  }, [auditSearch]);

  // Load audit logs
  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const query: AuditLogQuery = {
        search: auditDebouncedSearch || undefined,
        module: auditModule,
        action: auditAction,
        dateFrom: auditDateFrom || undefined,
        dateTo: auditDateTo || undefined,
        page: auditPage,
        pageSize: 15,
      };
      const result = await fetchAuditLogs(query);
      setAuditLogs(result.data);
      setAuditTotal(result.total);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load audit logs', 'error');
    } finally {
      setAuditLoading(false);
    }
  }, [auditDebouncedSearch, auditModule, auditAction, auditDateFrom, auditDateTo, auditPage, toast]);

  useEffect(() => { loadAuditLogs(); }, [loadAuditLogs]);

  const handleAuditExport = (format: 'csv' | 'excel' | 'pdf') => {
    const rows = auditLogs.map((a) => ({
      'Log ID': a.id, 'User': a.user?.full_name ?? 'Unknown', 'Role': a.user?.role ?? '',
      'Action': a.action, 'Module': a.module ?? '', 'Description': a.description ?? '',
      'Timestamp': formatDateTime(a.created_at), 'IP': a.ip_address ?? '', 'User Agent': a.user_agent ?? '',
    }));
    if (format === 'csv') exportToCSV('audit-logs.csv', rows);
    else if (format === 'excel') exportToExcel('audit-logs.xlsx', rows);
    else {
      const head = ['User', 'Role', 'Action', 'Module', 'Description', 'Timestamp'];
      const body = auditLogs.map((a) => [a.user?.full_name ?? 'Unknown', a.user?.role ?? '', a.action, a.module ?? '', a.description ?? '', formatDateTime(a.created_at)]);
      exportToPDF('Audit Logs', 'audit-logs.pdf', head, body);
    }
    logActivity({ action: 'export', module: 'admin', entity_type: 'audit_log', description: `Exported ${auditLogs.length} audit logs as ${format.toUpperCase()}` });
    setAuditExportOpen(false);
    toast(`Exported ${auditLogs.length} audit logs`, 'success');
  };

  const handleToggleStatus = async (user: Profile) => {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await updateProfileStatus(user.id, newStatus);
      await logActivity({ action: newStatus === 'active' ? 'activate' : 'deactivate', module: 'admin', entity_type: 'user', entity_id: user.id, description: `${newStatus === 'active' ? 'Activated' : 'Deactivated'} user: ${user.full_name}` });
      await createNotification({ title: `Account ${newStatus === 'active' ? 'Activated' : 'Deactivated'}`, message: `Your account has been ${newStatus === 'active' ? 'activated' : 'deactivated'} by an administrator.`, type: newStatus === 'active' ? 'success' : 'warning', userId: user.id });
      toast(`User ${newStatus === 'active' ? 'activated' : 'deactivated'}`, 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update user status', 'error');
    }
  };

  const handleRoleChange = async (user: Profile, role: 'admin' | 'user') => {
    try {
      await updateUserRole(user.id, role);
      await logActivity({ action: 'role_change', module: 'admin', entity_type: 'user', entity_id: user.id, description: `Changed role of ${user.full_name} to ${role}` });
      await createNotification({ title: 'Role Updated', message: `Your account role has been changed to ${role} by an administrator.`, type: 'info', userId: user.id });
      toast('User role updated', 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update role', 'error');
    }
  };

  const handleResetPassword = async (user: Profile) => {
    try {
      await adminResetUserPassword(user.email);
      await logActivity({ action: 'password_reset', module: 'admin', entity_type: 'user', entity_id: user.id, description: `Sent password reset for ${user.full_name}` });
      toast('Password reset email sent to user', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to send reset email', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('profiles').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      await logActivity({ action: 'delete', module: 'admin', entity_type: 'user', entity_id: deleteTarget.id, description: `Deleted user: ${deleteTarget.full_name}` });
      toast('User deleted successfully', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete user', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredProfiles = profiles.filter((p) => {
    const matchesSearch = !search || p.full_name.toLowerCase().includes(search.toLowerCase()) || p.email.toLowerCase().includes(search.toLowerCase()) || p.username.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const CUST_STATUS_COLORS: Record<string, 'success' | 'primary' | 'secondary' | 'danger'> = {
    active: 'success', lead: 'primary', inactive: 'secondary', churned: 'danger',
  };

  const handleUserExport = (format: 'csv' | 'excel' | 'pdf') => {
    const rows = filteredProfiles.map((p) => {
      const ucs = userCustomerSummaries.find((u) => u.user.id === p.id);
      return {
        'User': p.full_name, 'Email': p.email, 'Role': p.role, 'Status': p.status,
        'Total Customers': ucs?.totalCustomers ?? 0, 'Active Customers': ucs?.activeCustomers ?? 0,
        'Inactive Customers': ucs?.inactiveCustomers ?? 0, 'Leads': ucs?.leads ?? 0,
        'Created Date': formatDate(p.created_at),
      };
    });
    if (format === 'csv') exportToCSV('admin-users.csv', rows);
    else if (format === 'excel') exportToExcel('admin-users.xlsx', rows);
    else {
      const head = ['User', 'Email', 'Role', 'Status', 'Total Cust.', 'Active', 'Inactive', 'Leads', 'Created'];
      const body = filteredProfiles.map((p) => {
        const ucs = userCustomerSummaries.find((u) => u.user.id === p.id);
        return [p.full_name, p.email, p.role, p.status, String(ucs?.totalCustomers ?? 0), String(ucs?.activeCustomers ?? 0), String(ucs?.inactiveCustomers ?? 0), String(ucs?.leads ?? 0), formatDate(p.created_at)];
      });
      exportToPDF('Admin Users Report', 'admin-users.pdf', head, body);
    }
    logActivity({ action: 'export', module: 'admin', entity_type: 'user', description: `Exported ${filteredProfiles.length} users as ${format.toUpperCase()}` });
    setUserExportOpen(false);
    toast(`Exported ${filteredProfiles.length} users`, 'success');
  };

  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: 'Overview', icon: TrendingUp },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'tickets', label: 'Support Tickets', icon: MessageSquare },
    { key: 'activity', label: 'Activity Logs', icon: ActivityIcon },
    { key: 'audit', label: 'Audit Logs', icon: ScrollText },
    { key: 'system', label: 'System Health', icon: Server },
  ];

  if (loading) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-secondary-800">Admin Panel</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-secondary-800">Admin Panel</h1>
        <EmptyState
          icon={AlertCircle}
          title="Unable to load Admin Console"
          description={error}
          action={<Button onClick={load}>Retry</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-secondary-800">Admin Panel</h1>
        <p className="text-sm text-secondary-500">System administration and user management</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-secondary-200 overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${tab === t.key ? 'border-primary-600 text-primary-600' : 'border-transparent text-secondary-500 hover:text-secondary-700'}`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-600"><Users className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Total Users</p><p className="text-2xl font-bold text-secondary-800">{formatNumber(stats.totalUsers)}</p></div></div></CardBody></Card>
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-100 text-success-600"><UserCheck className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Active Users</p><p className="text-2xl font-bold text-secondary-800">{formatNumber(stats.activeUsers)}</p></div></div></CardBody></Card>
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-100 text-accent-600"><Building2 className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Total Customers</p><p className="text-2xl font-bold text-secondary-800">{formatNumber(stats.totalCustomers)}</p></div></div></CardBody></Card>
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-100 text-success-600"><UserCheck className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Active Customers</p><p className="text-2xl font-bold text-secondary-800">{formatNumber(stats.activeCustomers)}</p></div></div></CardBody></Card>
          </div>

          {/* Ticket stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-100 text-danger-600"><MessageSquare className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Open Tickets</p><p className="text-2xl font-bold text-danger-600">{formatNumber(stats.openTickets)}</p></div></div></CardBody></Card>
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning-100 text-warning-600"><MessageSquare className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">In Progress</p><p className="text-2xl font-bold text-warning-600">{formatNumber(stats.pendingTickets)}</p></div></div></CardBody></Card>
            <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-100 text-success-600"><MessageSquare className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Resolved Tickets</p><p className="text-2xl font-bold text-success-600">{formatNumber(stats.resolvedTickets)}</p></div></div></CardBody></Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Growth — Users & Customers (6 months)</CardTitle></CardHeader>
            <CardBody>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={stats.growthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="users" stroke="#2563eb" strokeWidth={2} name="New Users" dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="customers" stroke="#22c55e" strokeWidth={2} name="New Customers" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          {/* Users & Their Customers Breakdown */}
          <Card>
            <CardHeader><CardTitle>Users & Their Customers</CardTitle></CardHeader>
            <CardBody className="p-0">
              {userCustomerSummaries.length === 0 ? <EmptyState icon={Users} title="No users yet" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">User</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Role</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-secondary-500">Total</th>
                        <th className="hidden sm:table-cell px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-success-600">Active</th>
                        <th className="hidden sm:table-cell px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-secondary-500">Inactive</th>
                        <th className="hidden md:table-cell px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-primary-600">Leads</th>
                        <th className="hidden md:table-cell px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-danger-600">Churned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-100">
                      {userCustomerSummaries.map((ucs) => (
                        <tr key={ucs.user.id} className="hover:bg-secondary-50/50 cursor-pointer transition-colors" onClick={() => setSelectedUserSummary(ucs)}>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={ucs.user.full_name} src={ucs.user.avatar_url} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-secondary-800 truncate">{ucs.user.full_name}</p>
                                <p className="text-xs text-secondary-500 truncate">{ucs.user.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3"><Badge color={ucs.user.role === 'admin' ? 'primary' : 'secondary'} className="capitalize">{ucs.user.role}</Badge></td>
                          <td className="px-5 py-3 text-center text-sm font-semibold text-secondary-800">{ucs.totalCustomers}</td>
                          <td className="hidden sm:table-cell px-5 py-3 text-center text-sm text-success-600">{ucs.activeCustomers}</td>
                          <td className="hidden sm:table-cell px-5 py-3 text-center text-sm text-secondary-500">{ucs.inactiveCustomers}</td>
                          <td className="hidden md:table-cell px-5 py-3 text-center text-sm text-primary-600">{ucs.leads}</td>
                          <td className="hidden md:table-cell px-5 py-3 text-center text-sm text-danger-600">{ucs.churned}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-secondary-200 bg-secondary-50/80 font-semibold">
                        <td className="px-5 py-3 text-sm text-secondary-800" colSpan={2}>TOTAL</td>
                        <td className="px-5 py-3 text-center text-sm text-secondary-800">{userCustomerSummaries.reduce((s, u) => s + u.totalCustomers, 0)}</td>
                        <td className="hidden sm:table-cell px-5 py-3 text-center text-sm text-success-600">{userCustomerSummaries.reduce((s, u) => s + u.activeCustomers, 0)}</td>
                        <td className="hidden sm:table-cell px-5 py-3 text-center text-sm text-secondary-500">{userCustomerSummaries.reduce((s, u) => s + u.inactiveCustomers, 0)}</td>
                        <td className="hidden md:table-cell px-5 py-3 text-center text-sm text-primary-600">{userCustomerSummaries.reduce((s, u) => s + u.leads, 0)}</td>
                        <td className="hidden md:table-cell px-5 py-3 text-center text-sm text-danger-600">{userCustomerSummaries.reduce((s, u) => s + u.churned, 0)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader><CardTitle>Recent Registrations</CardTitle></CardHeader>
            <CardBody className="p-0">
              {profiles.length === 0 ? <EmptyState icon={Users} title="No users yet" /> : (
                <div className="divide-y divide-secondary-100">
                  {profiles.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={p.full_name} src={p.avatar_url} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-secondary-800 truncate">{p.full_name}</p>
                        <p className="text-xs text-secondary-500 truncate">{p.email}</p>
                      </div>
                      <Badge color={p.role === 'admin' ? 'primary' : 'secondary'} className="capitalize">{p.role}</Badge>
                      <span className="hidden sm:block text-xs text-secondary-400">{formatDate(p.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <Card>
            <CardBody className="p-4 flex flex-col sm:flex-row gap-3">
              <div className="flex-1"><Input placeholder="Search users..." icon={Search} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:w-40">
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
              <div className="relative">
                <Button variant="outline" icon={Download} onClick={() => setUserExportOpen(!userExportOpen)}>Export</Button>
                {userExportOpen && (
                  <div className="absolute right-0 mt-1 w-40 bg-white rounded-lg shadow-elevated border border-secondary-200 py-1 z-10 animate-scale-in">
                    <button onClick={() => handleUserExport('csv')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export CSV</button>
                    <button onClick={() => handleUserExport('excel')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export Excel</button>
                    <button onClick={() => handleUserExport('pdf')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export PDF</button>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            {filteredProfiles.length === 0 ? <EmptyState icon={Users} title="No users found" /> : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-secondary-100 bg-secondary-50/50">
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">User</th>
                      <th className="hidden md:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Phone</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Role</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Status</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-secondary-500">Customers</th>
                      <th className="hidden lg:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Joined</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-secondary-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary-100">
                    {filteredProfiles.map((p) => {
                      const ucs = userCustomerSummaries.find((u) => u.user.id === p.id);
                      return (
                        <tr key={p.id} className="hover:bg-secondary-50/50 transition-colors">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={p.full_name} src={p.avatar_url} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-secondary-800 truncate">{p.full_name}</p>
                                <p className="text-xs text-secondary-500 truncate">{p.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden md:table-cell px-5 py-3 text-sm text-secondary-600">{p.phone ?? '—'}</td>
                          <td className="px-5 py-3">
                            <select value={p.role} onChange={(e) => handleRoleChange(p, e.target.value as 'admin' | 'user')} className="rounded-lg border border-secondary-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 capitalize">
                              <option value="user">user</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                          <td className="px-5 py-3">
                            <Badge color={p.status === 'active' ? 'success' : 'warning'} dot className="capitalize">{p.status}</Badge>
                          </td>
                          <td className="px-5 py-3 text-center">
                            <span className="text-sm font-semibold text-secondary-800">{ucs?.totalCustomers ?? 0}</span>
                            {ucs && ucs.totalCustomers > 0 && (
                              <span className="block text-xs text-secondary-400">{ucs.activeCustomers}A / {ucs.inactiveCustomers}I / {ucs.leads}L</span>
                            )}
                          </td>
                          <td className="hidden lg:table-cell px-5 py-3 text-sm text-secondary-500">{formatDate(p.created_at)}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => { const s = userCustomerSummaries.find((u) => u.user.id === p.id); if (s) setSelectedUserSummary(s); else setSelectedUserSummary({ user: p, totalCustomers: 0, activeCustomers: 0, inactiveCustomers: 0, leads: 0, churned: 0 }); }} className="p-1.5 rounded-lg text-primary-500 hover:bg-primary-50" title="View User Details">
                                <Eye className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleToggleStatus(p)} className="p-1.5 rounded-lg text-secondary-500 hover:bg-secondary-100" title={p.status === 'active' ? 'Deactivate' : 'Activate'}>
                                {p.status === 'active' ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                              </button>
                              <button onClick={() => handleResetPassword(p)} className="p-1.5 rounded-lg text-secondary-500 hover:bg-secondary-100" title="Reset Password">
                                <KeyRound className="h-4 w-4" />
                              </button>
                              <button onClick={() => setDeleteTarget(p)} className="p-1.5 rounded-lg text-danger-500 hover:bg-danger-50" title="Deactivate User Profile">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          <Card>
            <CardBody className="p-4 flex flex-col sm:flex-row gap-3">
              <div className="flex-1"><Input placeholder="Search tickets..." icon={Search} value={ticketSearch} onChange={(e) => setTicketSearch(e.target.value)} /></div>
              <Select value={ticketStatus} onChange={(e) => { setTicketStatus(e.target.value); setTicketPage(1); }} className="sm:w-40">
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </Select>
              <Select value={ticketPriority} onChange={(e) => { setTicketPriority(e.target.value); setTicketPage(1); }} className="sm:w-40">
                <option value="all">All priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </CardBody>
          </Card>

          <Card>
            {ticketLoading ? (
              <CardBody><TableSkeleton rows={5} /></CardBody>
            ) : tickets.length === 0 ? (
              <EmptyState icon={MessageSquare} title="No tickets found" description="Adjust your filters or take a break." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Ticket</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">User</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Priority</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Status</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Created</th>
                        <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-secondary-500">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-100">
                      {tickets.map((t) => (
                        <tr key={t.id} className="hover:bg-secondary-50/50">
                          <td className="px-5 py-3">
                            <p className="text-sm font-medium text-secondary-800">{t.subject}</p>
                            <p className="text-xs text-secondary-500 uppercase">#{t.id.slice(0, 8)} · {t.category}</p>
                          </td>
                          <td className="px-5 py-3 text-sm text-secondary-600">{t.user?.full_name ?? '—'}</td>
                          <td className="px-5 py-3">
                            <Badge color={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'secondary'} className="capitalize">{t.priority}</Badge>
                          </td>
                          <td className="px-5 py-3">
                            <Badge color={t.status === 'open' ? 'danger' : t.status === 'resolved' ? 'success' : 'primary'} className="capitalize">{t.status.replace('_', ' ')}</Badge>
                          </td>
                          <td className="px-5 py-3 text-sm text-secondary-500">{formatDate(t.created_at)}</td>
                          <td className="px-5 py-3 text-right">
                            <Button variant="outline" size="sm" onClick={() => setTicketDetail(t)}>View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {ticketTotal > 15 && <Pagination page={ticketPage} totalPages={Math.ceil(ticketTotal / 15)} onPageChange={setTicketPage} total={ticketTotal} pageSize={15} />}
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card>
          <CardHeader><CardTitle>System Activity Logs</CardTitle></CardHeader>
          <CardBody className="p-0">
            {activity.length === 0 ? <EmptyState icon={ActivityIcon} title="No activity logged" /> : (
              <div className="divide-y divide-secondary-100 max-h-[600px] overflow-y-auto">
                {activity.map((a) => (
                  <div key={a.id} className="flex items-start gap-3 px-5 py-3">
                    <Avatar name={a.user?.full_name ?? 'Unknown'} src={a.user?.avatar_url} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-secondary-700">
                        <span className="font-medium">{a.user?.full_name ?? 'Unknown'}</span> {a.description ?? a.action}
                      </p>
                      <p className="text-xs text-secondary-400 mt-0.5">{timeAgo(a.created_at)} · {a.action}</p>
                    </div>
                    <Badge color="secondary" className="capitalize">{a.action}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          <Card>
            <CardBody className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1"><Input placeholder="Search audit logs..." icon={Search} value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} /></div>
                <div className="relative">
                  <Button variant="outline" icon={Download} onClick={() => setAuditExportOpen(!auditExportOpen)}>Export</Button>
                  {auditExportOpen && (
                    <div className="absolute right-0 mt-1 w-40 bg-white rounded-lg shadow-elevated border border-secondary-200 py-1 z-10 animate-scale-in">
                      <button onClick={() => handleAuditExport('csv')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export CSV</button>
                      <button onClick={() => handleAuditExport('excel')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export Excel</button>
                      <button onClick={() => handleAuditExport('pdf')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export PDF</button>
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Select value={auditModule} onChange={(e) => { setAuditModule(e.target.value); setAuditPage(1); }}>
                  <option value="all">All modules</option>
                  <option value="auth">Authentication</option>
                  <option value="customer">Customer</option>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="reports">Reports</option>
                </Select>
                <Select value={auditAction} onChange={(e) => { setAuditAction(e.target.value); setAuditPage(1); }}>
                  <option value="all">All actions</option>
                  <option value="login">Login</option>
                  <option value="logout">Logout</option>
                  <option value="register">Register</option>
                  <option value="create">Create</option>
                  <option value="update">Update</option>
                  <option value="delete">Delete</option>
                  <option value="export">Export</option>
                  <option value="activate">Activate</option>
                  <option value="deactivate">Deactivate</option>
                  <option value="role_change">Role Change</option>
                  <option value="password_reset">Password Reset</option>
                </Select>
                <input type="date" value={auditDateFrom} onChange={(e) => { setAuditDateFrom(e.target.value); setAuditPage(1); }} className="w-full rounded-lg border border-secondary-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                <input type="date" value={auditDateTo} onChange={(e) => { setAuditDateTo(e.target.value); setAuditPage(1); }} className="w-full rounded-lg border border-secondary-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            </CardBody>
          </Card>

          <Card>
            {auditLoading ? (
              <CardBody><TableSkeleton rows={8} /></CardBody>
            ) : auditLogs.length === 0 ? (
              <EmptyState icon={ScrollText} title="No audit logs found" description="Try adjusting your search or filters." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">User</th>
                        <th className="hidden md:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Action</th>
                        <th className="hidden lg:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Module</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Description</th>
                        <th className="hidden xl:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Timestamp</th>
                        <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-secondary-500">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-100">
                      {auditLogs.map((a) => (
                        <tr key={a.id} className="hover:bg-secondary-50/50">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <Avatar name={a.user?.full_name ?? 'Unknown'} src={a.user?.avatar_url} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-secondary-800 truncate">{a.user?.full_name ?? 'Unknown'}</p>
                                <p className="text-xs text-secondary-400 capitalize">{a.user?.role ?? ''}</p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden md:table-cell px-5 py-3"><Badge color="secondary" className="capitalize">{a.action.replace(/_/g, ' ')}</Badge></td>
                          <td className="hidden lg:table-cell px-5 py-3">{a.module ? <Badge color="primary" className="capitalize">{a.module}</Badge> : <span className="text-secondary-400">—</span>}</td>
                          <td className="px-5 py-3"><p className="text-sm text-secondary-600 truncate max-w-xs">{a.description ?? a.action}</p></td>
                          <td className="hidden xl:table-cell px-5 py-3 text-sm text-secondary-500">{formatDateTime(a.created_at)}</td>
                          <td className="px-5 py-3 text-right"><button onClick={() => setAuditDetail(a)} className="text-sm text-primary-600 hover:text-primary-700 font-medium">View</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={auditPage} totalPages={Math.ceil(auditTotal / 15)} onPageChange={setAuditPage} total={auditTotal} pageSize={15} />
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'system' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-100 text-success-600"><Server className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">API Status</p><p className="text-lg font-bold text-success-600">{stats.systemHealth.api}</p></div></div></CardBody></Card>
          <Card><CardBody><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-600"><Server className="h-5 w-5" /></div><div><p className="text-sm text-secondary-500">Realtime Engine</p><p className="text-lg font-bold text-primary-600">{stats.systemHealth.realtime}</p></div></div></CardBody></Card>
          <Card><CardBody><div><p className="text-sm text-secondary-500">Database</p><p className="text-lg font-bold text-success-600">{stats.systemHealth.database}</p><div className="mt-3 space-y-1"><div className="flex justify-between text-xs"><span className="text-secondary-500">Total Users</span><span className="font-medium">{stats.totalUsers}</span></div><div className="flex justify-between text-xs"><span className="text-secondary-500">Total Customers</span><span className="font-medium">{stats.totalCustomers}</span></div></div></div></CardBody></Card>
          <Card><CardBody><div><p className="text-sm text-secondary-500">Security</p><div className="mt-2 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-success-500" /><p className="text-sm font-medium text-success-600">RLS Enabled</p></div><p className="mt-1 text-xs text-secondary-400">All tables owner/admin-scoped</p></div></CardBody></Card>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete User"
        message={<>Are you sure you want to delete <strong>{deleteTarget?.full_name}</strong>? All their customers will also be removed. This cannot be undone.</>}
        confirmLabel="Delete User"
        danger
      />

      <Modal open={!!auditDetail} onClose={() => setAuditDetail(null)} title="Audit Log Details" size="md">
        {auditDetail && (
          <div className="space-y-3">
            <div className="flex gap-3">
              <Avatar name={auditDetail.user?.full_name ?? 'Unknown'} src={auditDetail.user?.avatar_url} size="md" />
              <div>
                <p className="text-sm font-medium text-secondary-800">{auditDetail.user?.full_name ?? 'Unknown'}</p>
                <p className="text-xs text-secondary-400 capitalize">{auditDetail.user?.role ?? ''}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs font-medium text-secondary-400">Log ID</p><p className="font-mono text-xs text-secondary-600">{auditDetail.id}</p></div>
              <div><p className="text-xs font-medium text-secondary-400">Action</p><p className="text-secondary-700 capitalize">{auditDetail.action.replace(/_/g, ' ')}</p></div>
              <div><p className="text-xs font-medium text-secondary-400">Module</p><p className="text-secondary-700 capitalize">{auditDetail.module ?? '—'}</p></div>
              <div><p className="text-xs font-medium text-secondary-400">Timestamp</p><p className="text-secondary-700">{formatDateTime(auditDetail.created_at)}</p></div>
              <div><p className="text-xs font-medium text-secondary-400">IP Address</p><p className="text-secondary-700">{auditDetail.ip_address ?? 'N/A'}</p></div>
              <div><p className="text-xs font-medium text-secondary-400">Browser/Device</p><p className="text-secondary-700 text-xs">{auditDetail.user_agent ?? 'N/A'}</p></div>
            </div>
            {auditDetail.description && (
              <div><p className="text-xs font-medium text-secondary-400 mb-1">Description</p><p className="text-sm text-secondary-700 rounded-lg bg-secondary-50 p-3">{auditDetail.description}</p></div>
            )}
            {auditDetail.previous_value && (
              <div><p className="text-xs font-medium text-secondary-400 mb-1">Previous Value</p><p className="text-sm text-secondary-700 rounded-lg bg-danger-50 p-3">{auditDetail.previous_value}</p></div>
            )}
            {auditDetail.new_value && (
              <div><p className="text-xs font-medium text-secondary-400 mb-1">New Value</p><p className="text-sm text-secondary-700 rounded-lg bg-success-50 p-3">{auditDetail.new_value}</p></div>
            )}
          </div>
        )}
      </Modal>
      <Modal open={!!ticketDetail} onClose={() => setTicketDetail(null)} title="Manage Support Ticket" size="lg">
        {ticketDetail && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-secondary-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-secondary-900">{ticketDetail.subject}</h3>
                <p className="text-sm text-secondary-500">#{ticketDetail.id.slice(0, 8)} · Created by {ticketDetail.user?.full_name ?? 'Unknown'}</p>
              </div>
              <div className="flex items-center gap-2">
                <Select value={ticketDetail.status} onChange={(e) => handleUpdateTicketStatus(ticketDetail.id, e.target.value as TicketStatus)}>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </Select>
              </div>
            </div>

            <div className="prose prose-sm max-w-none text-secondary-700">
              <p>{ticketDetail.message}</p>
            </div>

            <div className="space-y-4 pt-4 border-t border-secondary-200">
              <h4 className="text-sm font-semibold text-secondary-900 text-left">Replies</h4>
              <div className="max-h-60 overflow-y-auto space-y-3">
                {ticketDetail.replies?.length === 0 ? (
                  <p className="text-sm text-secondary-500">No replies yet.</p>
                ) : (
                  ticketDetail.replies?.map((r) => (
                    <div key={r.id} className="bg-secondary-50 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-secondary-900">{r.user?.full_name ?? 'Unknown'}</span>
                        <span className="text-xs text-secondary-500">{formatDateTime(r.created_at)}</span>
                      </div>
                      <p className="text-sm text-secondary-700">{r.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3">
              <textarea
                value={ticketReply}
                onChange={(e) => setTicketReply(e.target.value)}
                placeholder="Write a reply..."
                className="w-full rounded-lg border border-secondary-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                rows={3}
              />
              <div className="flex justify-end">
                <Button onClick={handleReplyTicket} disabled={!ticketReply.trim() || ticketDetail.status === 'closed'}>
                  Send Reply
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ========== USER DETAIL MODAL ========== */}
      <Modal open={!!selectedUserSummary} onClose={() => { setSelectedUserSummary(null); setSelectedCustomer(null); }} title={selectedCustomer ? 'Customer Details' : 'User Details'} size="lg">
        {selectedCustomer ? (
          <div className="space-y-6 text-left">
            <button onClick={() => setSelectedCustomer(null)} className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              ← Back to User
            </button>
            <div className="flex items-center gap-4">
              <Avatar name={selectedCustomer.name} size="lg" />
              <div>
                <h3 className="text-lg font-semibold text-secondary-900">{selectedCustomer.name}</h3>
                <Badge color={CUST_STATUS_COLORS[selectedCustomer.status] ?? 'secondary'} dot className="capitalize mt-1">{selectedCustomer.status}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-secondary-900 flex items-center gap-1.5"><Users className="h-4 w-4 text-primary-500" />Personal</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-secondary-600"><Mail className="h-3.5 w-3.5 text-secondary-400" />{selectedCustomer.email}</div>
                  {selectedCustomer.phone && <div className="flex items-center gap-2 text-secondary-600"><Phone className="h-3.5 w-3.5 text-secondary-400" />{selectedCustomer.phone}</div>}
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-secondary-900 flex items-center gap-1.5"><Building2 className="h-4 w-4 text-primary-500" />Business</h4>
                <div className="space-y-2 text-sm">
                  {selectedCustomer.company && <div className="flex items-center gap-2 text-secondary-600"><Briefcase className="h-3.5 w-3.5 text-secondary-400" />{selectedCustomer.company}</div>}
                  {selectedCustomer.industry && <div className="flex items-center gap-2 text-secondary-600"><Tag className="h-3.5 w-3.5 text-secondary-400" />{selectedCustomer.industry}</div>}
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-secondary-900 flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary-500" />Location</h4>
                <div className="space-y-2 text-sm">
                  {selectedCustomer.city && <div className="text-secondary-600">{selectedCustomer.city}{selectedCustomer.state ? `, ${selectedCustomer.state}` : ''}</div>}
                  {selectedCustomer.country && <div className="flex items-center gap-2 text-secondary-600"><Globe className="h-3.5 w-3.5 text-secondary-400" />{selectedCustomer.country}</div>}
                  {selectedCustomer.address && <div className="text-secondary-600">{selectedCustomer.address}</div>}
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-secondary-900 flex items-center gap-1.5"><ActivityIcon className="h-4 w-4 text-primary-500" />CRM</h4>
                <div className="space-y-2 text-sm">
                  {selectedCustomer.lead_source && <div className="text-secondary-600">Source: {selectedCustomer.lead_source}</div>}
                  <div className="text-secondary-600">Created: {formatDate(selectedCustomer.created_at)}</div>
                  <div className="text-secondary-600">Updated: {formatDate(selectedCustomer.updated_at)}</div>
                  {selectedCustomer.assignee && <div className="flex items-center gap-2 text-secondary-600">Owner: <Avatar name={selectedCustomer.assignee.full_name} src={selectedCustomer.assignee.avatar_url} size="xs" /><span>{selectedCustomer.assignee.full_name}</span></div>}
                </div>
              </div>
            </div>
            {selectedCustomer.notes && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-secondary-900">Notes</h4>
                <p className="text-sm text-secondary-600 bg-secondary-50 rounded-lg p-3">{selectedCustomer.notes}</p>
              </div>
            )}
          </div>
        ) : selectedUserSummary ? (
          <div className="space-y-6 text-left">
            {/* User Information */}
            <div className="flex items-center gap-4">
              <Avatar name={selectedUserSummary.user.full_name} src={selectedUserSummary.user.avatar_url} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-semibold text-secondary-900">{selectedUserSummary.user.full_name}</h3>
                <p className="text-sm text-secondary-500">{selectedUserSummary.user.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge color={selectedUserSummary.user.role === 'admin' ? 'primary' : 'secondary'} className="capitalize">{selectedUserSummary.user.role}</Badge>
                  <Badge color={selectedUserSummary.user.status === 'active' ? 'success' : 'warning'} dot className="capitalize">{selectedUserSummary.user.status}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {selectedUserSummary.user.phone && (
                <div className="flex items-center gap-2 text-sm text-secondary-600"><Phone className="h-3.5 w-3.5 text-secondary-400" />{selectedUserSummary.user.phone}</div>
              )}
              <div className="flex items-center gap-2 text-sm text-secondary-600"><Calendar className="h-3.5 w-3.5 text-secondary-400" />Joined {formatDate(selectedUserSummary.user.created_at)}</div>
            </div>

            {/* Customer Summary Cards */}
            <div>
              <h4 className="text-sm font-semibold text-secondary-900 mb-3">Customer Summary</h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-secondary-50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-secondary-800">{selectedUserSummary.totalCustomers}</p>
                  <p className="text-xs text-secondary-500">Total</p>
                </div>
                <div className="bg-success-50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-success-600">{selectedUserSummary.activeCustomers}</p>
                  <p className="text-xs text-success-600">Active</p>
                </div>
                <div className="bg-secondary-50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-secondary-500">{selectedUserSummary.inactiveCustomers}</p>
                  <p className="text-xs text-secondary-500">Inactive</p>
                </div>
                <div className="bg-primary-50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-primary-600">{selectedUserSummary.leads}</p>
                  <p className="text-xs text-primary-600">Leads</p>
                </div>
                <div className="bg-danger-50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-danger-600">{selectedUserSummary.churned}</p>
                  <p className="text-xs text-danger-600">Churned</p>
                </div>
              </div>
            </div>

            {/* User's Customers Table */}
            <div>
              <h4 className="text-sm font-semibold text-secondary-900 mb-3">Customers ({selectedUserSummary.totalCustomers})</h4>
              {userCustomersLoading ? (
                <TableSkeleton rows={3} />
              ) : userCustomers.length === 0 ? (
                <div className="text-center py-8">
                  <Building2 className="h-10 w-10 text-secondary-300 mx-auto mb-2" />
                  <p className="text-sm text-secondary-500">No customers assigned to this user.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-secondary-200 rounded-lg">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Customer</th>
                        <th className="hidden sm:table-cell px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Company</th>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Status</th>
                        <th className="hidden md:table-cell px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">City</th>
                        <th className="hidden lg:table-cell px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-100">
                      {userCustomers.map((c) => (
                        <tr key={c.id} className="hover:bg-secondary-50/50 cursor-pointer transition-colors" onClick={() => setSelectedCustomer(c)}>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <Avatar name={c.name} size="xs" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-secondary-800 truncate">{c.name}</p>
                                <p className="text-xs text-secondary-500 truncate">{c.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden sm:table-cell px-4 py-2.5 text-sm text-secondary-600 truncate">{c.company ?? '—'}</td>
                          <td className="px-4 py-2.5"><Badge color={CUST_STATUS_COLORS[c.status] ?? 'secondary'} dot className="capitalize">{c.status}</Badge></td>
                          <td className="hidden md:table-cell px-4 py-2.5 text-sm text-secondary-600">{c.city ?? '—'}</td>
                          <td className="hidden lg:table-cell px-4 py-2.5 text-sm text-secondary-500">{formatDate(c.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
