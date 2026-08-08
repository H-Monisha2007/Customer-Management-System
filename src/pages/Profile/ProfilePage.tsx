import { useState, useRef } from 'react';
import { Camera, Mail, Phone, User as UserIcon, Lock, Save, Shield, Calendar } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { updateProfile, uploadAvatar, updatePassword } from '@/services/authService';
import { logActivity } from '@/services/activityService';
import { createNotification } from '@/services/notificationService';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/utils/format';
export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    full_name: profile?.full_name ?? '',
    username: profile?.username ?? '',
    phone: profile?.phone ?? '',
    email: profile?.email ?? '',
  });
  const [errors, setErrors] = useState<{ full_name?: string; username?: string; phone?: string }>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Password change
  const [pwForm, setPwForm] = useState({ newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});
  const [pwSaving, setPwSaving] = useState(false);

  if (!profile) return null;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(profile.id, file);
      await updateProfile(profile.id, { avatar_url: url });
      await refreshProfile();
      await logActivity({ action: 'update', module: 'user', entity_type: 'profile', description: 'Updated profile photo' });
      await createNotification({ title: 'Profile photo updated', message: 'You have updated your profile avatar successfully.', type: 'info' });
      toast('Profile photo updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to upload photo', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!form.full_name.trim()) e.full_name = 'Name is required';
    if (!form.username.trim()) e.username = 'Username is required';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSaving(true);
    try {
      await updateProfile(profile.id, { full_name: form.full_name, username: form.username, phone: form.phone });
      await refreshProfile();
      await logActivity({ action: 'update', module: 'user', entity_type: 'profile', description: 'Updated profile information' });
      await createNotification({ title: 'Profile information updated', message: 'Your personal information settings have been updated.', type: 'success' });
      toast('Profile updated successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: typeof pwErrors = {};
    if (!pwForm.newPassword) e.newPassword = 'New password is required';
    else if (pwForm.newPassword.length < 8) e.newPassword = 'Password must be at least 8 characters';
    if (pwForm.newPassword !== pwForm.confirmPassword) e.confirmPassword = 'Passwords do not match';
    setPwErrors(e);
    if (Object.keys(e).length > 0) return;
    setPwSaving(true);
    try {
      await updatePassword(pwForm.newPassword);
      await logActivity({ action: 'update', module: 'user', entity_type: 'profile', description: 'Changed account password' });
      await createNotification({ title: 'Password updated', message: 'Your account password was updated successfully.', type: 'warning' });
      setPwForm({ newPassword: '', confirmPassword: '' });
      toast('Password changed successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to change password', 'error');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-secondary-800">My Profile</h1>
        <p className="text-sm text-secondary-500">Manage your personal information and account security</p>
      </div>

      {/* Profile header card */}
      <Card>
        <CardBody className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="relative">
            <Avatar name={profile.full_name} src={profile.avatar_url} size="xl" />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-xl font-bold text-secondary-800">{profile.full_name}</h2>
            <p className="text-sm text-secondary-500">{profile.email}</p>
            <div className="mt-2 flex flex-wrap gap-2 justify-center sm:justify-start">
              <Badge color={profile.role === 'admin' ? 'primary' : 'secondary'} className="capitalize">{profile.role}</Badge>
              <Badge color={profile.status === 'active' ? 'success' : 'warning'} dot className="capitalize">{profile.status}</Badge>
              <Badge color="info"><Calendar className="h-3 w-3" /> Joined {formatDate(profile.created_at)}</Badge>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Personal info */}
        <Card>
          <CardHeader><CardTitle>Personal Information</CardTitle></CardHeader>
          <CardBody>
            <form onSubmit={handleSave} className="space-y-4">
              <Input label="Full Name" name="full_name" icon={UserIcon} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} error={errors.full_name} />
              <Input label="Username" name="username" icon={UserIcon} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} error={errors.username} />
              <Input label="Phone Number" name="phone" icon={Phone} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} />
              <Input label="Email Address" name="email" icon={Mail} value={form.email} disabled hint="Email cannot be changed" />
              <Button type="submit" loading={saving} icon={Save} className="w-full">Save Changes</Button>
            </form>
          </CardBody>
        </Card>

        {/* Password change */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary-600" />
              <CardTitle>Change Password</CardTitle>
            </div>
          </CardHeader>
          <CardBody>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <Input label="New Password" type="password" name="newPassword" icon={Lock} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} error={pwErrors.newPassword} />
              <Input label="Confirm New Password" type="password" name="confirmPassword" icon={Lock} value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} error={pwErrors.confirmPassword} />
              <Button type="submit" loading={pwSaving} icon={Lock} className="w-full">Update Password</Button>
              <p className="text-xs text-secondary-400">Use at least 8 characters with a mix of letters, numbers, and symbols.</p>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
