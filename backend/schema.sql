-- Krikbuzz Live
-- Run this once in the Supabase SQL editor.
-- The API uses the service role key, which bypasses Row Level Security.
-- Do not put that key in the frontend.

create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text unique not null,
  password_hash text not null,
  role text not null default 'fan' check (role in ('fan', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists matches (
  id text primary key,
  team_a text not null,
  team_b text not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed')),
  score jsonb,
  summary jsonb
);

-- Safe if an older version of matches already exists.
alter table matches add column if not exists status text not null default 'upcoming';
alter table matches add column if not exists summary jsonb;

create table if not exists balls (
  match_id text not null references matches (id) on delete cascade,
  seq int not null check (seq > 0),
  data jsonb not null,
  primary key (match_id, seq)
);

create table if not exists predictions (
  id bigint generated always as identity primary key,
  match_id text not null references matches (id) on delete cascade,
  user_id bigint not null references users (id) on delete cascade,
  over_number int not null check (over_number between 1 and 20),
  choice text not null check (choice in ('0-5', '6-10', '11+')),
  points int,
  actual_runs int,
  actual_band text,
  created_at timestamptz not null default now(),
  unique (match_id, user_id, over_number)
);

create table if not exists chat_messages (
  id bigint generated always as identity primary key,
  match_id text not null references matches (id) on delete cascade,
  user_id bigint not null references users (id) on delete cascade,
  username text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists ai_commentaries (
  match_id text not null references matches (id) on delete cascade,
  seq int not null,
  text text not null,
  primary key (match_id, seq)
);

create index if not exists chat_by_match on chat_messages (match_id, id);
create index if not exists predictions_by_match on predictions (match_id);

alter table users enable row level security;
alter table matches enable row level security;
alter table balls enable row level security;
alter table predictions enable row level security;
alter table chat_messages enable row level security;
alter table ai_commentaries enable row level security;

insert into matches (id, team_a, team_b, status)
values ('demo', 'Mumbai Mavericks', 'Delhi Dynamos', 'upcoming')
on conflict (id) do nothing;

-- Reset the demo without deleting accounts. The admin Restart button does the same thing.
-- delete from chat_messages where match_id = 'demo';
-- delete from predictions where match_id = 'demo';
-- delete from ai_commentaries where match_id = 'demo';
-- delete from balls where match_id = 'demo';
-- update matches set score = null, summary = null, status = 'upcoming' where id = 'demo';
