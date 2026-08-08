import { useState, useEffect } from 'react';
import { Building2, Mail, Phone, MapPin, Briefcase } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { isValidEmail, isValidPhone } from '@/utils/validation';
import type { Customer, CustomerInput, CustomerStatus } from '@/types';

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: CustomerInput) => Promise<void>;
  customer?: Customer | null;
}

const STATUSES: CustomerStatus[] = ['lead', 'active', 'inactive', 'churned'];
const LEAD_SOURCES = ['Website', 'Referral', 'Cold Call', 'Email Campaign', 'Social Media', 'Event', 'Advertisement', 'Other'];
const INDUSTRIES = ['Technology', 'Finance', 'Healthcare', 'Retail', 'Manufacturing', 'Education', 'Real Estate', 'Consulting', 'Other'];

export function CustomerFormModal({ open, onClose, onSave, customer }: CustomerFormModalProps) {
  const [form, setForm] = useState<CustomerInput>(emptyForm());
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerInput, string>>>({});
  const [saving, setSaving] = useState(false);

  function emptyForm(): CustomerInput {
    return {
      name: '', email: '', phone: '', company: '', industry: '', address: '', city: '', state: '', country: '', zip: '',
      status: 'lead', lead_source: '', notes: '',
    };
  }

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name, email: customer.email, phone: customer.phone ?? '', company: customer.company ?? '',
        industry: customer.industry ?? '', address: customer.address ?? '', city: customer.city ?? '',
        state: customer.state ?? '', country: customer.country ?? '', zip: customer.zip ?? '',
        status: customer.status, lead_source: customer.lead_source ?? '', notes: customer.notes ?? '',
      });
    } else {
      setForm(emptyForm());
    }
    setErrors({});
  }, [customer, open]);

  const update = (field: keyof CustomerInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof CustomerInput, string>> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email) e.email = 'Email is required';
    else if (!isValidEmail(form.email)) e.email = 'Enter a valid email';
    if (form.phone && !isValidPhone(form.phone)) e.phone = 'Enter a valid phone number';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? 'Edit Customer' : 'Add New Customer'}
      description={customer ? 'Update the customer information below' : 'Fill in the details to create a new customer'}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="customer-form" loading={saving}>{customer ? 'Save Changes' : 'Create Customer'}</Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit} className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary-400 mb-3">Contact Information</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name *" name="name" placeholder="John Doe" icon={Building2} value={form.name} onChange={(e) => update('name', e.target.value)} error={errors.name} />
            <Input label="Email Address *" type="email" name="email" placeholder="john@company.com" icon={Mail} value={form.email} onChange={(e) => update('email', e.target.value)} error={errors.email} />
            <Input label="Phone Number" name="phone" placeholder="+1 (555) 000-0000" icon={Phone} value={form.phone} onChange={(e) => update('phone', e.target.value)} error={errors.phone} />
            <Input label="Company" name="company" placeholder="Acme Inc." icon={Briefcase} value={form.company} onChange={(e) => update('company', e.target.value)} />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary-400 mb-3">Customer Details</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Industry" name="industry" value={form.industry} onChange={(e) => update('industry', e.target.value)}>
              <option value="">Select industry</option>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </Select>
            <Select label="Status" name="status" value={form.status} onChange={(e) => update('status', e.target.value)}>
              {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
            </Select>
            <Select label="Lead Source" name="lead_source" value={form.lead_source} onChange={(e) => update('lead_source', e.target.value)}>
              <option value="">Select source</option>
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary-400 mb-3">Address</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Input label="Street Address" name="address" placeholder="123 Main St" icon={MapPin} value={form.address} onChange={(e) => update('address', e.target.value)} />
            </div>
            <Input label="City" name="city" placeholder="New York" value={form.city} onChange={(e) => update('city', e.target.value)} />
            <Input label="State / Province" name="state" placeholder="NY" value={form.state} onChange={(e) => update('state', e.target.value)} />
            <Input label="Country" name="country" placeholder="United States" value={form.country} onChange={(e) => update('country', e.target.value)} />
            <Input label="ZIP / Postal Code" name="zip" placeholder="10001" value={form.zip} onChange={(e) => update('zip', e.target.value)} />
          </div>
        </div>

        <Textarea label="Notes" name="notes" rows={3} placeholder="Additional notes about this customer..." value={form.notes} onChange={(e) => update('notes', e.target.value)} />
      </form>
    </Modal>
  );
}
