-- Putzy: Items, Kampf 2.0 und Schmutz-Turm. Einmal im Supabase SQL-Editor ausführen, mehrfach ausführbar.
-- Nur neue Tabellen, bestehende bleiben unverändert. Rückbau: die fünf Tabellen löschen (drop table … cascade).

-- chests: jede Truhe und jeder andere Fund. items stehen beim Anlegen fest (src/items.ts), ref macht den Fund einmalig.
-- opened_at: wann person die Truhen-Szene gesehen hat.
create table if not exists chests (
  id uuid primary key,
  ref text not null unique,
  kind text not null check (kind in ('klein', 'gross', 'waechter', 'trophaee')),
  items text[] not null,
  person text not null check (person in ('adrian', 'ulrike')),
  got_at timestamptz not null default now(),
  opened_at timestamptz
);

-- crafts: Werkstatt. Jede Zeile verbraucht ein Exemplar: Stern fürs Item oder zerlegt in eine Frucht.
create table if not exists crafts (
  id uuid primary key default gen_random_uuid(),
  item text not null,
  kind text not null check (kind in ('stern', 'zerlegt')),
  person text not null check (person in ('adrian', 'ulrike')),
  at timestamptz not null default now()
);

-- gear: Ausrüstung. Ein Item steckt höchstens an einem Monster, ein Platz hält ein Item.
create table if not exists gear (
  monster text not null,
  slot text not null check (slot in ('werkzeug', 'hut', 'anhaenger')),
  item text not null unique,
  primary key (monster, slot)
);

-- battles: Aufstellung eines Kampfs 2.0 (Arena, Boss, Turm), damit beide Handys denselben Ablauf zeigen.
-- id ist die id des Kampfs in arena_fights, boss_fights oder tower_runs.
create table if not exists battles (
  id uuid primary key,
  kind text not null check (kind in ('arena', 'boss', 'turm')),
  team jsonb not null,
  foes jsonb not null,
  options jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- tower_runs: ein Versuch je Person und Tag im Schmutz-Turm.
create table if not exists tower_runs (
  id uuid primary key,
  person text not null check (person in ('adrian', 'ulrike')),
  day date not null,
  floor int not null check (floor between 1 and 50),
  won boolean not null,
  started_at timestamptz not null default now(),
  unique (person, day)
);

-- tower_seen: wer welchen Turm-Kampf schon gesehen hat (für den Kampf der anderen Person).
create table if not exists tower_seen (
  person text not null check (person in ('adrian', 'ulrike')),
  run uuid not null references tower_runs (id) on delete cascade,
  primary key (person, run)
);

alter table chests enable row level security;
alter table crafts enable row level security;
alter table gear enable row level security;
alter table battles enable row level security;
alter table tower_runs enable row level security;
alter table tower_seen enable row level security;
drop policy if exists household on chests;
drop policy if exists household on crafts;
drop policy if exists household on gear;
drop policy if exists household on battles;
drop policy if exists household on tower_runs;
drop policy if exists household on tower_seen;
create policy household on chests for all to anon using (true) with check (true);
create policy household on crafts for all to anon using (true) with check (true);
create policy household on gear for all to anon using (true) with check (true);
create policy household on battles for all to anon using (true) with check (true);
create policy household on tower_runs for all to anon using (true) with check (true);
create policy household on tower_seen for all to anon using (true) with check (true);
grant select, insert, update, delete on chests, crafts, gear, battles, tower_runs, tower_seen to anon;

do $$
declare t text;
begin
  foreach t in array array['chests', 'crafts', 'gear', 'tower_runs'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
