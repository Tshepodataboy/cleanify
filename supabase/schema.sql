-- CleanCommons Supabase PostgreSQL Schema with Row-Level Security (RLS)
-- Run this script in your Supabase Dashboard -> SQL Editor

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  account_type text not null default 'homeowner',
  country text,
  state_province text,
  suburb text,
  niche_category text,
  niche_focus text,
  created_at timestamptz not null default now()
);

alter table public.user_profiles add column if not exists account_type text not null default 'homeowner';
alter table public.user_profiles add column if not exists country text;
alter table public.user_profiles add column if not exists state_province text;
alter table public.user_profiles add column if not exists suburb text;
alter table public.user_profiles add column if not exists niche_category text;
alter table public.user_profiles add column if not exists niche_focus text;

create table if not exists public.cleanup_spots (
  id text primary key,
  owner_id uuid references auth.users(id) on delete set null,
  owner_email text,
  title text not null,
  description text not null default '',
  address text not null,
  neighborhood text not null default 'Neighborhood',
  lat double precision not null,
  lng double precision not null,
  priority text not null check (priority in ('high', 'medium', 'low')) default 'medium',
  status text not null check (status in ('needs_cleanup', 'scheduled', 'cleaned')) default 'needs_cleanup',
  waste_types text[] not null default '{}',
  photo_url text not null,
  after_photo_url text,
  reported_by text not null default 'Community Member',
  created_at timestamptz not null default now(),
  cleaned_at timestamptz,
  bags_collected integer,
  upvotes integer not null default 1
);

-- Safe idempotent column additions for existing deployments
alter table public.cleanup_spots add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.cleanup_spots add column if not exists owner_email text;

create index if not exists idx_cleanup_spots_status on public.cleanup_spots (status);
create index if not exists idx_cleanup_spots_created_at on public.cleanup_spots (created_at desc);
create index if not exists idx_cleanup_spots_owner_id on public.cleanup_spots (owner_id);

create table if not exists public.cleanup_events (
  id text primary key,
  spot_id text references public.cleanup_spots(id) on delete set null,
  owner_id uuid references auth.users(id) on delete set null,
  owner_email text,
  title text not null,
  description text not null default '',
  location_name text not null,
  meeting_point text not null default '',
  lat double precision not null,
  lng double precision not null,
  date text not null,
  start_time text not null default '09:30',
  duration_hours double precision not null default 2,
  organizer text not null default 'Neighborhood Host',
  supplies_provided text[] not null default '{}',
  max_volunteers integer not null default 15,
  volunteers jsonb not null default '[]'::jsonb,
  comments jsonb not null default '[]'::jsonb,
  banner_url text not null,
  created_at timestamptz not null default now()
);

alter table public.cleanup_events add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.cleanup_events add column if not exists owner_email text;

create index if not exists idx_cleanup_events_date on public.cleanup_events (date asc);
create index if not exists idx_cleanup_events_spot_id on public.cleanup_events (spot_id);
create index if not exists idx_cleanup_events_owner_id on public.cleanup_events (owner_id);

-- Private RSVPs table protected by Row-Level Security (only the volunteer or event/spot reporter can read rows)
create table if not exists public.event_rsvps (
  id text primary key,
  event_id text not null references public.cleanup_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  volunteer_name text not null,
  joined_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_event_rsvps_event_id on public.event_rsvps (event_id);
create index if not exists idx_event_rsvps_user_id on public.event_rsvps (user_id);

-- Enable Row Level Security on all tables
alter table public.user_profiles enable row level security;
alter table public.cleanup_spots enable row level security;
alter table public.cleanup_events enable row level security;
alter table public.event_rsvps enable row level security;

-- user_profiles RLS: users can read, insert, and update only their own profile row
drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile"
  on public.user_profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.user_profiles;
create policy "Users insert own profile"
  on public.user_profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.user_profiles;
create policy "Users update own profile"
  on public.user_profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- cleanup_spots RLS: public read, authenticated insert, strict owner-only update & delete
drop policy if exists "Public read cleanup_spots" on public.cleanup_spots;
create policy "Public read cleanup_spots"
  on public.cleanup_spots for select
  using (true);

drop policy if exists "Authenticated insert own cleanup_spots" on public.cleanup_spots;
create policy "Authenticated insert own cleanup_spots"
  on public.cleanup_spots for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owner update cleanup_spots" on public.cleanup_spots;
create policy "Owner update cleanup_spots"
  on public.cleanup_spots for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owner delete cleanup_spots" on public.cleanup_spots;
create policy "Owner delete cleanup_spots"
  on public.cleanup_spots for delete
  to authenticated
  using (auth.uid() = owner_id);

-- cleanup_events RLS: public read (with volunteers redacted by API), authenticated insert, owner-only update & delete
drop policy if exists "Public read cleanup_events" on public.cleanup_events;
create policy "Public read cleanup_events"
  on public.cleanup_events for select
  using (true);

drop policy if exists "Authenticated insert own cleanup_events" on public.cleanup_events;
create policy "Authenticated insert own cleanup_events"
  on public.cleanup_events for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owner update cleanup_events" on public.cleanup_events;
create policy "Owner update cleanup_events"
  on public.cleanup_events for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owner delete cleanup_events" on public.cleanup_events;
create policy "Owner delete cleanup_events"
  on public.cleanup_events for delete
  to authenticated
  using (auth.uid() = owner_id);

-- event_rsvps RLS: volunteer can read/insert/delete only their own row; spot/event owner can read full roster
drop policy if exists "Read own RSVP or reporter roster" on public.event_rsvps;
create policy "Read own RSVP or reporter roster"
  on public.event_rsvps for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.cleanup_events e
      left join public.cleanup_spots s on s.id = e.spot_id
      where e.id = event_rsvps.event_id
        and (e.owner_id = auth.uid() or s.owner_id = auth.uid())
    )
  );

