import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  User,
  Settings,
  FileBarChart,
  ShieldCheck,
  X,
  Building2,
  MessageSquare,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSidebarCounts } from '@/hooks/useSidebarCounts';
import { classNames } from '@/utils/validation';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const counts = useSidebarCounts();

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 0 },
    { to: '/customers', label: 'Customers', icon: Users, badge: counts.customers },
    { to: '/reports', label: 'Reports', icon: FileBarChart, badge: 0 },
    { to: '/contact-admin', label: 'Contact Admin', icon: MessageSquare, badge: counts.tickets },
    { to: '/profile', label: 'Profile', icon: User, badge: 0 },
    { to: '/settings', label: 'Settings', icon: Settings, badge: 0 },
  ];

  const adminItems = [{ to: '/admin/dashboard', label: 'Admin Panel', icon: ShieldCheck, badge: 0 }];

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-secondary-900/40 lg:hidden" onClick={onClose} />}
      <aside
        className={classNames(
          'fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-secondary-900 text-white flex flex-col transition-transform duration-300',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-base font-bold leading-tight">Nexus CRM</p>
              <p className="text-xs text-secondary-400">Customer Management</p>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden text-secondary-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          <p className="px-3 pt-3 pb-1 text-xs font-semibold uppercase tracking-wider text-secondary-500">Menu</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  classNames(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-secondary-300 hover:bg-secondary-800 hover:text-white'
                  )
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badge > 0 && (
                  <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary-500/80 px-1.5 text-[10px] font-bold text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}

          {/* Notifications link */}
          <NavLink
            to="/notifications"
            onClick={onClose}
            className={({ isActive }) =>
              classNames(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary-600 text-white'
                  : 'text-secondary-300 hover:bg-secondary-800 hover:text-white'
              )
            }
          >
            <Bell className="h-4.5 w-4.5 shrink-0" />
            <span className="flex-1">Notifications</span>
            {counts.notifications > 0 && (
              <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-danger-500 px-1.5 text-[10px] font-bold text-white animate-pulse">
                {counts.notifications > 99 ? '99+' : counts.notifications}
              </span>
            )}
          </NavLink>

          {isAdmin && (
            <>
              <p className="px-3 pt-5 pb-1 text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Administration
              </p>
              {adminItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      classNames(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary-600 text-white'
                          : 'text-secondary-300 hover:bg-secondary-800 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {item.badge > 0 && (
                      <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary-500/80 px-1.5 text-[10px] font-bold text-white">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </>
          )}
        </nav>

        <div className="px-4 py-4 border-t border-secondary-800">
          <div className="flex items-center gap-3 rounded-lg bg-secondary-800/50 px-3 py-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-accent-600 text-xs font-semibold">
              {profile?.full_name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{profile?.full_name ?? 'User'}</p>
              <p className="truncate text-xs text-secondary-400 capitalize">{profile?.role ?? 'user'}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
