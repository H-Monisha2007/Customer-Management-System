import { useState, useEffect } from 'react';
import { Bell, Moon, Sun, Globe, Shield, Save, Palette, Laptop } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { fetchSettings, upsertSettings } from '@/services/settingsService';
import { logActivity } from '@/services/activityService';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { classNames } from '@/utils/validation';
import type { UserSettings } from '@/types';

const TIMEZONES = ['UTC', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney'];
const LANGUAGES = [{ code: 'en', label: 'English' }, { code: 'es', label: 'Spanish' }, { code: 'fr', label: 'French' }, { code: 'de', label: 'German' }, { code: 'ja', label: 'Japanese' }];

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-medium text-secondary-800">{label}</p>
        {description && <p className="text-xs text-secondary-500 mt-0.5">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={classNames('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-primary-600' : 'bg-secondary-300')}
      >
        <span className={classNames('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const [settings, setSettings] = useState<Omit<UserSettings, 'id' | 'user_id' | 'created_at' | 'updated_at'>>({
    theme: theme, email_notifications: true, push_notifications: true, two_factor: false, language: 'en', timezone: 'UTC',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings()
      .then((s) => {
        if (s) {
          const rest = Object.fromEntries(
            Object.entries(s).filter(([k]) => !['id', 'user_id', 'created_at', 'updated_at'].includes(k))
          ) as unknown as Omit<UserSettings, 'id' | 'user_id' | 'created_at' | 'updated_at'>;
          setSettings(rest);
        }
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const handleThemeChange = (mode: 'light' | 'dark' | 'system') => {
    setTheme(mode);
    setSettings((prev) => ({ ...prev, theme: mode }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await upsertSettings(settings);
      await logActivity({ action: 'update', module: 'user', entity_type: 'settings', description: 'Updated user settings' });
      toast('Settings saved successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 max-w-4xl">
        <h1 className="text-2xl font-bold text-secondary-800">Settings</h1>
        <Card><CardBody><div className="space-y-4"><div className="skeleton h-8 w-full" /><div className="skeleton h-8 w-full" /><div className="skeleton h-8 w-full" /></div></CardBody></Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-800">Settings</h1>
          <p className="text-sm text-secondary-500">Customize your experience and preferences</p>
        </div>
        <Button icon={Save} loading={saving} onClick={handleSave}>Save Changes</Button>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-primary-600" />
            <CardTitle>Appearance</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-secondary-500 mb-3">Choose how the application looks across all your devices.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleThemeChange('light')}
              className={classNames('flex items-center gap-3 rounded-xl border-2 p-4 transition-colors', theme === 'light' ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300')}
            >
              <Sun className="h-5 w-5 text-warning-500" />
              <div className="text-left">
                <p className="text-sm font-medium text-secondary-800">Light</p>
                <p className="text-xs text-secondary-500">Clean bright theme</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange('dark')}
              className={classNames('flex items-center gap-3 rounded-xl border-2 p-4 transition-colors', theme === 'dark' ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300')}
            >
              <Moon className="h-5 w-5 text-secondary-600" />
              <div className="text-left">
                <p className="text-sm font-medium text-secondary-800">Dark</p>
                <p className="text-xs text-secondary-500">High contrast dark theme</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange('system')}
              className={classNames('flex items-center gap-3 rounded-xl border-2 p-4 transition-colors', theme === 'system' ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300')}
            >
              <Laptop className="h-5 w-5 text-primary-600" />
              <div className="text-left">
                <p className="text-sm font-medium text-secondary-800">System</p>
                <p className="text-xs text-secondary-500">Sync with OS settings</p>
              </div>
            </button>
          </div>
        </CardBody>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary-600" />
            <CardTitle>Notifications</CardTitle>
          </div>
        </CardHeader>
        <CardBody className="divide-y divide-secondary-100">
          <Toggle checked={settings.email_notifications} onChange={(v) => setSettings({ ...settings, email_notifications: v })} label="Email Notifications" description="Receive notifications about your customers and account via email" />
          <Toggle checked={settings.push_notifications} onChange={(v) => setSettings({ ...settings, push_notifications: v })} label="Push Notifications" description="Show in-app notifications for important updates" />
        </CardBody>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary-600" />
            <CardTitle>Security</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <Toggle checked={settings.two_factor} onChange={(v) => setSettings({ ...settings, two_factor: v })} label="Two-Factor Authentication" description="Add an extra layer of security to your account (requires setup)" />
        </CardBody>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary-600" />
            <CardTitle>Preferences</CardTitle>
          </div>
        </CardHeader>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Language" value={settings.language} onChange={(e) => setSettings({ ...settings, language: e.target.value })}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </Select>
          <Select label="Timezone" value={settings.timezone} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}>
            {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
          </Select>
        </CardBody>
      </Card>
    </div>
  );
}