drop policy if exists "Insert own RSVP" on public.event_rsvps;
create policy "Insert own RSVP"
  on public.event_rsvps for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Delete own RSVP" on public.event_rsvps;
create policy "Delete own RSVP"
  on public.event_rsvps for delete
  to authenticated
  using (auth.uid() = user_id);

-- Optional Storage bucket for uploaded before/after cleanup photos
insert into storage.buckets (id, name, public)
values ('cleanup-photos', 'cleanup-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read cleanup photos" on storage.objects;
create policy "Public read cleanup photos"
  on storage.objects for select
  using (bucket_id = 'cleanup-photos');

-- Community & Recycling Articles table with Row-Level Security
create table if not exists public.articles (
  id text primary key,
  owner_id uuid references auth.users(id) on delete set null,
  author_name text not null default 'Community Author',
  title text not null,
  summary text not null,
  topic text not null check (topic in ('homeowners', 'recycling_business', 'community')) default 'community',
  topic_label text not null default 'Community Hosts',
  read_time_minutes integer not null default 4,
  cover_url text not null,
  body text not null,
  key_takeaways text[] not null default '{}',
  published_at timestamptz not null default now()
);

create index if not exists idx_articles_published_at on public.articles (published_at desc);
create index if not exists idx_articles_topic on public.articles (topic);
create index if not exists idx_articles_owner_id on public.articles (owner_id);

alter table public.articles enable row level security;

drop policy if exists "Public read articles" on public.articles;
create policy "Public read articles"
  on public.articles for select
  using (true);

drop policy if exists "Authenticated insert own articles" on public.articles;
create policy "Authenticated insert own articles"
  on public.articles for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owner delete articles" on public.articles;
create policy "Owner delete articles"
  on public.articles for delete
  to authenticated
  using (auth.uid() = owner_id);

-- Business Registration Applications table (one application per member, admin-reviewed)
create table if not exists public.business_applications (
  id text primary key,
  member_id uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null,
  description text not null default '',
  type text not null check (type in (
    'waste_generator',
    'collector',
    'transporter_or_transfer_operator',
    'sorter_or_recycler',
    'buyer_or_end_market',
    'disposal_operator'
  )),
  setup text not null check (setup in (
    'registered_company',
    'cooperative',
    'informal_or_individual'
  )),
  contact_person text not null,
  email text not null,
  phone text not null,
  location jsonb not null,
  agreed boolean not null default false,
  status text not null check (status in ('pending', 'approved', 'rejected')) default 'pending',
  verified boolean not null default false,
  details jsonb not null default '{}'::jsonb,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_business_applications_status on public.business_applications (status);
create index if not exists idx_business_applications_member_id on public.business_applications (member_id);

alter table public.business_applications enable row level security;

drop policy if exists "Member reads own business application" on public.business_applications;
create policy "Member reads own business application"
  on public.business_applications for select
  to authenticated
  using (auth.uid() = member_id);

drop policy if exists "Member inserts own pending application" on public.business_applications;
create policy "Member inserts own pending application"
  on public.business_applications for insert
  to authenticated
  with check (
    auth.uid() = member_id
    and status = 'pending'
    and verified = false
    and agreed = true
  );

drop policy if exists "Member updates own pending application" on public.business_applications;
create policy "Member updates own pending application"
  on public.business_applications for update
  to authenticated
  using (auth.uid() = member_id and status = 'pending')
  with check (auth.uid() = member_id and status = 'pending' and verified = false);
