# Наше меню

Use Node 24 from the app directory. Run `npm ci`, then `npm run dev`. For an installable build use `npm run build` and `npm exec -- vite preview --host 127.0.0.1 --port 4173`. Run `npm test` for the planner and local PostgreSQL tests. After building, `node smoke.mjs` checks the local PWA using installed Microsoft Edge.

## Two-person setup

1. In a Supabase project, run [the migration](../supabase/migrations/202612220001_menu.sql) once in the SQL editor. It expects Supabase Auth and the supabase_realtime publication.
2. Create two confirmed email/password users under Authentication. Copy their user IDs into the following SQL and run it as the project owner.

```sql
insert into public.menu_members(seat,user_id)
values (1,'FIRST_USER_UUID'),(2,'SECOND_USER_UUID');
```

3. Copy .env.example to .env.local. Fill in the project URL and publishable key. Keep service keys out of the browser. Restart Vite or rebuild with those variables set.
4. Serve app/dist over HTTPS. On iPhone open the site in Safari and use Share → Add to Home Screen. Sign in separately on each device. Check that a purchase marked on one appears on the other.

## Data

With both settings absent, each browser origin keeps its own local copy. Local edits do not automatically migrate. Both modes start from the bundled December menus in app/src. These seed files are visible to anyone who can download the bundle. The shared menu is initialized only on first use.

The shared version uses one versioned JSONB document in PostgreSQL for this household. The client submits the previous revision as a condition on each update. Concurrent edits may require reopening a form. Realtime notifications trigger a fresh read. Shared mode needs connectivity. Only the local version supports offline edits.

Add products and choose units before entering recipe quantities. Each product has one unit. Clear existing quantities before changing it. Batch groceries belong to the week of cooking. Each planned day has at least one numbered dish. Add several at once with shared portions and duration, then edit each separately. Automatic planning tops up to one through four dishes per day through Sunday, including leftovers. Recipe categories are optional search filters.

