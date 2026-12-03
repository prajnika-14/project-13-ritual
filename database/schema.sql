-- Project 13: The 13 Wishes Ritual
-- Supabase PostgreSQL Schema with Row Level Security (RLS)
-- Privacy-first design:
--   1. Physical-mode participants do not store wishes in the database.
--   2. Digital-mode users store client-side encrypted wish payloads (or encrypted local vault blobs)
--      alongside strict RLS policies so no user can ever read another user's ritual data.

create extension if not exists "pgcrypto";

create table if not exists public.ritual_states (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade unique,
    mode text not null check (mode in ('physical', 'digital', 'hybrid')),
    status text not null default 'writing' check (status in ('writing', 'sealed', 'active', 'revealed')),
    start_date date not null default current_date,
    -- Client-side encrypted wish bundle (AES-GCM ciphertext + IV) so plaintext wishes never touch server logs
    encrypted_wishes_payload jsonb,
    -- Non-identifying metadata for the 12 nights: [{ "night": 1, "released_at": "...", "method": "digital" }]
    release_history jsonb not null default '[]'::jsonb,
    -- Index (0..12) of the remaining 13th wish, resolved only after 12 releases
    final_wish_index integer,
    -- Vault & reflection entries (also encrypted or private per user)
    vault_data jsonb not null default '{}'::jsonb,
    -- Fortnightly gentle reflections settings
    notification_prefs jsonb not null default '{"enabled": false, "channel": "none", "frequency_days": 14, "quiet_start": "21:00", "quiet_end": "09:00", "timezone": "UTC"}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.ritual_states enable row level security;

-- Strict Policies: Users can only view, insert, update, or delete their own row
create policy "Users can view own ritual state"
    on public.ritual_states for select
    using (auth.uid() = user_id);

create policy "Users can insert own ritual state"
    on public.ritual_states for insert
    with check (auth.uid() = user_id);

create policy "Users can update own ritual state"
    on public.ritual_states for update
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

create policy "Users can delete own ritual state"
    on public.ritual_states for delete
    using (auth.uid() = user_id);

-- Automatic updated_at trigger
create or replace function public.handle_updated_at()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

create trigger set_ritual_states_updated_at
    before update on public.ritual_states
    for each row
    execute function public.handle_updated_at();
