-- Taply: غلاف المنيو + بانر الهيدر + حالة مفتوح/مقفول + سوشيال
-- شغّله مرة واحدة. آمن لو اتشغّل أكتر من مرة.

alter table public.tenants add column if not exists cover_enabled boolean not null default false;
alter table public.tenants add column if not exists cover_photo text;
alter table public.tenants add column if not exists tagline text;
alter table public.tenants add column if not exists is_open boolean not null default true;
alter table public.tenants add column if not exists cover_qr boolean not null default false;
alter table public.tenants add column if not exists social_instagram text;
alter table public.tenants add column if not exists social_facebook text;
alter table public.tenants add column if not exists social_tiktok text;

grant select, update on public.tenants to authenticated;

select
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='cover_enabled') as cover_enabled,
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='cover_photo') as cover_photo,
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='tagline') as tagline,
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='is_open') as is_open,
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='social_instagram') as social_instagram,
  (select count(*) from information_schema.columns where table_name='tenants' and column_name='cover_qr') as cover_qr;
