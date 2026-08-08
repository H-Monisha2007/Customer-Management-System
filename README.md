# Nexus CRM — Enterprise Customer Management System

A complete, production-ready Customer Management System built with React 18, TypeScript, Tailwind CSS, and Supabase (PostgreSQL). Features role-based access control, full customer CRUD, dashboard analytics, reports with export, activity logging, and an admin panel.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS, Inter font |
| Routing | React Router DOM |
| Charts | Recharts |
| Exports | PapaParse (CSV), SheetJS (Excel), jsPDF (PDF) |
| Backend | Supabase (PostgreSQL, Auth, Storage, Row-Level Security) |

## Features

### Authentication & Authorization
- Email/password registration and login with JWT-based sessions
- Role-based access control (Admin and User roles)
- The first registered user automatically becomes an admin
- Protected routes — unauthorized users are redirected to login
- Admin-only routes block non-admins

### Dashboard
- Top stat cards: Total Customers, New Customers, Revenue, Active Users
- Monthly customers & sales area chart
- Customer status breakdown pie chart
- Top industries bar chart
- Recent customers table
- Recent activity feed
- Upcoming follow-ups

### Customer Module
- Full CRUD (create, read, update, delete) with confirmation dialogs
- Fields: name, email, phone, company, industry, address, city, state, country, ZIP, status, lead source, notes, assigned user, created/updated dates
- Search across name, email, phone, company, city
- Filters: status, country, industry, assigned user, date range
- Sortable columns
- Pagination with configurable page size
- Export to CSV, Excel, and PDF
- Print

### Profile
- Photo upload (stored in Supabase Storage, scoped per user)
- Update personal information (name, username, phone)
- Change password

### Settings
- Theme selection (light/dark — dark mode ready)
- Email and push notification toggles
- Two-factor authentication toggle
- Language and timezone preferences

### Admin Panel
- Overview tab with growth charts and recent registrations
- User management: activate/deactivate, change role, reset password, delete
- Activity logs with full audit trail
- System health dashboard

### Reports
- Five report types: Customer, Monthly, Sales, Lead, Growth
- Summary cards with key metrics
- Visual charts per report type
- Data preview table
- Export to CSV, Excel, PDF
- Print

### Activity Logging
Every significant action is logged: login, logout, register, create, update, delete, export.

### Security
- Row-Level Security (RLS) on every table
- Users can only access their own customers; admins can access all
- A SECURITY DEFINER helper function (`is_admin()`) for role checks
- Input validation on both frontend and backend
- Password hashing via Supabase Auth (bcrypt)
- Avatar storage scoped per user

## Project Structure

```
src/
  components/
    layouts/        # AppLayout, Sidebar, TopNavbar
    ui/             # Button, Input, Select, Card, Modal, Badge, etc.
    ProtectedRoute.tsx
  context/          # AuthContext, ToastContext
  hooks/            # useDashboardData
  lib/              # Supabase client
  pages/
    Login/
    Register/
    Dashboard/
    Customers/
    Profile/
    Settings/
    Reports/
    Admin/
  services/         # auth, customer, activity, notification, settings, followUp
  types/            # TypeScript interfaces
  utils/            # validation, export, format helpers
```

## Getting Started

The project runs automatically in Bolt — the dev server starts on its own and the Supabase database is pre-provisioned.

1. Register your first account — it will automatically receive the admin role
2. Start adding customers from the Customers page
3. View analytics on the Dashboard
4. Manage users from the Admin Panel
5. Generate and export reports from the Reports page

## Database Schema

Six tables power the system:

- **profiles** — extends `auth.users` with role, full_name, username, phone, avatar, status
- **customers** — customer records with full contact/company details, owner-scoped
- **activity_logs** — audit trail of all user actions
- **notifications** — in-app notifications per user
- **user_settings** — per-user preferences (theme, notifications, language, timezone)
- **follow_ups** — follow-up reminders tied to customers

All tables have RLS enabled with owner-scoped policies. Admins bypass ownership checks via the `is_admin()` SECURITY DEFINER function.

## Docker Containerization

Nexus CRM is fully containerized using a production multi-stage Docker build with Nginx and SPA routing support.

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- Existing Supabase project credentials (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`)

### Quick Start with Docker

1. Create a `.env` file in the root directory (copied from `.env.example`):

```bash
cp .env.example .env
```

2. Fill in your actual Supabase credentials in `.env`:

```env
VITE_SUPABASE_URL=https://your-supabase-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_actual_anon_key
```

3. Build and start the container:

```bash
docker compose up --build -d
```

4. Access the application in your browser at [http://localhost:8080](http://localhost:8080).

### Common Docker Commands

- **Start application**: `docker compose up`
- **Rebuild & start**: `docker compose up --build`
- **Stop containers**: `docker compose down`
- **View logs**: `docker compose logs -f nexus-crm`
- **Check container health**: `docker ps`

### SPA Routing & Nginx Configuration

The container uses Nginx 1.25 Alpine with a custom `nginx.conf` that redirects all client-side routes (e.g. `/admin/dashboard`, `/customers`, `/notifications`) to `index.html`, eliminating 404 errors on browser refreshes.

