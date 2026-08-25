# Plantrinity 2026–27

A full-year, iPad-first digital planner covering **August 1, 2026 through July 31, 2027**.

## Included

- Today dashboard with daily progress
- Top 3 priorities
- Tasks and completion tracking
- Time blocking
- Week and month calendar views
- Full 12-month year overview
- Goals with adjustable progress
- Habit tracking with 14-day board
- Mood tracking
- Daily journal + gratitude
- Five themes
- Local auto-save
- JSON backup export/restore
- Responsive iPad, desktop and mobile layout

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm start
```

## Production note

This build intentionally uses browser storage so the full planner is usable immediately without credentials. The next production layer should replace persistence with Supabase Auth + Postgres while retaining optimistic local state.
