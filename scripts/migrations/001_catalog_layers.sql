-- Catalog layers: model -> variants.
-- Additive and re-runnable. Nothing is dropped except constraints that blocked the new data
-- (they are relaxed, never tightened). Existing rows and ids are untouched.
-- The existing `motors` / `controllers` tables become the VARIANT tables so row ids keep working
-- for motor_controller_compatibility and motor_assist_modes.

begin;

create table if not exists motor_models (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  motor_type text not null check (motor_type in ('mid_drive', 'hub')),
  image_url text,
  image_path text,
  image_urls text[] not null default '{}',
  datasheet_url text,
  short_description text,
  is_recommended boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists controller_models (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  compatible_motor_type text not null check (compatible_motor_type in ('hub', 'mid_drive', 'both')),
  image_url text,
  image_path text,
  image_urls text[] not null default '{}',
  datasheet_url text,
  short_description text,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table motors add column if not exists model_id uuid references motor_models(id);
alter table motors add column if not exists variant_label text;
alter table motors add column if not exists variant_key text;
alter table motors add column if not exists speed_limits_kmh integer[] not null default '{}';
alter table motors add column if not exists frame_opening_mm integer;

alter table controllers add column if not exists model_id uuid references controller_models(id);
alter table controllers add column if not exists variant_label text;
alter table controllers add column if not exists variant_key text;

-- Relax: voltage platforms 24 / 36 / 48 / 52.
alter table motors drop constraint if exists motors_voltage_v_check;
alter table motors add constraint motors_voltage_v_check check (voltage_v in (24, 36, 48, 52));
alter table controllers drop constraint if exists controllers_voltage_v_check;
alter table controllers add constraint controllers_voltage_v_check check (voltage_v in (24, 36, 48, 52));
alter table hmi_displays drop constraint if exists hmi_displays_voltage_v_check;
alter table hmi_displays add constraint hmi_displays_voltage_v_check check (voltage_v in (24, 36, 48, 52));

-- Relax: several variants of one model may share a voltage; uniqueness moves to the variant key.
alter table motors drop constraint if exists motors_model_voltage_unique;
alter table controllers drop constraint if exists controllers_model_key;

create unique index if not exists motors_model_variant_key_uidx on motors (model_id, variant_key) where model_id is not null;
create unique index if not exists controllers_model_variant_key_uidx on controllers (model_id, variant_key) where model_id is not null;

alter table motor_models enable row level security;
alter table controller_models enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'motor_models' and policyname = 'Public can read active motor models') then
    create policy "Public can read active motor models" on motor_models for select to anon, authenticated using (is_active = true);
    create policy "Authenticated can manage motor models" on motor_models for all to authenticated using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'controller_models' and policyname = 'Public can read active controller models') then
    create policy "Public can read active controller models" on controller_models for select to anon, authenticated using (is_active = true);
    create policy "Authenticated can manage controller models" on controller_models for all to authenticated using (true) with check (true);
  end if;
end $$;

commit;
