import { useNavigate } from 'react-router-dom';
import {
  Users, UserPlus, Activity as ActivityIcon,
  TrendingUp, TrendingDown, Calendar, ArrowRight, Plus, Download, Bell,
  UserCheck, UserX, RefreshCw, AlertCircle, ScrollText, Building2,
  MessageSquare, Server, Database, HardDrive, Filter, MoreHorizontal
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAuth } from '@/context/AuthContext';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatNumber, timeAgo, formatDate } from '@/utils/format';
import { classNames } from '@/utils/validation';

const PIE_COLORS = ['#2563eb', '#22c55e', '#f59e0b', '#ef4444', '#3b82f6', '#94a3b8'];

const HEALTH_COLOR: Record<string, string> = {
  Healthy: 'success',
  Warning: 'warning',
  Critical: 'danger',
  Unknown: 'secondary',
};

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: { value: string; up: boolean | null };
  color: string;
}

function StatCard({ title, value, icon: Icon, trend, color }: StatCardProps) {
  return (
    <Card hover className="h-full">
      <CardBody className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-secondary-500 uppercase tracking-widest mb-1">{title}</p>
            <p className="mt-1 text-3xl font-extrabold text-secondary-900 tracking-tight">{value}</p>
            {trend && (
              <div
                className={classNames(
                  'mt-3 flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-md w-fit',
                  trend.up === true ? 'bg-success-50 text-success-700' : trend.up === false ? 'bg-danger-50 text-danger-700' : 'bg-secondary-50 text-secondary-600'
                )}
              >
                {trend.up === true ? <TrendingUp className="h-3.5 w-3.5" /> : trend.up === false ? <TrendingDown className="h-3.5 w-3.5" /> : null}
                {trend.value}
              </div>
            )}
          </div>
          <div className={classNames('flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm border border-white/20', color)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const { stats, loading, error, formatGrowthLabel } = useDashboardData();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900 tracking-tight">Enterprise Command Center</h1>
          <p className="text-sm text-secondary-500 mt-1">Loading real-time operational data...</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Unable to load dashboard metrics"
        description={error ?? 'An unexpected system error occurred. Database query may have failed.'}
        action={<Button onClick={() => window.location.reload()}>Retry</Button>}
      />
    );
  }

  const isAdmin = profile?.role === 'admin';
  const overallGrowth = formatGrowthLabel(stats.growth.overallGrowthPercent);
  const dailyGrowth = formatGrowthLabel(stats.growth.dailyPercent);

  return (
    <div className="space-y-8 animate-fade-in pb-8">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 bg-white p-6 rounded-2xl border border-secondary-200 shadow-sm">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-extrabold text-secondary-900 tracking-tight">
              {isAdmin ? 'System Overview' : 'My Workspace'}
            </h1>
            <Badge color={isAdmin ? 'primary' : 'success'} className="uppercase tracking-widest text-[10px] font-bold">
              {isAdmin ? 'Admin View' : 'Customer View'}
            </Badge>
          </div>
          <p className="text-base text-secondary-500">
            Welcome back, <span className="font-semibold text-secondary-800">{profile?.full_name}</span>. Here's what's happening today.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-3">
          <Button variant="outline" icon={Download} onClick={() => navigate('/reports')}>
            Generate Report
          </Button>
          <Button icon={Plus} onClick={() => navigate('/customers')}>
            {isAdmin ? 'Add Client' : 'Add Record'}
          </Button>
        </div>
      </div>

      {/* KPI Section */}
      <h2 className="text-lg font-bold text-secondary-900 tracking-tight flex items-center gap-2">
        <ActivityIcon className="h-5 w-5 text-primary-500" /> Key Performance Indicators
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {isAdmin ? (
          <>
            <StatCard title="Total Customers" value={formatNumber(stats.customers.total)} icon={Users} color="bg-primary-600 text-white" trend={{ value: `${overallGrowth.text} growth`, up: overallGrowth.up }} />
            <StatCard title="Leads" value={formatNumber(stats.customers.leads)} icon={UserPlus} color="bg-accent-500 text-white" trend={{ value: 'Pipeline', up: null }} />
            <StatCard title="Active Customers" value={formatNumber(stats.customers.active)} icon={UserCheck} color="bg-success-500 text-white" trend={{ value: 'Converted', up: true }} />
            <StatCard title="Inactive / Churned" value={formatNumber(stats.customers.inactive + stats.customers.churned)} icon={UserX} color="bg-danger-500 text-white" trend={{ value: `${stats.customers.churned} churned`, up: false }} />
            <StatCard title="Total Users" value={formatNumber(stats.users?.totalUsers ?? 0)} icon={Users} color="bg-primary-500 text-white" trend={{ value: `${stats.users?.activeUsers ?? 0} active`, up: null }} />
            <StatCard title="New Today" value={formatNumber(stats.customers.newToday)} icon={Calendar} color="bg-accent-500 text-white" trend={{ value: `${dailyGrowth.text} vs yest.`, up: dailyGrowth.up }} />
            <StatCard title="Open Tickets" value={formatNumber(stats.tickets.open)} icon={MessageSquare} color="bg-danger-400 text-white" trend={{ value: `${stats.tickets.inProgress} in progress`, up: false }} />
            <StatCard title="Unread Notifs" value={formatNumber(stats.operations.unreadNotifications)} icon={Bell} color="bg-secondary-800 text-white" trend={{ value: 'Pending', up: null }} />
            <StatCard
              title="System Health"
              value={stats.systemHealth.database}
              icon={Server}
              color={`bg-${HEALTH_COLOR[stats.systemHealth.database] ?? 'secondary'}-600 text-white`}
              trend={{ value: `DB: ${stats.systemHealth.database}`, up: stats.systemHealth.database === 'Healthy' }}
            />
            <StatCard title="Follow-ups" value={formatNumber(stats.operations.pendingFollowUps)} icon={Calendar} color="bg-warning-500 text-white" trend={{ value: 'Pending', up: null }} />
          </>
        ) : (
          <>
            <StatCard title="My Customers" value={formatNumber(stats.customers.total)} icon={Users} color="bg-primary-600 text-white" trend={{ value: `${overallGrowth.text} growth`, up: overallGrowth.up }} />
            <StatCard title="Active Customers" value={formatNumber(stats.customers.active)} icon={UserCheck} color="bg-success-500 text-white" trend={{ value: `${stats.customers.leads} leads`, up: true }} />
            <StatCard title="Customers Added" value={formatNumber(stats.customers.newThisMonth)} icon={UserPlus} color="bg-accent-500 text-white" trend={{ value: 'This month', up: true }} />
            <StatCard title="Open Tickets" value={formatNumber(stats.tickets.open)} icon={MessageSquare} color="bg-warning-500 text-white" trend={{ value: `${stats.tickets.inProgress} in progress`, up: false }} />
            <StatCard title="Unread Alerts" value={formatNumber(stats.operations.unreadNotifications)} icon={Bell} color="bg-secondary-800 text-white" trend={{ value: 'New notifications', up: null }} />
          </>
        )}
      </div>

      {/* Pipeline Reconciliation (Admin only) */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-secondary-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-secondary-500 uppercase tracking-widest mb-2">Pipeline Reconciliation</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="font-medium text-secondary-700">Lead: <strong>{stats.customers.leads}</strong></span>
            <span className="text-secondary-300">+</span>
            <span className="font-medium text-secondary-700">Active: <strong>{stats.customers.active}</strong></span>
            <span className="text-secondary-300">+</span>
            <span className="font-medium text-secondary-700">Inactive: <strong>{stats.customers.inactive}</strong></span>
            <span className="text-secondary-300">+</span>
            <span className="font-medium text-secondary-700">Churned: <strong>{stats.customers.churned}</strong></span>
            <span className="text-secondary-300">=</span>
            <span className="font-bold text-secondary-900">
              {stats.customers.leads + stats.customers.active + stats.customers.inactive + stats.customers.churned}
            </span>
            {stats.customers.leads + stats.customers.active + stats.customers.inactive + stats.customers.churned === stats.customers.total ? (
              <Badge color="success" className="text-[10px]">✓ Matches Total ({stats.customers.total})</Badge>
            ) : (
              <Badge color="danger" className="text-[10px]">✗ Mismatch! Total is {stats.customers.total}</Badge>
            )}
          </div>
        </div>
      )}

      {/* Quick Actions Panel */}
      <h2 className="text-lg font-bold text-secondary-900 tracking-tight flex items-center gap-2 mt-8">
        <Plus className="h-5 w-5 text-accent-500" /> Quick Actions
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Add Customer', icon: UserPlus, onClick: () => navigate('/customers'), color: 'text-primary-600 bg-primary-50 hover:bg-primary-100 border-primary-200' },
          { label: 'Create Ticket', icon: MessageSquare, onClick: () => navigate('/contact-admin'), color: 'text-warning-600 bg-warning-50 hover:bg-warning-100 border-warning-200' },
          { label: 'View Reports', icon: Download, onClick: () => navigate('/reports'), color: 'text-success-600 bg-success-50 hover:bg-success-100 border-success-200' },
          { label: 'My Settings', icon: Filter, onClick: () => navigate('/settings'), color: 'text-secondary-600 bg-secondary-50 hover:bg-secondary-100 border-secondary-200' },
        ].map((action, i) => (
          <button key={i} onClick={action.onClick} className={classNames('flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all duration-200', action.color)}>
            <action.icon className="h-6 w-6" />
            <span className="text-sm font-semibold">{action.label}</span>
          </button>
        ))}
        {isAdmin && [
          { label: 'Manage Users', icon: Users, onClick: () => navigate('/admin/dashboard'), color: 'text-accent-600 bg-accent-50 hover:bg-accent-100 border-accent-200' },
          { label: 'System Audit', icon: ScrollText, onClick: () => navigate('/admin/dashboard'), color: 'text-danger-600 bg-danger-50 hover:bg-danger-100 border-danger-200' },
        ].map((action, i) => (
          <button key={i + 10} onClick={action.onClick} className={classNames('flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all duration-200', action.color)}>
            <action.icon className="h-6 w-6" />
            <span className="text-sm font-semibold">{action.label}</span>
          </button>
        ))}
      </div>

      {/* Analytics Section */}
      <h2 className="text-lg font-bold text-secondary-900 tracking-tight flex items-center gap-2 mt-8">
        <TrendingUp className="h-5 w-5 text-success-500" /> Operational Analytics
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader className="border-b border-secondary-100"><CardTitle>Customer Registration Trends (6 months)</CardTitle></CardHeader>
          <CardBody className="p-6">
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={stats.monthlyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCustomers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500, paddingTop: '10px' }} />
                <Area type="monotone" dataKey="customers" stroke="#2563eb" strokeWidth={3} fill="url(#colorCustomers)" name="New customers" />
              </AreaChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b border-secondary-100"><CardTitle>Status Breakdown</CardTitle></CardHeader>
          <CardBody className="p-6">
            {stats.statusBreakdown.length === 0 ? (
              <p className="text-sm text-secondary-400 text-center py-16 font-medium">Insufficient data points</p>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie data={stats.statusBreakdown} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={4}>
                    {stats.statusBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '13px', fontWeight: 500, boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Legend wrapperStyle={{ fontSize: '13px', textTransform: 'capitalize', fontWeight: 500, paddingTop: '20px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <Card className="shadow-sm">
          <CardHeader className="border-b border-secondary-100"><CardTitle>Customer Acquisition Breakdown</CardTitle></CardHeader>
          <CardBody className="p-6">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={stats.acquisitionData} margin={{ left: 0, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500, paddingTop: '10px' }} />
                <Bar dataKey="leads" stackId="a" fill="#f59e0b" name="Leads" radius={[0, 0, 0, 0]} barSize={36} />
                <Bar dataKey="active" stackId="a" fill="#22c55e" name="Active" radius={[0, 0, 0, 0]} barSize={36} />
                <Bar dataKey="churned" stackId="a" fill="#ef4444" name="Churned" radius={[6, 6, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b border-secondary-100"><CardTitle>Top Lead Sources</CardTitle></CardHeader>
          <CardBody className="p-6">
            {stats.leadSourceData.length === 0 ? (
              <p className="text-sm text-secondary-400 text-center py-16 font-medium">Insufficient data points</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.leadSourceData} margin={{ left: 0, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="source" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} angle={-20} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Leads" barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Enterprise Customer Table (Recent) */}
      <Card className="shadow-sm mt-8 border border-secondary-200">
        <CardHeader className="border-b border-secondary-100 flex items-center justify-between py-5 px-6">
          <CardTitle>Recent Customer Records</CardTitle>
          <button onClick={() => navigate('/customers')} className="text-sm text-primary-600 hover:text-primary-700 font-bold tracking-wide flex items-center gap-1.5 transition-colors">
            View Enterprise Directory <ArrowRight className="h-4 w-4" />
          </button>
        </CardHeader>
        <CardBody className="p-0">
          {stats.recentCustomers.length === 0 ? (
            <div className="py-12"><EmptyState icon={Users} title="No enterprise profiles" description="Import or add customers to populate directory." action={<Button size="sm" icon={Plus} onClick={() => navigate('/customers')}>Add Profile</Button>} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap">
                <thead className="bg-secondary-50/50 text-secondary-500 text-xs font-bold uppercase tracking-wider text-left">
                  <tr>
                    <th className="px-6 py-4">Profile</th>
                    <th className="px-6 py-4">Company</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Created Date</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {stats.recentCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-secondary-50/80 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} size="sm" />
                          <div>
                            <p className="text-sm font-bold text-secondary-900 group-hover:text-primary-600 transition-colors cursor-pointer" onClick={() => navigate(`/customers/${c.id}`)}>{c.name}</p>
                            <p className="text-xs font-medium text-secondary-500">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-secondary-700">{c.company || '—'}</td>
                      <td className="px-6 py-4">
                        <Badge color={c.status === 'active' ? 'success' : c.status === 'lead' ? 'primary' : c.status === 'churned' ? 'danger' : 'secondary'} className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-secondary-500">{formatDate(c.created_at)}</td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => navigate(`/customers/${c.id}`)} className="text-secondary-400 hover:text-primary-600 p-1 rounded-md hover:bg-primary-50 transition-colors">
                          <MoreHorizontal className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Real-time Panels Row */}
      <h2 className="text-lg font-bold text-secondary-900 tracking-tight flex items-center gap-2 mt-8">
        <RefreshCw className="h-5 w-5 text-secondary-500" /> Live Feed & System Status
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader className="border-b border-secondary-100"><CardTitle>Live Activity Stream</CardTitle></CardHeader>
          <CardBody className="p-0">
            {stats.recentActivity.length === 0 ? (
              <div className="py-12"><EmptyState icon={ActivityIcon} title="System idle" /></div>
            ) : (
              <div className="divide-y divide-secondary-100 max-h-[400px] overflow-y-auto">
                {stats.recentActivity.map((a) => (
                  <div key={a.id} className="flex items-start gap-4 px-6 py-4 hover:bg-secondary-50/50 transition-colors">
                    <Avatar name={a.user?.full_name ?? 'System'} src={a.user?.avatar_url} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-secondary-800">
                        <span className="font-bold text-secondary-900">{a.user?.full_name ?? 'System Process'}</span> {a.description ?? a.action}
                      </p>
                      <p className="text-xs font-semibold text-secondary-400 mt-1 flex items-center gap-1.5 uppercase tracking-wider">
                        {timeAgo(a.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader className="border-b border-secondary-100"><CardTitle>Support Overview</CardTitle></CardHeader>
            <CardBody className="p-6">
              <div className="grid grid-cols-3 gap-4 mb-2">
                <div className="bg-secondary-50 rounded-xl p-4 text-center border border-secondary-100">
                  <p className="text-xs font-bold text-secondary-500 uppercase tracking-widest mb-1">Open</p>
                  <p className="text-2xl font-extrabold text-danger-600">{stats.tickets.open}</p>
                </div>
                <div className="bg-secondary-50 rounded-xl p-4 text-center border border-secondary-100">
                  <p className="text-xs font-bold text-secondary-500 uppercase tracking-widest mb-1">In Progress</p>
                  <p className="text-2xl font-extrabold text-warning-600">{stats.tickets.inProgress}</p>
                </div>
                <div className="bg-secondary-50 rounded-xl p-4 text-center border border-secondary-100">
                  <p className="text-xs font-bold text-secondary-500 uppercase tracking-widest mb-1">Resolved</p>
                  <p className="text-2xl font-extrabold text-success-600">{stats.tickets.resolved}</p>
                </div>
              </div>
              <Button variant="outline" className="w-full mt-4" onClick={() => navigate('/contact-admin')}>
                Manage Support Queue
              </Button>
            </CardBody>
          </Card>

          {isAdmin && (
            <Card className="shadow-sm">
              <CardHeader className="border-b border-secondary-100"><CardTitle>System Endpoints Check</CardTitle></CardHeader>
              <CardBody className="p-0">
                <div className="divide-y divide-secondary-100">
                  <div className="flex items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Database className="h-5 w-5 text-secondary-400" />
                      <span className="text-sm font-bold text-secondary-800">Primary Database</span>
                    </div>
                    <Badge color={HEALTH_COLOR[stats.systemHealth.database] as 'success' | 'warning' | 'danger' | 'secondary'} className="uppercase font-bold tracking-wider text-[10px]">{stats.systemHealth.database}</Badge>
                  </div>
                  <div className="flex items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Server className="h-5 w-5 text-secondary-400" />
                      <span className="text-sm font-bold text-secondary-800">API Gateway</span>
                    </div>
                    <Badge color={HEALTH_COLOR[stats.systemHealth.api] as 'success' | 'warning' | 'danger' | 'secondary'} className="uppercase font-bold tracking-wider text-[10px]">{stats.systemHealth.api}</Badge>
                  </div>
                  <div className="flex items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Bell className="h-5 w-5 text-secondary-400" />
                      <span className="text-sm font-bold text-secondary-800">WebSocket / Realtime</span>
                    </div>
                    <Badge color={HEALTH_COLOR[stats.systemHealth.realtime] as 'success' | 'warning' | 'danger' | 'secondary'} className="uppercase font-bold tracking-wider text-[10px]">{stats.systemHealth.realtime}</Badge>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
