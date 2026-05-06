create extension if not exists pgcrypto;

create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  day_auto text not null,
  is_weekend boolean not null default false,
  wake_up_time time null,
  wake_up_flag boolean not null default false,
  dismissal_time time null,
  study_start_time time null,
  max_study_hours numeric not null default 0,
  baseline_study_blocks int not null default 0,
  adjusted_baseline int not null default 0,
  blocks_completed int not null default 0,
  baseline_hit boolean not null default false,
  baseline_flag boolean not null default false,
  valid_activity text null,
  valid_activity_used boolean not null default false,
  hindi_school_attended boolean not null default false,
  reflection_text text null,
  reflection_category text[] null,
  flag_reason text[] null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint study_logs_user_date_key unique (user_id, date),
  constraint study_logs_blocks_completed_nonnegative check (blocks_completed >= 0),
  constraint study_logs_valid_activity_check check (
    valid_activity is null
    or valid_activity in ('gym', 'basketball', 'coding_ai')
  )
);

create index if not exists study_logs_user_id_idx
  on public.study_logs (user_id);

create index if not exists study_logs_user_id_date_idx
  on public.study_logs (user_id, date);

create index if not exists study_logs_date_idx
  on public.study_logs (date);

alter table public.study_logs enable row level security;

drop policy if exists "Users can select their own study logs"
  on public.study_logs;

create policy "Users can select their own study logs"
  on public.study_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own study logs"
  on public.study_logs;

create policy "Users can insert their own study logs"
  on public.study_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own study logs"
  on public.study_logs;

create policy "Users can update their own study logs"
  on public.study_logs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own study logs"
  on public.study_logs;

create policy "Users can delete their own study logs"
  on public.study_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_study_logs_date_fields()
returns trigger
language plpgsql
as $$
begin
  new.day_auto := to_char(new.date, 'FMDay');
  new.is_weekend := extract(isodow from new.date) in (6, 7);
  return new;
end;
$$;

drop trigger if exists set_study_logs_date_fields
  on public.study_logs;

create trigger set_study_logs_date_fields
  before insert or update of date
  on public.study_logs
  for each row
  execute function public.set_study_logs_date_fields();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_study_logs_updated_at
  on public.study_logs;

create trigger set_study_logs_updated_at
  before update
  on public.study_logs
  for each row
  execute function public.set_updated_at();
