# FinTrack

Privacy-first, offline-first personal finance tracking as an installable PWA.

FinTrack is built for people who want fast expense tracking without signup friction, cloud lock-in, or sending sensitive financial data to a remote server by default. The app works locally first, stays usable offline, and only uses cloud backup if the user explicitly enables it.

## Problem

Most personal finance applications rely on cloud-first architecture. Users are often required to create accounts before they can track expenses, and sensitive financial behaviour is stored on external servers.
This creates friction for users who want simple budgeting tools without sacrificing privacy.

## Solution

FinTrack takes a local-first approach.
The application stores financial information directly on the user's device and remains fully functional without an internet connection. Cloud backup is optional and only enabled when the user chooses it.
This gives users ownership of their financial data while maintaining the convenience of modern finance tools.

## Overview

Most finance apps assume constant internet access and force authentication before the first useful action. FinTrack takes the opposite approach:

- local-first data storage
- no mandatory account creation
- usable in seconds
- optional cloud backup instead of cloud dependency

The result is a lightweight finance tracker focused on privacy, speed, and everyday usability.

## Key Features

- Expense and income tracking with amount, category, date, currency, and notes
- Dashboard with balance, monthly spend, budget remaining, and recent activity
- Financial health score with live recalculation and suggestions
- Monthly and category-based budgets with visual progress rings
- Wishlist and savings goals with progress tracking
- Recurring expense tracking with due-state indicators
- Analytics for spending trends, category breakdown, and income vs expense
- Full transaction history with search and filters
- Privacy mode to blur sensitive amounts in public
- JSON and CSV export, plus JSON import
- Optional PIN lock
- Optional Supabase-based cloud backup and sync
- PWA install support with offline caching

## Why FinTrack

| Typical Finance App | FinTrack |
| --- | --- |
| Login required before use | No login required |
| Cloud-first by default | Offline-first by default |
| Sensitive data stored externally | Data stays on device unless backup is enabled |
| Limited personal controls | Privacy mode, PIN, export/import, local ownership |
| Basic tracking only | Tracking, budgets, goals, recurring, analytics, health score |

## Tech Stack

### Frontend

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Framer Motion
- Phosphor Icons
- Chart.js

### Data Layer

- Dexie.js on top of IndexedDB for local persistence
- Zustand for app state

### PWA / Offline

- `vite-plugin-pwa`
- Service worker caching
- Installable app icons and splash experience

### Optional Cloud Sync

- Supabase Auth
- Supabase Postgres

## Architecture

```text
User
  ->
FinTrack PWA
  ->
UI + Business Logic
  ->
IndexedDB via Dexie
  |- Transactions
  |- Budgets
  |- Wishlist
  |- Recurring
  |- Settings
  ->
Optional Export / Import
  ->
Optional Supabase Backup
```

All core flows run client-side. The app remains functional without a backend connection.

## Core User Flow

1. Open the app
2. Set a PIN or skip setup
3. Add income or expense entries
4. Review dashboard, budgets, and recent transactions
5. Track savings goals and recurring expenses
6. Explore analytics and health score insights
7. Export or import data when needed
8. Optionally enable cloud backup for sync

## Local Setup

### Prerequisites

- Node.js 18+
- npm

### Install

```bash
git clone https://github.com/<your-username>/<repo-name>.git
cd <repo-name>
npm install
```

### Run in Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
npm run preview
```

### Lint

```bash
npm run lint
```

## Environment Variables

Cloud sync is optional. The app can run without any environment variables.

Create a `.env` file only if you want to test Supabase backup:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## PWA Install

Open the deployed app in a supported browser such as Chrome or Edge and use the install prompt. On mobile, add it to the home screen.

## Screens to Showcase

If you are submitting or presenting the project, these are the most useful screenshots:

- Dashboard
<img width="892" height="665" alt="image" src="https://github.com/user-attachments/assets/1e159183-8f4f-48f6-a1d8-e419dfb046d7" />

- Analytics
- Budget screen
- Wishlist screen
- Privacy mode on/off
- Health score gauge
- Settings and backup

## Live Demo

Add your deployed link here.

```text
<live-demo-url>
```

## Demo Video

Add your demo video link here.

```text
<demo-video-url>
```

## Future Improvements

- Smarter spending insights
- Better sync conflict handling
- Native biometric unlock
- Faster bundle splitting
- Enhanced reminders and automation
- On-device machine learning for spending predictions

## Team

Add member names here later.

## License

MIT License — see [LICENSE](LICENSE) file for details.
