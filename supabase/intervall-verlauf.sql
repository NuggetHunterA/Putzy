-- Putzy: Verlauf der Intervalle. Einmal im Supabase SQL-Editor ausführen, mehrfach ausführbar.
-- Ändert sich das Intervall einer Aufgabe, merkt sich ein Trigger das alte: Es galt bis vor den Tag der Änderung
-- (deutsche Zeit). Die Streak (src/streak.ts) rechnet frühere Tage damit, sonst reißt eine Änderung sie rückwirkend.
create table if not exists task_intervals (
  task_id text not null references tasks (id) on delete cascade,
  -- Erster Tag mit dem neuen Intervall. Mehrere Änderungen am selben Tag: das Intervall vom Tagesbeginn bleibt.
  until date not null,
  interval_days int not null,
  primary key (task_id, until)
);

create or replace function remember_interval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.interval_days <> old.interval_days then
    insert into task_intervals (task_id, until, interval_days)
    values (old.id, (now() at time zone 'Europe/Berlin')::date, old.interval_days)
    on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists remember_interval on tasks;
create trigger remember_interval after update of interval_days on tasks for each row execute function remember_interval();

alter table task_intervals enable row level security;
drop policy if exists household on task_intervals;
create policy household on task_intervals for select to anon using (true);
grant select on task_intervals to anon;
