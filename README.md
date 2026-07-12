# TransitOps

TransitOps is a responsive transport operations platform built for the "Smart Transport Operations Platform" hackathon brief. It covers authentication, role-based access, fleet and driver management, trip dispatch rules, maintenance workflow, fuel and expense tracking, KPI dashboards, analytics, and CSV export.

## Features

- Email/password login with role-based access control
- Dashboard KPIs with filters for vehicle type, status, and region
- Vehicle registry with unique registration number validation
- Driver management with license-expiry and suspension checks
- Trip workflow with Draft, Dispatched, Completed, and Cancelled states
- Automatic vehicle and driver status transitions
- Maintenance workflow that blocks dispatch while active
- Fuel logs, expense tracking, and operational cost reporting
- ROI and fuel efficiency analytics with CSV export
- Seeded demo data for immediate evaluation

## Demo Accounts

- Fleet Manager: `fleet@transitops.com` / `demo123`
- Driver: `driver@transitops.com` / `demo123`
- Safety Officer: `safety@transitops.com` / `demo123`
- Financial Analyst: `finance@transitops.com` / `demo123`

## Run Locally

Because this is a static project, you can open `index.html` directly in a browser or serve it with a tiny local server:

```bash
cd transitops-smart-platform
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Notes

- Data is stored in `localStorage`, so the app works as a self-contained demo.
- Use the "Reset Demo Data" button to restore the seeded dataset before recording or presenting.
