# 🏢 CUBIQ Attendance Management System
### *Enterprise Geofenced Workforce & Attendance Management Platform*

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2%20App%20Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%20%7C%20Neon%20%7C%20Sheets-0052CC?style=for-the-badge&logo=postgresql)](https://neon.tech)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=for-the-badge&logo=pwa)](https://web.dev/progressive-web-apps/)
[![Security](https://img.shields.io/badge/Security-A%2B%20Headers%20%2B%20JWT-success?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers)

---

## 🌟 Executive Summary

**CUBIQ Attendance Management System** is a production-grade, multi-tenant workforce intelligence platform engineered for **CUBIQ Interior & Modular**. Designed specifically to bridge executive project governance with real-world field operations, CUBIQ eliminates time theft and buddy punching through **strict GPS geofencing**, automated **payroll computation**, **real-time field clock synchronization**, and resilient **dual-database architecture**.

Whether managing high-rise commercial renovations or distributed modular assembly sites, CUBIQ delivers 1-tap mobile attendance, supervisor audit logs, and automated salary calculation with zero operational friction.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph ClientLayer["Client & Field Layer (PWA)"]
        A1["Desktop Executive Portal\n(Admin Dashboard)"]
        A2["Mobile Field Supervisor Portal\n(Offline-Resilient PWA)"]
        A3["GPS Geolocation Engine\n(Hardware Sensor API)"]
    end

    subgraph SecurityLayer["Security & Gateway Layer"]
        B1["Next.js 14 Reverse Proxy & Middleware"]
        B2["HTTP Security Headers\n(HSTS, CSP, X-Frame, Referrer)"]
        B3["JWT Session Token (HttpOnly Cookie)"]
        B4["Bcrypt Password Hashing"]
    end

    subgraph CoreEngine["Business Logic Engine"]
        C1["Haversine GPS Geofence Validator\n(Radius <= Assigned Range)"]
        C2["Automated Payroll & Salary Engine\n(Hours, Leaves, Half-days, Net Pay)"]
        C3["Health & Diagnostic API\n(/api/health)"]
        C4["CSV Data Exporter & Report Streamer"]
    end

    subgraph DataLayer["Storage Abstraction Layer"]
        D1[("Neon / Vercel PostgreSQL\n(Production Relational)")]
        D2[("Local Atomic JSON Store\n(Zero-Config Dev)")]
        D3[("Google Sheets API v4\n(Enterprise Backup)")]
    end

    ClientLayer --> SecurityLayer
    SecurityLayer --> CoreEngine
    CoreEngine --> DataLayer
```

---

## 🔄 Geofence Verification Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Sup as Field Supervisor
    participant App as CUBIQ PWA Client
    participant GPS as Device Geolocation API
    participant Server as Next.js Server Action
    participant DB as Database Engine

    Sup->>App: Tap "Check-In Worker"
    App->>GPS: Request High-Accuracy Coordinates
    GPS-->>App: Return (Latitude, Longitude)
    App->>Server: Submit { workerId, siteId, lat, lng }
    Server->>Server: Calculate Haversine Distance (d)
    alt d <= Site Geofence Radius (e.g. 100m)
        Server->>DB: Record Check-In with Timestamp & Location
        DB-->>Server: OK
        Server-->>App: 200 Success: Verified Inside Perimeter
        App-->>Sup: Green Checkmark & Shift Timer Active
    else d > Site Geofence Radius
        Server-->>App: 403 Forbidden: Distance Xm Exceeds Ym Allowed
        App-->>Sup: Red Warning: Out of Geofence Boundary
    end
```

---

## ✨ Enterprise Feature Matrix

### 1. 🛡️ Multi-Role Security & Governance
- **Owner / Admin**: Company-wide view of sites, attendance, supervisor activity, daily field reports, employee management, and payroll configuration.
- **Field Supervisor**: Access limited to assigned sites; can manage site operations and submit daily completed-work and pending-work updates.
- **Employee**: Read-only access to their own employee profile and attendance history through an admin-provisioned account.
- **Session Protection**: HttpOnly signed JWT cookies, active-account verification, role-checked routes and actions, and site-level authorization.

### 2. 📍 Precision GPS Geofencing (Leaflet & OpenStreetMap)
- Set a site radius between 10 and 100 metres. The server caps older, wider settings at 100 metres. It uses the unrounded Haversine distance and includes the boundary.
- Every live check-in and checkout requests the submitting device's current location. This verifies the supervisor's device when they mark a worker. Browser location can be inaccurate or spoofed.
- Readings must be within 60 seconds of server time and report positive accuracy no worse than the site's radius. Accuracy never extends the permitted distance.
- Admins can correct completed shifts on previous dates remotely. Creating or changing open shifts or today's attendance requires location verification.
- `POST /api/v1/attendance` requires numeric `latitude`, `longitude`, `accuracy` (metres) and `timestamp` (Unix milliseconds). When submitting a check-out too, include a separate `checkout_position` object with the same four fields.

### 3. 💰 Automated Payroll & Salary Calculation Engine
- Integrated in the Admin Dashboard with customized parameters:
  - **Base Monthly Pay** & automatic pro-rated daily/hourly conversion.
  - **Hours Worked** automatically calculated from verified check-in and check-out timestamps.
  - **Automatic Leave Detection**: Detects missing check-in dates within working month.
  - **Automatic Half-Day Detection**: Auto-flags shifts below required threshold (e.g., < 4 hours).
  - **Net Salary Calculation**: Comprehensive breakdown of deductions, overtime allowances, and payable amounts.

### 4. 📴 PWA & Offline Resilience
- Native Web App Manifest (`manifest.ts`) supporting desktop and mobile installation as a standalone app.
- Real-time network detection (`navigator.onLine`) warns supervisors if cellular connectivity drops before submitting attendance.
- Live synchronous digital clock (`HH:MM:SS AM/PM`) for precise shift auditing.

### 5. 🔍 Instant Search & Multi-format CSV Reporting
- Instant search filters across:
  - **Sites Directory**: Filter by site name, address, or assigned supervisor.
  - **Supervisors**: Filter by name, username, or active status.
  - **Employees Checklist**: Filter by worker name, designation, phone, or badge ID.
- **1-Click CSV Exports**:
  - Full Attendance Logs (with timestamped hours worked, coordinates, and status).
  - Site Directory CSV (coordinates, geofence radius, supervisor).
  - Supervisor Directory CSV (status, user ID, assigned site).
  - Employee Master CSV.

### 6. 🎨 High-Contrast Light & Dark Mode
- WCAG AA compliant theme switching with persistent localStorage memory.
- Fine-tuned text contrast: slate-700/800 against slate-100/white, slate-200/300 against slate-900.
- Clean high-contrast card borders (`border-slate-300 dark:border-slate-800`).

### 7. 🩺 Diagnostic Healthcheck & Observability API
- Endpoint: `GET /api/health`
- Provides real-time metrics including database driver, connection latency, total active sites, supervisor count, worker count, geofencing status, and system uptime.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | [Next.js 14](https://nextjs.org) (App Router, Server Components & Server Actions) |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) (Strict Mode) |
| **Styling & Design** | [Tailwind CSS 3.4](https://tailwindcss.com), [Lucide React](https://lucide.dev) Icons |
| **Maps & Geolocation** | [Leaflet](https://leafletjs.com/), [React Leaflet](https://react-leaflet.js.org/), OpenStreetMap |
| **Database Storage** | Multi-driver: PostgreSQL ([Neon](https://neon.tech)), Google Sheets API v4, Local JSON |
| **Authentication** | [Jose](https://github.com/panva/jose) (JWT), [Bcryptjs](https://github.com/dcodeIO/bcrypt.js) |
| **Deployment** | [Vercel](https://vercel.com) / Docker Container Ready |

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v22 or higher
- **npm** or **yarn** / **pnpm**

### 1. Clone the Repository
```bash
git clone https://github.com/ajazjamadar/cubiq-attendance-management-system.git
cd "cubiq-attendance-management-system"
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure the application

Copy `.env.example` to `.env.local`. Set `JWT_SECRET` and the initial credentials for both privileged roles.

| Account | Credentials | Default workspace |
| --- | --- | --- |
| Admin | `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD` | `/admin` |
| Master Administrator | `MASTER_ADMIN_USERNAME`, `MASTER_ADMIN_PASSWORD` | `/administrator` |
| Supervisor | Issued by an Admin or Master Administrator | `/supervisor` |
| Employee | Issued by an Admin or Master Administrator | `/employee` |

Keep credentials in the hosting platform's environment settings or a git-ignored local environment file. Optional administrator email addresses are used for notifications.

Set `STORAGE_DRIVER=local` for a single-instance development server. The default file is `data/cubic_database.json`. Point `CUBIQ_DATA_DIR` at an empty writable directory to start fresh. For optional sample data in a fresh local or PostgreSQL database, set `SEED_DEMO_DATA=true` and an initial supervisor password.

### 4. Start the application

Run `npm run dev` and open [localhost:3000](http://localhost:3000). For a production build, run `npm run build` followed by `npm start`.

After `npm run build`, run `npm run test:login` to check sign-in, role permissions and sign-out with a temporary local database.

## Workspace access

Select **Sign in** or open `/workspace` for any account. After sign-in, the server opens the default workspace for the account’s role. Links to protected pages return users to the requested page when their role allows it. Existing links to `/login`, `/admin-login` and `/administrator-login` redirect to the shared form.

Employees and supervisors sign in with the login ID and password issued by an Admin or Master Administrator. Admins can issue employee credentials from the employee directory and create supervisor accounts from the supervisors page. Users contact their administrator for assistance with lost credentials.

Select your name at the bottom of the sidebar to open **Account settings**. Under **Account credentials**, admins can manage employee and supervisor credentials. Master Administrators can manage credentials for all roles. A reset ends existing sessions and leaves the underlying employee ID, attendance records, and payroll history tied to the same account.

Admins and Master Administrators can select **Attendance → Attendance export** for reports and CSV downloads. In **Work sites**, select **Mark completed** after closing all open employee and supervisor shifts. Completed sites stay in attendance history, exports and payroll. Select **Reopen** to allow new assignments and check-ins again.

Admins can open **Platform analytics** for daily views, popular pages and device totals over the last 7 or 30 days. The dashboard counts repeat visits and uses Indian Standard Time. PostgreSQL reports cover the full period. Local file storage retains only the latest 1,000 events.

The Master Administrator workspace is at `/administrator`. Existing links to `/adminstrator` redirect to the new address. Only Master Administrators can open **System & security**, manage API keys, read raw analytics and error logs, clear errors or manage database backups in the app. They can open the page-view dashboard from that console.

---

## 📊 Diagnostic API Specification

### `GET /api/health`
Returns system status, active database driver, latency, and resource metrics.

**Sample Response (`200 OK`)**:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2026-10-06T12:00:00.000Z",
  "database": {
    "driver": "POSTGRESQL",
    "status": "connected",
    "latency_ms": 14
  },
  "geofencing": {
    "engine": "Haversine Spherical",
    "status": "active"
  },
  "metrics": {
    "locations_count": 2,
    "supervisors_count": 2,
    "employees_count": 6
  },
  "uptime_seconds": 1284.52
}
```

---

## Production deployment

1. Connect the [Neon Marketplace integration](https://vercel.com/marketplace/neon/neon) to the Vercel project. Select the existing database if you want to retain its data. Vercel supplies the PostgreSQL connection string, and the app selects PostgreSQL automatically on Vercel.
2. Set `JWT_SECRET` and the privileged credentials from the table above in the Vercel environment. An explicit `NEXT_PUBLIC_APP_URL` is useful if you share links through a custom domain.
   To use a different PostgreSQL database while keeping the integration attached, set `CUBIQ_DATABASE_URL` as a server-side secret in the target environment. It takes priority over `DATABASE_URL`. Removing the override and redeploying restores the integration connection. Switching databases does not copy or synchronize records.
3. Deploy and sign in at `/workspace` with each privileged account in turn. The first database request runs migrations and provisions the initial accounts. Existing accounts are matched by the reserved initial ID or, when that ID is absent, by an unambiguous role match.
4. Remove the initial passwords from the deployment environment after verifying both accounts. The database keeps the password hashes. To rotate credentials through the environment later, supply the new values and set a new `BOOTSTRAP_CREDENTIALS_REVISION`.

The app uses the standard `DATABASE_URL` from the Neon integration and supports Vercel-issued connection tokens. Email configuration is optional for notifications and sending credentials from the Master Administrator console. Google Sheets remains available outside Vercel with a persistent `CUBIQ_DATA_DIR` for local state. Backups containing account data require a Master Administrator session or an API key issued by an active Master Administrator.

---

## 👨‍💻 Engineering & Development

**Build and Developed by MD Ejazuddin Jamadar | Software & Platform Engineer**

For enterprise support, feature additions, or custom architecture integrations, contact the development team.

---
*Copyright © 2026 CUBIQ Interior & Modular. All rights reserved.*
