import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Building2, Mail, Lock, Eye, EyeOff, LogIn } from 'lucide-react';
import { signIn } from '@/services/authService';
import { logActivity } from '@/services/activityService';
import { createNotification } from '@/services/notificationService';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isValidEmail } from '@/utils/validation';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const e: { email?: string; password?: string } = {};
    if (!email) e.email = 'Email is required';
    else if (!isValidEmail(email)) e.email = 'Enter a valid email address';
    if (!password) e.password = 'Password is required';
    else if (password.length < 6) e.password = 'Password must be at least 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { user } = await signIn(email, password);
      await refreshProfile();
      await logActivity({ action: 'login', module: 'auth', description: 'User signed in', metadata: { email } });
      await createNotification({ title: 'New login detected', message: 'You have signed in to Nexus CRM successfully.', type: 'info' });
      toast('Welcome back! You have signed in successfully.', 'success');

      let dest = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard';
      if (email.toLowerCase() === 'admin@gmail.com' || dest === '/admin') {
        dest = '/admin/dashboard';
      }
      navigate(dest, { replace: true });
      void user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-secondary-900 via-secondary-800 to-primary-900 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 30% 20%, white 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-600 shadow-lg">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-bold">Nexus CRM</p>
              <p className="text-sm text-secondary-300">Enterprise Customer Management</p>
            </div>
          </div>
          <div>
            <h1 className="text-4xl font-bold leading-tight">Manage your customers with clarity and control.</h1>
            <p className="mt-4 text-lg text-secondary-300 max-w-md">
              A complete platform for tracking leads, managing relationships, and growing revenue — all in one place.
            </p>
            <div className="mt-8 flex gap-6">
              <div>
                <p className="text-3xl font-bold">10k+</p>
                <p className="text-sm text-secondary-400">Customers managed</p>
              </div>
              <div>
                <p className="text-3xl font-bold">99.9%</p>
                <p className="text-sm text-secondary-400">Uptime</p>
              </div>
              <div>
                <p className="text-3xl font-bold">24/7</p>
                <p className="text-sm text-secondary-400">Monitoring</p>
              </div>
            </div>
          </div>
          <p className="text-sm text-secondary-400">© {new Date().getFullYear()} Nexus CRM. All rights reserved.</p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-secondary-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 justify-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-600">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <p className="text-xl font-bold text-secondary-800">Nexus CRM</p>
          </div>

          <div className="bg-white rounded-2xl shadow-soft border border-secondary-200/60 p-8 animate-slide-up">
            <h2 className="text-2xl font-bold text-secondary-800">Sign in to your account</h2>
            <p className="mt-1 text-sm text-secondary-500">Enter your credentials to access the dashboard</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Email Address"
                type="email"
                name="email"
                placeholder="you@company.com"
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
                autoComplete="email"
              />
              <div>
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="••••••••"
                  icon={Lock}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={errors.password}
                  autoComplete="current-password"
                />
                <div className="mt-2 flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-secondary-600">Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-sm text-secondary-500 hover:text-secondary-700 flex items-center gap-1"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <Button type="submit" loading={loading} icon={LogIn} className="w-full" size="lg">
                Sign In
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-secondary-500">
              Don't have an account?{' '}
              <Link to="/register" className="font-medium text-primary-600 hover:text-primary-700">
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
