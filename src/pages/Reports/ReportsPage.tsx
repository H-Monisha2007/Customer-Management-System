import { useState, useEffect } from 'react';
import {
  FileBarChart, Users, TrendingUp, DollarSign, Printer, FileText, Calendar,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { logActivity } from '@/services/activityService';
import { getCustomerMetrics } from '@/services/metricsService';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { exportToCSV, exportToExcel, exportToPDF, printData } from '@/utils/export';
import { formatDate, formatNumber } from '@/utils/format';

type ReportType = 'customer' | 'monthly' | 'pipeline' | 'lead' | 'growth';

const REPORT_LABELS: Record<ReportType, string> = {
  customer: 'Customer Report',
  monthly: 'Monthly Report',
  pipeline: 'Pipeline Report',
  lead: 'Lead Report',
  growth: 'Growth Report',
};

export default function ReportsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const isAdmin = profile?.role === 'admin';

  const [reportType, setReportType] = useState<ReportType>('customer');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<Record<string, unknown>[]>([]);
  const [chartData, setChartData] = useState<Record<string, unknown>[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, leads: 0, inactive: 0, churned: 0 });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!profile) return;
      setLoading(true);
      setError(null);
      try {
        // Get authoritative metrics from the central engine
        const metrics = await getCustomerMetrics(isAdmin, profile.id);

        // Fetch raw data for table/charts
        let query = supabase.from('customers').select('*');
        if (!isAdmin) query = query.eq('user_id', profile.id);
        const { data, error: fetchError } = await query.order('created_at', { ascending: false });
        if (fetchError) throw fetchError;
        const rows = (data ?? []) as Record<string, unknown>[];

        // Build chart data based on report type
        let chart: Record<string, unknown>[] = [];
        if (reportType === 'monthly' || reportType === 'growth') {
          const map = new Map<string, { month: string; customers: number }>();
          rows.forEach((r) => {
            const d = new Date(r.created_at as string);
            const key = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            const entry = map.get(key) ?? { month: key, customers: 0 };
            entry.customers += 1;
            map.set(key, entry);
          });
          chart = Array.from(map.values()).slice(-6);
        } else if (reportType === 'pipeline') {
          // Pipeline: status breakdown from actual data
          const map = new Map<string, { status: string; count: number }>();
          rows.forEach((r) => {
            const st = (r.status as string) || 'unknown';
            const entry = map.get(st) ?? { status: st, count: 0 };
            entry.count += 1;
            map.set(st, entry);
          });
          chart = Array.from(map.values());
        } else if (reportType === 'lead') {
          const map = new Map<string, { source: string; count: number }>();
          rows.forEach((r) => {
            const src = (r.lead_source as string) || 'Unknown';
            const entry = map.get(src) ?? { source: src, count: 0 };
            entry.count += 1;
            map.set(src, entry);
          });
          chart = Array.from(map.values()).sort((a, b) => b.count - a.count);
        } else {
          // Customer report: by status
          const map = new Map<string, { status: string; count: number }>();
          rows.forEach((r) => {
            const st = (r.status as string) || 'unknown';
            const entry = map.get(st) ?? { status: st, count: 0 };
            entry.count += 1;
            map.set(st, entry);
          });
          chart = Array.from(map.values());
        }

        if (!cancelled) {
          setReportData(rows);
          setChartData(chart);
          // Summary uses authoritative metrics — guaranteed consistent with dashboard
          setSummary({
            total: metrics.total,
            active: metrics.active,
            leads: metrics.leads,
            inactive: metrics.inactive,
            churned: metrics.churned,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load report data');
          toast(err instanceof Error ? err.message : 'Failed to load report data', 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [profile, isAdmin, reportType, toast]);

  const handleExport = (format: 'csv' | 'excel' | 'pdf') => {
    const rows = reportData.map((r) => ({
      Name: r.name, Email: r.email, Phone: r.phone ?? '', Company: r.company ?? '', Industry: r.industry ?? '',
      City: r.city ?? '', Country: r.country ?? '', Status: r.status, 'Lead Source': r.lead_source ?? '',
      'Created At': formatDate(r.created_at as string), 'Updated At': formatDate(r.updated_at as string),
    }));

    if (format === 'csv') {
      exportToCSV(`${reportType}-report.csv`, rows);
    } else if (format === 'excel') {
      exportToExcel(`${reportType}-report.xlsx`, rows);
    } else {
      const head = ['Name', 'Email', 'Company', 'Industry', 'Status', 'Lead Source', 'Created At'];
      const body = reportData.map((r) => [r.name as string, r.email as string, (r.company as string) ?? '', (r.industry as string) ?? '', r.status as string, (r.lead_source as string) ?? '', formatDate(r.created_at as string)]);
      exportToPDF(REPORT_LABELS[reportType], `${reportType}-report.pdf`, head, body);
    }
    logActivity({ action: 'export', module: 'reports', entity_type: 'report', description: `Exported ${REPORT_LABELS[reportType]} as ${format.toUpperCase()}` });
    toast(`Report exported as ${format.toUpperCase()}`, 'success');
  };

  const handlePrint = () => {
    const head = ['Name', 'Email', 'Company', 'Status', 'Created At'];
    const rows = reportData.map((r) => [r.name as string, r.email as string, (r.company as string) ?? '', r.status as string, formatDate(r.created_at as string)]);
    printData(REPORT_LABELS[reportType], head, rows);
    logActivity({ action: 'export', module: 'reports', entity_type: 'report', description: `Printed ${REPORT_LABELS[reportType]}` });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-secondary-800">Reports</h1>
          <p className="text-sm text-secondary-500">Generate and export customer analytics reports</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={Printer} onClick={handlePrint}>Print</Button>
          <div className="flex gap-1">
            <Button variant="outline" icon={FileText} onClick={() => handleExport('csv')}>CSV</Button>
            <Button variant="outline" icon={FileText} onClick={() => handleExport('excel')}>Excel</Button>
            <Button variant="outline" icon={FileText} onClick={() => handleExport('pdf')}>PDF</Button>
          </div>
        </div>
      </div>

      {/* Report type selector */}
      <Card>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {([
            { type: 'customer' as const, label: 'Customer Report', icon: Users, desc: 'All customers' },
            { type: 'monthly' as const, label: 'Monthly Report', icon: Calendar, desc: 'Monthly trends' },
            { type: 'pipeline' as const, label: 'Pipeline Report', icon: TrendingUp, desc: 'Status pipeline' },
            { type: 'lead' as const, label: 'Lead Report', icon: FileBarChart, desc: 'Lead sources' },
            { type: 'growth' as const, label: 'Growth Report', icon: TrendingUp, desc: 'Growth over time' },
          ]).map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.type}
                onClick={() => setReportType(r.type)}
                className={`flex flex-col items-start gap-2 rounded-xl border-2 p-4 text-left transition-colors ${reportType === r.type ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300'}`}
              >
                <Icon className={`h-5 w-5 ${reportType === r.type ? 'text-primary-600' : 'text-secondary-400'}`} />
                <div>
                  <p className={`text-sm font-medium ${reportType === r.type ? 'text-primary-700' : 'text-secondary-700'}`}>{r.label}</p>
                  <p className="text-xs text-secondary-500">{r.desc}</p>
                </div>
              </button>
            );
          })}
        </CardBody>
      </Card>

      {/* Summary cards — consistent with dashboard */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      ) : error ? (
        <Card><CardBody><EmptyState icon={FileBarChart} title="Unable to load report" description={error} action={<Button onClick={() => window.location.reload()}>Retry</Button>} /></CardBody></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card><CardBody><p className="text-sm text-secondary-500">Total Customers</p><p className="mt-1 text-2xl font-bold text-secondary-800">{formatNumber(summary.total)}</p></CardBody></Card>
          <Card><CardBody><p className="text-sm text-secondary-500">Active</p><p className="mt-1 text-2xl font-bold text-success-600">{formatNumber(summary.active)}</p></CardBody></Card>
          <Card><CardBody><p className="text-sm text-secondary-500">Leads</p><p className="mt-1 text-2xl font-bold text-primary-600">{formatNumber(summary.leads)}</p></CardBody></Card>
          <Card><CardBody><p className="text-sm text-secondary-500">Inactive</p><p className="mt-1 text-2xl font-bold text-warning-600">{formatNumber(summary.inactive)}</p></CardBody></Card>
          <Card><CardBody><p className="text-sm text-secondary-500">Churned</p><p className="mt-1 text-2xl font-bold text-danger-600">{formatNumber(summary.churned)}</p></CardBody></Card>
        </div>
      )}

      {/* Chart */}
      {!loading && !error && chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>{REPORT_LABELS[reportType]} — Chart</CardTitle></CardHeader>
          <CardBody>
            <ResponsiveContainer width="100%" height={320}>
              {reportType === 'lead' ? (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="source" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Leads" />
                </BarChart>
              ) : reportType === 'pipeline' ? (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Customers" />
                </BarChart>
              ) : reportType === 'customer' ? (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} name="Customers" />
                </BarChart>
              ) : (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="customers" fill="#2563eb" radius={[6, 6, 0, 0]} name="New Customers" />
                </BarChart>
              )}
            </ResponsiveContainer>
          </CardBody>
        </Card>
      )}

      {/* Data table preview */}
      {!loading && !error && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>{REPORT_LABELS[reportType]} — Data Preview</CardTitle>
            <Badge color="primary">{reportData.length} records</Badge>
          </CardHeader>
          <CardBody className="p-0">
            {reportData.length === 0 ? (
              <p className="text-sm text-secondary-400 text-center py-12">No data available for this report</p>
            ) : (
              <div className="overflow-x-auto max-h-96">
                <table className="w-full">
                  <thead className="sticky top-0">
                    <tr className="border-b border-secondary-100 bg-secondary-50">
                      <th className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Name</th>
                      <th className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Email</th>
                      <th className="hidden md:table-cell px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Company</th>
                      <th className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Status</th>
                      <th className="hidden lg:table-cell px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary-100">
                    {reportData.slice(0, 50).map((r) => (
                      <tr key={r.id as string} className="hover:bg-secondary-50/50">
                        <td className="px-5 py-2.5 text-sm font-medium text-secondary-800">{r.name as string}</td>
                        <td className="px-5 py-2.5 text-sm text-secondary-600">{r.email as string}</td>
                        <td className="hidden md:table-cell px-5 py-2.5 text-sm text-secondary-600">{(r.company as string) ?? '—'}</td>
                        <td className="px-5 py-2.5"><Badge color={r.status === 'active' ? 'success' : r.status === 'lead' ? 'primary' : r.status === 'churned' ? 'danger' : 'secondary'} className="capitalize">{r.status as string}</Badge></td>
                        <td className="hidden lg:table-cell px-5 py-2.5 text-sm text-secondary-500">{formatDate(r.created_at as string)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
