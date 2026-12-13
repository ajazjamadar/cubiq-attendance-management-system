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
- Interactive map picker allows dragging pins or entering coordinates with customizable per-site radius (50m – 500m+).
- Real-time client distance telemetry calculates proximity to work sites in meters before allowing check-in actions.
- Built-in GPS simulator for developer testing and demonstration environments.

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
- **Node.js**: v18.18.0 or higher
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

### 3. Configure Environment Variables
Create a `.env.local` file in the project root:
```env
# Application Secrets
JWT_SECRET="replace-with-a-unique-random-secret-at-least-32-characters"

# Initial accounts (required only when seeding a new database)
INITIAL_ADMIN_USERNAME="admin@cubiq.com"
INITIAL_ADMIN_PASSWORD="replace-with-a-unique-password-at-least-12-characters"
INITIAL_SUPERVISOR_USERNAME="supervisor"
INITIAL_SUPERVISOR_PASSWORD="replace-with-a-unique-password-at-least-12-characters"

# Database (Optional - defaults to local atomic JSON if omitted)
# POSTGRES_URL="postgres://user:password@ep-xyz.neon.tech/cubiq_db?sslmode=require"

# Google Sheets Driver (Optional)
# GOOGLE_SHEETS_SPREADSHEET_ID="your_spreadsheet_id"
# GOOGLE_SERVICE_ACCOUNT_EMAIL="your-service-account@iam.gserviceaccount.com"
# GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
```

### 4. Launch the Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. Production Build
```bash
npm run build
npm start
```

---

## Portal Access

Employee accounts are provisioned by an administrator from the employee directory. Share the generated temporary password securely; it is displayed only once. There are no shared default login credentials.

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

## 🚢 1-Click Deployment to Vercel

1. Push your repository to GitHub.
2. In [Vercel Dashboard](https://vercel.com), click **Add New > Project** and import the repository.
3. In the project dashboard under **Storage**, attach a **Postgres** (or Neon) database.
4. Add a unique `JWT_SECRET` (at least 32 characters), `INITIAL_ADMIN_USERNAME`, and `INITIAL_ADMIN_PASSWORD` under **Settings > Environment Variables**. For an empty database, also set `INITIAL_SUPERVISOR_PASSWORD` before the first database initialization.
5. Click **Deploy**. Tables are auto-migrated and seeded on first run.

For an existing SQL database, setting `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` applies those credentials once to its single admin account on the first application request after deployment. The password is stored as a bcrypt hash, and a database migration marker prevents later deploys from resetting changed credentials. After verifying the admin login, remove `INITIAL_ADMIN_PASSWORD` from Vercel's environment variables.

---

## 👨‍💻 Engineering & Development

**Build and Developed by MD Ejazuddin Jamadar | Software & Platform Engineer**

For enterprise support, feature additions, or custom architecture integrations, contact the development team.

---
*Copyright © 2026 CUBIQ Interior & Modular. All rights reserved.*
