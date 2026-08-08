import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Building2, MapPin, Pencil, Calendar } from 'lucide-react';
import { fetchCustomerById } from '@/services/customerService';
import { fetchTimeline } from '@/services/timelineService';
import { useToast } from '@/context/ToastContext';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Timeline } from '@/components/ui/Timeline';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/utils/format';
import type { Customer, CustomerTimelineWithUser } from '@/types';

const STATUS_COLORS: Record<string, 'success' | 'primary' | 'secondary' | 'danger'> = {
  active: 'success', lead: 'primary', inactive: 'secondary', churned: 'danger',
};

export default function CustomerTimelinePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [entries, setEntries] = useState<CustomerTimelineWithUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [c, t] = await Promise.all([fetchCustomerById(id), fetchTimeline(id)]);
      setCustomer(c);
      setEntries(t);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load timeline', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => { load(); }, [load]);

  if (!loading && !customer) {
    return (
      <EmptyState
        icon={Building2}
        title="Customer not found"
        description="This customer may have been deleted."
        action={<Button onClick={() => navigate('/customers')}>Back to Customers</Button>}
      />
    );
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/customers')} className="p-2 rounded-lg text-secondary-500 hover:bg-secondary-100 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-800">Customer Timeline</h1>
          <p className="text-sm text-secondary-500">Complete history for this customer</p>
        </div>
      </div>

      {/* Customer info card */}
      {customer && (
        <Card>
          <CardBody className="flex flex-col sm:flex-row items-start gap-5">
            <Avatar name={customer.name} size="xl" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold text-secondary-800">{customer.name}</h2>
                <Badge color={STATUS_COLORS[customer.status] ?? 'secondary'} dot className="capitalize">{customer.status}</Badge>
              </div>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                <div className="flex items-center gap-2 text-sm text-secondary-600">
                  <Mail className="h-4 w-4 text-secondary-400" /> {customer.email}
                </div>
                {customer.phone && (
                  <div className="flex items-center gap-2 text-sm text-secondary-600">
                    <Phone className="h-4 w-4 text-secondary-400" /> {customer.phone}
                  </div>
                )}
                {customer.company && (
                  <div className="flex items-center gap-2 text-sm text-secondary-600">
                    <Building2 className="h-4 w-4 text-secondary-400" /> {customer.company}
                  </div>
                )}
                {(customer.city || customer.country) && (
                  <div className="flex items-center gap-2 text-sm text-secondary-600">
                    <MapPin className="h-4 w-4 text-secondary-400" />
                    {[customer.city, customer.state, customer.country].filter(Boolean).join(', ')}
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-secondary-600">
                  <Calendar className="h-4 w-4 text-secondary-400" /> Added {formatDate(customer.created_at)}
                </div>
              </div>
            </div>
            <Button variant="outline" icon={Pencil} onClick={() => navigate('/customers')}>Edit</Button>
          </CardBody>
        </Card>
      )}

      {/* Timeline */}
      <Card>
        <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
        <CardBody>
          <Timeline entries={entries} loading={loading} />
        </CardBody>
      </Card>
    </div>
  );
}
