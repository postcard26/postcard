-- =====================================================================
-- POSTCARD · reconocimiento de dispositivo y recuperación del buzón
-- Ejecuta este archivo DESPUÉS de schema.sql (Supabase → SQL Editor → Run).
-- Se puede repetir sin problema.
--
-- Cómo funciona la seguridad:
--  · El navegador genera un identificador aleatorio de 256 bits ("Device ID") y lo
--    guarda en localStorage + IndexedDB. Es un secreto: nunca se muestra ni se comparte.
--  · Supabase guarda solo su HASH (sha256) junto a los buzones vinculados.
--  · Un dispositivo solo se vincula a un buzón de dos formas:
--      1) al CREARLO (create_box), o
--      2) demostrando que conoce la clave del buzón (link_device).
--    No existe ninguna función para vincular un buzón ajeno.
--  · La tabla tiene RLS activada y sin políticas: nadie puede leerla ni escribirla
--    directamente; todo pasa por funciones que validan en el servidor.
-- =====================================================================

create table if not exists public.device_boxes(
  device_hash text not null check (char_length(device_hash) = 64),
  box_slug text not null references public.boxes(slug) on delete cascade,
  label text not null default '' check (char_length(label) <= 80),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (device_hash, box_slug)
);
create index if not exists device_boxes_dev_idx on public.device_boxes(device_hash);

alter table public.device_boxes enable row level security;
revoke all on public.device_boxes from anon, authenticated;

-- Funciones internas ---------------------------------------------------
create or replace function public._dev_hash(p_device text) returns text
language sql immutable as $$
  select case when p_device ~ '^[0-9a-f]{64}$' then public._hash(p_device) end
$$;

create or replace function public._is_owner(p_slug text, p_key text, p_device text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.verify_owner(p_slug, p_key)
      or exists (select 1 from public.device_boxes d
                 where d.box_slug = p_slug and d.device_hash = public._dev_hash(p_device))
$$;

-- Sustituimos las funciones antiguas por versiones que entienden dispositivos
drop function if exists public.create_box(text, text, text, jsonb);
drop function if exists public.get_letters(text, text);
drop function if exists public.update_box_style(text, text, jsonb);

create or replace function public.create_box(p_name text, p_slug text, p_key text, p_style jsonb,
                                             p_device text default null, p_label text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or length(p_key) < 16 then raise exception 'clave invalida'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 30 then raise exception 'nombre invalido'; end if;
  if lower(btrim(p_name)) = '981423matteo981423' then raise exception 'nombre reservado'; end if;
  if pg_column_size(coalesce(p_style, '{}'::jsonb)) > 4000 then raise exception 'estilo demasiado grande'; end if;
  insert into public.boxes(slug, name, key_hash, style)
  values (p_slug, btrim(p_name), public._hash(p_key), coalesce(p_style, '{}'::jsonb));
  if public._dev_hash(p_device) is not null then
    insert into public.device_boxes(device_hash, box_slug, label)
    values (public._dev_hash(p_device), p_slug, left(coalesce(p_label, ''), 80))
    on conflict do nothing;
  end if;
end $$;

-- Vincular un dispositivo a un buzón existente: exige la clave del buzón
create or replace function public.link_device(p_slug text, p_key text, p_device text, p_label text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._dev_hash(p_device) is null then raise exception 'dispositivo invalido'; end if;
  if not public.verify_owner(p_slug, p_key) then raise exception 'no autorizado'; end if;
  insert into public.device_boxes(device_hash, box_slug, label)
  values (public._dev_hash(p_device), p_slug, left(coalesce(p_label, ''), 80))
  on conflict (device_hash, box_slug) do update set last_seen = now(), label = excluded.label;
end $$;

-- Buzones vinculados a este dispositivo
create or replace function public.my_boxes(p_device text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'slug', b.slug, 'name', b.name, 'created_at', b.created_at,
           'count', (select count(*) from public.letters l where l.box_slug = b.slug)
         ) order by d.created_at), '[]'::jsonb)
  from public.device_boxes d join public.boxes b on b.slug = d.box_slug
  where d.device_hash = public._dev_hash(p_device)
$$;

create or replace function public.device_owns(p_slug text, p_device text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.device_boxes d
                 where d.box_slug = p_slug and d.device_hash = public._dev_hash(p_device))
$$;

create or replace function public.update_box_style(p_slug text, p_style jsonb,
                                                   p_key text default null, p_device text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_style) > 4000 then raise exception 'estilo demasiado grande'; end if;
  if not public._is_owner(p_slug, p_key, p_device) then raise exception 'no autorizado'; end if;
  update public.boxes set style = p_style where slug = p_slug;
end $$;

create or replace function public.get_letters(p_slug text, p_key text default null, p_device text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public._is_owner(p_slug, p_key, p_device) then raise exception 'no autorizado'; end if;
  if now() < (select open_at from public.app_settings where id = 1) then raise exception 'locked'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from_name', from_name, 'body', body, 'env', env,
          'images', to_jsonb(images), 'created_at', created_at) order by created_at), '[]'::jsonb)
          from public.letters where box_slug = p_slug);
end $$;

-- Permisos de ejecución ------------------------------------------------
revoke all on function public._dev_hash(text) from public, anon, authenticated;
revoke all on function public._is_owner(text, text, text) from public, anon, authenticated;
revoke all on function public.create_box(text, text, text, jsonb, text, text) from public;
revoke all on function public.link_device(text, text, text, text) from public;
revoke all on function public.my_boxes(text) from public;
revoke all on function public.device_owns(text, text) from public;
revoke all on function public.update_box_style(text, jsonb, text, text) from public;
revoke all on function public.get_letters(text, text, text) from public;
grant execute on function public.create_box(text, text, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.link_device(text, text, text, text) to anon, authenticated;
grant execute on function public.my_boxes(text) to anon, authenticated;
grant execute on function public.device_owns(text, text) to anon, authenticated;
grant execute on function public.update_box_style(text, jsonb, text, text) to anon, authenticated;
grant execute on function public.get_letters(text, text, text) to anon, authenticated;
