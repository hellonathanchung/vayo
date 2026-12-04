create schema vayo_app;
revoke all on schema vayo_app from public;

create table vayo_app.signups (
  guest_id uuid primary key,
  name text not null,
  email text not null
);

create table vayo_app.profiles (
  guest_id uuid primary key references vayo_app.signups on delete cascade,
  preferences jsonb not null default '{}'
);

create table vayo_app.conversations (
  id uuid primary key,
  guest_id uuid not null references vayo_app.profiles on delete cascade,
  is_intro boolean not null default true,
  messages jsonb not null default '[]'
);

create index conversations_guest_id on vayo_app.conversations (guest_id);
create unique index conversations_intro_per_guest on vayo_app.conversations (guest_id) where is_intro;

alter table vayo_app.signups enable row level security;
alter table vayo_app.profiles enable row level security;
alter table vayo_app.conversations enable row level security;
