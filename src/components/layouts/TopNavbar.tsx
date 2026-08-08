import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Sun, Moon, Menu, Search, Bell, ChevronRight, LogOut, User as UserIcon, Settings as SettingsIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/notificationService';
import { logActivity } from '@/services/activityService';
import { signOut } from '@/services/authService';
import { Avatar } from '@/components/ui/Avatar';
import { timeAgo } from '@/utils/format';
import { classNames } from '@/utils/validation';
import type { Notification } from '@/types';

import { supabase } from '@/lib/supabase';

interface TopNavbarProps {
  onMenuClick: () => void;
}

const routeNames: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/customers': 'Customers',
  '/reports': 'Reports',
  '/contact-admin': 'Contact Admin',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/admin': 'Admin Panel',
  '/admin/dashboard': 'Admin Dashboard',
};

export function TopNavbar({ onMenuClick }: TopNavbarProps) {
  const { profile } = useAuth();
  const { effectiveTheme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchNotifications().then(setNotifications).catch(() => { });

    const channel = supabase
      .channel('realtime_notifications')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          fetchNotifications().then(setNotifications).catch(() => { });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentRoute = routeNames[location.pathname] ?? 'Dashboard';

  const toggleTheme = () => {
    setTheme(effectiveTheme === 'dark' ? 'light' : 'dark');
  };

  const handleSignOut = async () => {
    await logActivity({ action: 'logout', description: 'User signed out' });
    await signOut();
    navigate('/login');
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleNotifClick = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-secondary-900/80 backdrop-blur-md border-b border-secondary-200/60 dark:border-secondary-800 flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="lg:hidden text-secondary-600 dark:text-secondary-300 hover:text-secondary-900">
          <Menu className="h-5 w-5" />
        </button>
        <nav className="flex items-center gap-1.5 text-sm">
          <span className="text-secondary-400">Home</span>
          <ChevronRight className="h-3.5 w-3.5 text-secondary-300" />
          <span className="font-medium text-secondary-800 dark:text-white">{currentRoute}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2 lg:gap-3">
        <div className="hidden md:flex items-center relative">
          <Search className="absolute left-3 h-4 w-4 text-secondary-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search..."
            className="w-48 lg:w-64 rounded-lg border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-800 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white dark:focus:bg-secondary-800 text-secondary-800 dark:text-white"
          />
        </div>

        <button
          onClick={toggleTheme}
          title={`Switch to ${effectiveTheme === 'dark' ? 'light' : 'dark'} mode`}
          className="p-2 rounded-lg text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
        >
          {effectiveTheme === 'dark' ? <Sun className="h-5 w-5 text-warning-400" /> : <Moon className="h-5 w-5" />}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative p-2 rounded-lg text-secondary-600 hover:bg-secondary-100 transition-colors"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-danger-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-elevated border border-secondary-200 animate-scale-in overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-secondary-100">
                <p className="text-sm font-semibold text-secondary-800">Notifications</p>
                {unreadCount > 0 && (
                  <button onClick={handleMarkAllRead} className="text-xs text-primary-600 hover:text-primary-700 font-medium">
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-secondary-400">No notifications</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => handleNotifClick(n.id)}
                      className={classNames(
                        'w-full text-left px-4 py-3 border-b border-secondary-50 hover:bg-secondary-50 transition-colors flex gap-3',
                        !n.read && 'bg-primary-50/50'
                      )}
                    >
                      <span className={classNames('mt-1.5 h-2 w-2 rounded-full shrink-0', n.read ? 'bg-secondary-300' : 'bg-primary-500')} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-secondary-800">{n.title}</p>
                        {n.message && <p className="text-xs text-secondary-500 mt-0.5 line-clamp-2">{n.message}</p>}
                        <p className="text-xs text-secondary-400 mt-1">{timeAgo(n.created_at)}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="p-2 border-t border-secondary-100 bg-secondary-50/50 text-center">
                <button
                  onClick={() => { setNotifOpen(false); navigate('/notifications'); }}
                  className="text-xs font-semibold text-primary-600 hover:text-primary-700 block w-full py-1"
                >
                  View all notifications →
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={userRef}>
          <button onClick={() => setUserOpen(!userOpen)} className="flex items-center gap-2 p-1 rounded-lg hover:bg-secondary-100 transition-colors">
            <Avatar name={profile?.full_name ?? 'User'} src={profile?.avatar_url} size="sm" />
            <span className="hidden lg:block text-sm font-medium text-secondary-700">{profile?.full_name?.split(' ')[0] ?? 'User'}</span>
          </button>
          {userOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-elevated border border-secondary-200 animate-scale-in overflow-hidden py-1">
              <div className="px-4 py-3 border-b border-secondary-100">
                <p className="text-sm font-medium text-secondary-800 truncate">{profile?.full_name}</p>
                <p className="text-xs text-secondary-500 truncate">{profile?.email}</p>
              </div>
              <button
                onClick={() => { setUserOpen(false); navigate('/profile'); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-secondary-700 hover:bg-secondary-50"
              >
                <UserIcon className="h-4 w-4" /> My Profile
              </button>
              <button
                onClick={() => { setUserOpen(false); navigate('/settings'); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-secondary-700 hover:bg-secondary-50"
              >
                <SettingsIcon className="h-4 w-4" /> Settings
              </button>
              <div className="border-t border-secondary-100 mt-1 pt-1">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
