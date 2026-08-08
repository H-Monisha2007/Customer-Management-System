export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'inactive';
export type CustomerStatus = 'lead' | 'active' | 'inactive' | 'churned';
export type FollowUpStatus = 'pending' | 'completed' | 'cancelled';
export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketCategory = 'general' | 'technical' | 'billing' | 'feature_request' | 'bug_report';

export interface CustomerAttachment {
  id: string;
  name: string;
  url: string;
  size?: number;
  type?: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  username: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  industry: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zip: string | null;
  status: CustomerStatus;
  lead_source: string | null;
  notes: string | null;
  user_id: string;
  archived?: boolean;
  tags?: string[];
  attachments?: CustomerAttachment[];
  created_at: string;
  updated_at: string;
}

export interface CustomerInput {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  industry?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  zip?: string;
  status?: CustomerStatus;
  lead_source?: string;
  notes?: string;
  archived?: boolean;
  tags?: string[];
  attachments?: CustomerAttachment[];
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string | null;
  type: NotificationType;
  read: boolean;
  created_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme: 'light' | 'dark' | 'system';
  email_notifications: boolean;
  push_notifications: boolean;
  two_factor: boolean;
  language: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface FollowUp {
  id: string;
  customer_id: string;
  user_id: string;
  title: string;
  description: string | null;
  due_date: string;
  status: FollowUpStatus;
  created_at: string;
  updated_at: string;
}

export interface CustomerWithAssignee extends Customer {
  assignee?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null;
}

export interface ActivityLogWithUser extends ActivityLog {
  module?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  previous_value?: string | null;
  new_value?: string | null;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url' | 'role'> | null;
}

export interface CustomerTimelineEntry {
  id: string;
  customer_id: string;
  user_id: string;
  event_type: string;
  description: string | null;
  previous_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface CustomerTimelineWithUser extends CustomerTimelineEntry {
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null;
}

export interface TicketReply {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  attachments?: CustomerAttachment[];
  created_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url' | 'role'> | null;
}

export interface SupportTicket {
  id: string;
  user_id: string;
  category: TicketCategory;
  priority: TicketPriority;
  subject: string;
  message: string;
  status: TicketStatus;
  assigned_to?: string | null;
  attachments?: CustomerAttachment[];
  replies?: TicketReply[];
  created_at: string;
  updated_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null;
  assignee?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null;
}

