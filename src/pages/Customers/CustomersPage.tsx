import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, Filter, Download, Printer, Pencil, Trash2, Users, ChevronDown, X, FileText, Clock, AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchCustomers, createCustomer, updateCustomer, deleteCustomer, fetchDistinctValues, type CustomerQuery,
} from '@/services/customerService';
import { logActivity } from '@/services/activityService';
import { addTimelineEntry } from '@/services/timelineService';
import { createNotification } from '@/services/notificationService';
import { getAllProfiles } from '@/services/authService';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { CustomerFormModal } from './CustomerFormModal';
import { exportToCSV, exportToExcel, exportToPDF, printData } from '@/utils/export';
import { formatDate } from '@/utils/format';
import { classNames } from '@/utils/validation';
import type { Customer, CustomerInput, CustomerWithAssignee, Profile } from '@/types';

const STATUS_COLORS: Record<string, 'success' | 'primary' | 'secondary' | 'danger'> = {
  active: 'success', lead: 'primary', inactive: 'secondary', churned: 'danger',
};


export default function CustomersPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isAdmin = profile?.role === 'admin';

  const [customers, setCustomers] = useState<CustomerWithAssignee[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ status: 'all', country: 'all', industry: 'all', assignedUserId: 'all', dateFrom: '', dateTo: '' });
  const [countries, setCountries] = useState<string[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomerWithAssignee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  // Load filter options
  useEffect(() => {
    fetchDistinctValues('country').then(setCountries).catch(() => { });
    fetchDistinctValues('industry').then(setIndustries).catch(() => { });
    if (isAdmin) getAllProfiles().then(setProfiles).catch(() => { });
  }, [isAdmin]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query: CustomerQuery = {
        search: debouncedSearch || undefined,
        ...filters,
        sortBy, sortDir, page, pageSize,
      };
      const result = await fetchCustomers(query);
      setCustomers(result.data);
      setTotal(result.total);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load customers';
      setError(msg);
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters, sortBy, sortDir, page, pageSize, toast]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (data: CustomerInput) => {
    try {
      if (editing) {
        const prevStatus = editing.status;
        const prevName = editing.name;
        await updateCustomer(editing.id, data);
        await logActivity({ action: 'update', module: 'customer', entity_type: 'customer', entity_id: editing.id, description: `Updated customer: ${data.name}` });
        await addTimelineEntry({ customer_id: editing.id, event_type: 'customer_updated', description: `Customer details updated` });
        if (prevStatus !== data.status) {
          await addTimelineEntry({
            customer_id: editing.id, event_type: 'status_changed',
            description: `Status changed from ${prevStatus} to ${data.status}`,
            previous_value: prevStatus, new_value: data.status,
          });
          if (data.status === 'active' && prevStatus !== 'active') {
            await addTimelineEntry({ customer_id: editing.id, event_type: 'customer_reactivated', description: 'Customer reactivated' });
          }
        }
        if (prevName !== data.name) {
          await addTimelineEntry({
            customer_id: editing.id, event_type: 'profile_updated',
            description: `Name changed`, previous_value: prevName, new_value: data.name,
          });
        }
        await createNotification({ title: 'Customer updated', message: `Customer details for ${data.name} were modified.`, type: 'info' });
        toast('Customer updated successfully', 'success');
      } else {
        const created = await createCustomer(data);
        await logActivity({ action: 'create', module: 'customer', entity_type: 'customer', entity_id: created.id, description: `Created customer: ${data.name}` });
        await addTimelineEntry({ customer_id: created.id, event_type: 'customer_created', description: `Customer created: ${data.name}` });
        await createNotification({ title: 'New customer added', message: `${data.name} has been added to your customers.`, type: 'success' });
        toast('Customer created successfully', 'success');
      }
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save customer', 'error');
      throw err;
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await addTimelineEntry({ customer_id: deleteTarget.id, event_type: 'customer_deleted', description: `Customer deleted: ${deleteTarget.name}` });
      await deleteCustomer(deleteTarget.id);
      await logActivity({ action: 'delete', module: 'customer', entity_type: 'customer', entity_id: deleteTarget.id, description: `Deleted customer: ${deleteTarget.name}` });
      await createNotification({ title: 'Customer deleted', message: `Customer ${deleteTarget.name} has been successfully deleted.`, type: 'warning' });
      toast('Customer deleted successfully', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete customer', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const exportRows = (): Record<string, unknown>[] => {
    return customers.map((c) => ({
      Name: c.name, Email: c.email, Phone: c.phone ?? '', Company: c.company ?? '', Industry: c.industry ?? '',
      City: c.city ?? '', Country: c.country ?? '', Status: c.status, 'Lead Source': c.lead_source ?? '',
      'Assigned To': c.assignee?.full_name ?? '', 'Created At': formatDate(c.created_at), 'Updated At': formatDate(c.updated_at),
    }));
  };

  const handleExport = (format: 'csv' | 'excel' | 'pdf') => {
    const rows = exportRows();
    const head = ['Name', 'Email', 'Phone', 'Company', 'Industry', 'City', 'Country', 'Status', 'Lead Source', 'Assigned To', 'Created At'];
    const body = customers.map((c) => [c.name, c.email, c.phone ?? '', c.company ?? '', c.industry ?? '', c.city ?? '', c.country ?? '', c.status, c.lead_source ?? '', c.assignee?.full_name ?? '', formatDate(c.created_at)]);
    if (format === 'csv') exportToCSV('customers.csv', rows);
    else if (format === 'excel') exportToExcel('customers.xlsx', rows);
    else exportToPDF('Customer Report', 'customers.pdf', head, body);
    logActivity({ action: 'export', module: 'customer', entity_type: 'customer', description: `Exported ${customers.length} customers as ${format.toUpperCase()}` });
    setExportOpen(false);
    toast(`Exported ${customers.length} customers as ${format.toUpperCase()}`, 'success');
  };

  const handlePrint = () => {
    const head = ['Name', 'Email', 'Phone', 'Company', 'Status', 'Created At'];
    const rows = customers.map((c) => [c.name, c.email, c.phone ?? '', c.company ?? '', c.status, formatDate(c.created_at)]);
    printData('Customer List', head, rows);
    logActivity({ action: 'export', module: 'customer', entity_type: 'customer', description: 'Printed customer list' });
  };

  const resetFilters = () => {
    setFilters({ status: 'all', country: 'all', industry: 'all', assignedUserId: 'all', dateFrom: '', dateTo: '' });
    setSearch('');
    setPage(1);
  };

  const activeFilterCount = Object.values(filters).filter((v) => v && v !== 'all').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-secondary-800">Customers</h1>
          <p className="text-sm text-secondary-500">{total} total {total === 1 ? 'customer' : 'customers'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Button variant="outline" icon={Download} onClick={() => setExportOpen(!exportOpen)}>
              Export
            </Button>
            {exportOpen && (
              <div className="absolute right-0 mt-1 w-40 bg-white rounded-lg shadow-elevated border border-secondary-200 py-1 z-10 animate-scale-in">
                <button onClick={() => handleExport('csv')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export CSV</button>
                <button onClick={() => handleExport('excel')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export Excel</button>
                <button onClick={() => handleExport('pdf')} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-secondary-700 hover:bg-secondary-50"><FileText className="h-4 w-4" /> Export PDF</button>
              </div>
            )}
          </div>
          <Button variant="outline" icon={Printer} onClick={handlePrint}>Print</Button>
          <Button icon={Plus} onClick={() => { setEditing(null); setFormOpen(true); }}>Add Customer</Button>
        </div>
      </div>

      {/* Search + Filter toggle */}
      <Card>
        <CardBody className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input placeholder="Search by name, email, phone, company, city..." icon={Search} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant={showFilters ? 'primary' : 'outline'} icon={Filter} onClick={() => setShowFilters(!showFilters)}>
              Filters {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-white/20 px-1.5 text-xs">{activeFilterCount}</span>}
            </Button>
            {activeFilterCount > 0 && (
              <Button variant="ghost" icon={X} onClick={resetFilters}>Clear</Button>
            )}
          </div>

          {showFilters && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 animate-slide-down">
              <Select label="Status" value={filters.status} onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}>
                <option value="all">All statuses</option>
                <option value="lead">Lead</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="churned">Churned</option>
              </Select>
              <Select label="Country" value={filters.country} onChange={(e) => { setFilters({ ...filters, country: e.target.value }); setPage(1); }}>
                <option value="all">All countries</option>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Select label="Industry" value={filters.industry} onChange={(e) => { setFilters({ ...filters, industry: e.target.value }); setPage(1); }}>
                <option value="all">All industries</option>
                {industries.map((i) => <option key={i} value={i}>{i}</option>)}
              </Select>
              {isAdmin && (
                <Select label="Assigned User" value={filters.assignedUserId} onChange={(e) => { setFilters({ ...filters, assignedUserId: e.target.value }); setPage(1); }}>
                  <option value="all">All users</option>
                  {profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </Select>
              )}
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1.5">Date Range</label>
                <div className="flex gap-2">
                  <input type="date" value={filters.dateFrom} onChange={(e) => { setFilters({ ...filters, dateFrom: e.target.value }); setPage(1); }} className="w-full rounded-lg border border-secondary-300 px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                  <input type="date" value={filters.dateTo} onChange={(e) => { setFilters({ ...filters, dateTo: e.target.value }); setPage(1); }} className="w-full rounded-lg border border-secondary-300 px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Table */}
      <Card>
        {loading ? (
          <CardBody><TableSkeleton rows={6} /></CardBody>
        ) : error ? (
          <EmptyState
            icon={AlertCircle}
            title="Failed to load customers"
            description={error}
            action={<Button onClick={load}>Retry</Button>}
          />
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description={debouncedSearch || activeFilterCount > 0 ? 'Try adjusting your search or filters.' : 'Add your first customer to get started.'}
            action={<Button icon={Plus} onClick={() => { setEditing(null); setFormOpen(true); }}>Add Customer</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-secondary-100 bg-secondary-50/50">
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500 cursor-pointer" onClick={() => handleSort('name')}>
                      <span className="flex items-center gap-1">Name {sortBy === 'name' && <ChevronDown className={classNames('h-3 w-3', sortDir === 'asc' && 'rotate-180')} />}</span>
                    </th>
                    <th className="hidden md:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Company</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500 cursor-pointer" onClick={() => handleSort('status')}>
                      <span className="flex items-center gap-1">Status {sortBy === 'status' && <ChevronDown className={classNames('h-3 w-3', sortDir === 'asc' && 'rotate-180')} />}</span>
                    </th>
                    <th className="hidden lg:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Industry</th>
                    {isAdmin && <th className="hidden xl:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">Assigned To</th>}
                    <th className="hidden lg:table-cell px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500 cursor-pointer" onClick={() => handleSort('created_at')}>
                      <span className="flex items-center gap-1">Created {sortBy === 'created_at' && <ChevronDown className={classNames('h-3 w-3', sortDir === 'asc' && 'rotate-180')} />}</span>
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-secondary-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-secondary-50/50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-secondary-800 truncate">{c.name}</p>
                            <p className="text-xs text-secondary-500 truncate">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-5 py-3">
                        <p className="text-sm text-secondary-700 truncate">{c.company ?? '—'}</p>
                        <p className="text-xs text-secondary-400 truncate">{c.city ?? ''}{c.city && c.country ? ', ' : ''}{c.country ?? ''}</p>
                      </td>
                      <td className="px-5 py-3">
                        <Badge color={STATUS_COLORS[c.status] ?? 'secondary'} dot className="capitalize">{c.status}</Badge>
                      </td>
                      <td className="hidden lg:table-cell px-5 py-3 text-sm text-secondary-600">{c.industry ?? '—'}</td>
                      {isAdmin && (
                        <td className="hidden xl:table-cell px-5 py-3">
                          {c.assignee ? (
                            <div className="flex items-center gap-2">
                              <Avatar name={c.assignee.full_name} src={c.assignee.avatar_url} size="sm" />
                              <span className="text-sm text-secondary-600">{c.assignee.full_name}</span>
                            </div>
                          ) : <span className="text-sm text-secondary-400">—</span>}
                        </td>
                      )}
                      <td className="hidden lg:table-cell px-5 py-3 text-sm text-secondary-500">{formatDate(c.created_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => navigate(`/customers/${c.id}/timeline`)} className="p-1.5 rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-700" title="Timeline">
                            <Clock className="h-4 w-4" />
                          </button>
                          <button onClick={() => { setEditing(c as Customer); setFormOpen(true); }} className="p-1.5 rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-700" title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg text-danger-500 hover:bg-danger-50" title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-t border-secondary-100">
              <div className="flex items-center gap-2">
                <span className="text-sm text-secondary-500">Rows per page:</span>
                <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-secondary-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <Pagination page={page} totalPages={Math.ceil(total / pageSize)} onPageChange={setPage} total={total} pageSize={pageSize} />
            </div>
          </>
        )}
      </Card>

      <CustomerFormModal open={formOpen} onClose={() => setFormOpen(false)} onSave={handleSave} customer={editing} />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Customer"
        message={<>Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.</>}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
