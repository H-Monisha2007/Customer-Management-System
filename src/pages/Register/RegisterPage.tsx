import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  Eye,
  EyeOff,
  UserPlus,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { signUp, checkEmailExists, checkUsernameExists } from '@/services/authService';
import { logActivity } from '@/services/activityService';
import { notifyAdmins } from '@/services/notificationService';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { isValidEmail, isValidPhone, passwordStrength, classNames } from '@/utils/validation';

interface FormState {
  full_name: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
  role: 'user' | 'admin';
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [form, setForm] = useState<FormState>({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
    role: 'user',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(form.password);

  const update = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = async (): Promise<boolean> => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    else if (form.full_name.trim().length < 2) e.full_name = 'Name is too short';
    if (!form.username.trim()) e.username = 'Username is required';
    else if (form.username.trim().length < 3) e.username = 'Username must be at least 3 characters';
    if (!form.email) e.email = 'Email is required';
    else if (!isValidEmail(form.email)) e.email = 'Enter a valid email address';
    if (form.phone && !isValidPhone(form.phone)) e.phone = 'Enter a valid phone number';
    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match';

    setErrors(e);
    if (Object.keys(e).length > 0) return false;

    // Async duplicate checks
    try {
      if (await checkEmailExists(form.email)) {
        setErrors((prev) => ({ ...prev, email: 'This email is already registered' }));
        return false;
      }
      if (await checkUsernameExists(form.username)) {
        setErrors((prev) => ({ ...prev, username: 'This username is taken' }));
        return false;
      }
    } catch {
      // proceed — server will reject duplicates anyway
    }
    return true;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setLoading(true);
    try {
      const ok = await validate();
      if (!ok) {
        setLoading(false);
        return;
      }
      await signUp(form.email, form.password, {
        full_name: form.full_name,
        username: form.username,
        phone: form.phone || undefined,
      });
      await logActivity({ action: 'register', module: 'auth', description: `New user registered: ${form.email}` });
      await notifyAdmins({ title: 'New user registered', message: `User ${form.full_name} (${form.email}) registered an account.`, type: 'info' });
      toast('Account created successfully. Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-secondary-50">
      <div className="w-full max-w-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 shadow-lg">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-secondary-800">Create your account</h1>
          <p className="mt-1 text-sm text-secondary-500">Join Nexus CRM and start managing your customers</p>
        </div>

        <div className="bg-white rounded-2xl shadow-soft border border-secondary-200/60 p-8 animate-slide-up">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                name="full_name"
                placeholder="John Doe"
                icon={UserIcon}
                value={form.full_name}
                onChange={(e) => update('full_name', e.target.value)}
                error={errors.full_name}
              />
              <Input
                label="Username"
                name="username"
                placeholder="johndoe"
                icon={UserIcon}
                value={form.username}
                onChange={(e) => update('username', e.target.value)}
                error={errors.username}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                type="email"
                name="email"
                placeholder="you@company.com"
                icon={Mail}
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                error={errors.email}
              />
              <Input
                label="Phone Number"
                name="phone"
                placeholder="+1 (555) 000-0000"
                icon={Phone}
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                error={errors.phone}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="••••••••"
                  icon={Lock}
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  error={errors.password}
                />
                {form.password && (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div
                          key={i}
                          className={classNames(
                            'h-1.5 flex-1 rounded-full transition-colors',
                            i < strength.score ? strength.color : 'bg-secondary-200'
                          )}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-secondary-500">
                      Password strength: <span className="font-medium">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>
              <div>
                <Input
                  label="Confirm Password"
                  type={showPassword ? 'text' : 'password'}
                  name="confirm"
                  placeholder="••••••••"
                  icon={Lock}
                  value={form.confirm}
                  onChange={(e) => update('confirm', e.target.value)}
                  error={errors.confirm}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="mt-2 text-sm text-secondary-500 hover:text-secondary-700 flex items-center gap-1"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showPassword ? 'Hide passwords' : 'Show passwords'}
                </button>
              </div>
            </div>

            <Select
              label="Role"
              name="role"
              value={form.role}
              onChange={(e) => update('role', e.target.value)}
            >
              <option value="user">Customer / User</option>
              <option value="admin" disabled>
                Admin (disabled by default — assigned by system)
              </option>
            </Select>

            <div className="flex items-start gap-2 rounded-lg bg-secondary-50 p-3">
              {form.role === 'admin' ? (
                <XCircle className="h-4 w-4 text-danger-500 mt-0.5 shrink-0" />
              ) : (
                <CheckCircle className="h-4 w-4 text-success-500 mt-0.5 shrink-0" />
              )}
              <p className="text-xs text-secondary-500">
                The first account registered automatically becomes an admin. All subsequent accounts are assigned the
                User role and can only manage customers they create.
              </p>
            </div>

            <Button type="submit" loading={loading} icon={UserPlus} className="w-full" size="lg">
              Create Account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-secondary-500">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary-600 hover:text-primary-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
