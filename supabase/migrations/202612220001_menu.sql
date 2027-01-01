create table public.menu_members (
  seat smallint primary key check (seat in (1,2)),
  user_id uuid unique not null references auth.users(id) on delete cascade
);
create table public.household_menu (
  id integer primary key check(id=1),
  revision integer not null default 0,
  body jsonb check (body is null or (
    jsonb_typeof(body)='object' and body ?& array['products','dishes','batches','extras','checked']
    and jsonb_typeof(body->'products')='array'
    and jsonb_typeof(body->'dishes')='array'
    and jsonb_typeof(body->'batches')='array'
    and jsonb_typeof(body->'extras')='array'
    and jsonb_typeof(body->'checked')='array'))
);
insert into public.household_menu(id) values(1);
alter table public.menu_members enable row level security;
alter table public.household_menu enable row level security;
revoke all on public.menu_members, public.household_menu from anon, authenticated;
grant select on public.menu_members, public.household_menu to authenticated;
grant update(body,revision) on public.household_menu to authenticated;
create policy self on public.menu_members for select to authenticated using(user_id=(select auth.uid()));
create policy shared on public.household_menu for all to authenticated
using (exists(select 1 from public.menu_members where user_id=(select auth.uid())))
with check (body is not null and exists(select 1 from public.menu_members where user_id=(select auth.uid())));
create function public.check_menu_revision() returns trigger language plpgsql set search_path='' as $$
begin
  if new.revision <> old.revision+1 then raise exception 'Stale menu'; end if;
  return new;
end $$;
create trigger check_revision before update on public.household_menu for each row execute function public.check_menu_revision();
alter publication supabase_realtime add table public.household_menu;
