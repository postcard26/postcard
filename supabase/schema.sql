-- =====================================================================
-- POSTCARD · esquema de Supabase (tablas, RLS, funciones y Storage)
-- Pégalo entero en Supabase → SQL Editor → Run. Se puede ejecutar varias veces.
--
-- Modelo de seguridad:
--  · Las tablas tienen RLS activada y NO tienen políticas para anon:
--    nadie puede leer ni escribir directamente desde el navegador.
--  · Todo pasa por funciones SECURITY DEFINER que validan la clave del buzón
--    (guardada solo como hash) y la fecha de apertura según la hora del servidor.
--  · Ajustes globales: solo los usuarios de la tabla "admins" pueden cambiarlos.
-- =====================================================================

create table if not exists public.boxes(
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  name text not null check (char_length(name) between 1 and 30),
  key_hash text not null,
  style jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.letters(
  id uuid primary key default gen_random_uuid(),
  box_slug text not null references public.boxes(slug) on delete cascade,
  from_name text not null default '' check (char_length(from_name) <= 40),
  body text not null check (char_length(body) between 1 and 1600),
  env jsonb not null default '{}'::jsonb,
  images text[] not null default '{}' check (cardinality(images) <= 3),
  created_at timestamptz not null default now()
);
create index if not exists letters_box_idx on public.letters(box_slug, created_at);

create table if not exists public.app_settings(
  id int primary key default 1 check (id = 1),
  open_at timestamptz not null default ((timestamp '2026-12-25 00:00:00') at time zone 'Europe/Madrid'),
  theme_mode text not null default 'auto' check (theme_mode in ('auto','normal','christmas')),
  special_day text not null default '12-25' check (special_day ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  special_from time not null default '00:00',
  special_to time not null default '23:59',
  updated_at timestamptz not null default now()
);
insert into public.app_settings(id) values (1) on conflict do nothing;

create table if not exists public.admins(
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- RLS -----------------------------------------------------------------
alter table public.boxes enable row level security;
alter table public.letters enable row level security;
alter table public.app_settings enable row level security;
alter table public.admins enable row level security;

revoke all on public.boxes, public.letters, public.app_settings, public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

drop policy if exists "admin lee ajustes" on public.app_settings;
drop policy if exists "admin edita ajustes" on public.app_settings;
drop policy if exists "admin se ve a si mismo" on public.admins;
create policy "admin lee ajustes" on public.app_settings for select to authenticated using (public.is_admin());
create policy "admin edita ajustes" on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin se ve a si mismo" on public.admins for select to authenticated using (user_id = auth.uid());
grant select, update on public.app_settings to authenticated;
grant select on public.admins to authenticated;

-- Funciones -----------------------------------------------------------
create or replace function public._hash(k text) returns text
language sql immutable as $$ select encode(sha256(convert_to(k, 'utf8')), 'hex') $$;

create or replace function public.create_box(p_name text, p_slug text, p_key text, p_style jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or length(p_key) < 16 then raise exception 'clave invalida'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 30 then raise exception 'nombre invalido'; end if;
  if lower(btrim(p_name)) = '981423matteo981423' then raise exception 'nombre reservado'; end if;
  if pg_column_size(coalesce(p_style, '{}'::jsonb)) > 4000 then raise exception 'estilo demasiado grande'; end if;
  insert into public.boxes(slug, name, key_hash, style)
  values (p_slug, btrim(p_name), public._hash(p_key), coalesce(p_style, '{}'::jsonb));
end $$;

create or replace function public.get_box(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', b.name, 'style', b.style, 'created_at', b.created_at,
         'count', (select count(*) from public.letters l where l.box_slug = b.slug))
  from public.boxes b where b.slug = p_slug
$$;

create or replace function public.verify_owner(p_slug text, p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.boxes where slug = p_slug and key_hash = public._hash(p_key))
$$;

create or replace function public.update_box_style(p_slug text, p_key text, p_style jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_style) > 4000 then raise exception 'estilo demasiado grande'; end if;
  update public.boxes set style = p_style where slug = p_slug and key_hash = public._hash(p_key);
  if not found then raise exception 'no autorizado'; end if;
end $$;

create or replace function public.add_letter(p_slug text, p_from text, p_body text, p_env jsonb, p_images text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not exists (select 1 from public.boxes where slug = p_slug) then raise exception 'buzon no existe'; end if;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 1600 then raise exception 'mensaje invalido'; end if;
  if coalesce(cardinality(p_images), 0) > 3 then raise exception 'demasiadas imagenes'; end if;
  if exists (select 1 from unnest(coalesce(p_images, '{}'::text[])) i where i !~ '^[0-9a-f-]{36}\.jpg$') then raise exception 'imagen invalida'; end if;
  if pg_column_size(coalesce(p_env, '{}'::jsonb)) > 1000 then raise exception 'sobre invalido'; end if;
  insert into public.letters(box_slug, from_name, body, env, images)
  values (p_slug, left(coalesce(p_from, ''), 40), p_body, coalesce(p_env, '{}'::jsonb), coalesce(p_images, '{}'::text[]))
  returning id into v;
  return v;
end $$;

-- Datos públicos de los sobres (sin texto, remitente ni fotos)
create or replace function public.list_letters_meta(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'env', env, 'created_at', created_at) order by created_at), '[]'::jsonb)
  from public.letters where box_slug = p_slug
$$;

-- Contenido completo: solo con la clave del dueño y pasada la fecha de apertura (hora del servidor)
create or replace function public.get_letters(p_slug text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.verify_owner(p_slug, p_key) then raise exception 'no autorizado'; end if;
  if now() < (select open_at from public.app_settings where id = 1) then raise exception 'locked'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from_name', from_name, 'body', body, 'env', env,
          'images', to_jsonb(images), 'created_at', created_at) order by created_at), '[]'::jsonb)
          from public.letters where box_slug = p_slug);
end $$;

create or replace function public.get_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open_at', open_at,
    'open_local', to_char(open_at at time zone 'Europe/Madrid', 'YYYY-MM-DD"T"HH24:MI'),
    'theme_mode', theme_mode, 'special_day', special_day,
    'special_from', to_char(special_from, 'HH24:MI'), 'special_to', to_char(special_to, 'HH24:MI'),
    'server_now', now())
  from public.app_settings where id = 1
$$;

create or replace function public.admin_set_settings(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no autorizado'; end if;
  update public.app_settings set
    open_at = coalesce((nullif(p->>'open_local', '')::timestamp) at time zone 'Europe/Madrid', open_at),
    theme_mode = coalesce(nullif(p->>'theme_mode', ''), theme_mode),
    special_day = coalesce(nullif(p->>'special_day', ''), special_day),
    special_from = coalesce(nullif(p->>'special_from', '')::time, special_from),
    special_to = coalesce(nullif(p->>'special_to', '')::time, special_to),
    updated_at = now()
  where id = 1;
end $$;

-- Permisos de ejecución
revoke all on function public._hash(text) from public, anon, authenticated;
revoke all on function public.create_box(text, text, text, jsonb) from public;
revoke all on function public.get_box(text) from public;
revoke all on function public.verify_owner(text, text) from public;
revoke all on function public.update_box_style(text, text, jsonb) from public;
revoke all on function public.add_letter(text, text, text, jsonb, text[]) from public;
revoke all on function public.list_letters_meta(text) from public;
revoke all on function public.get_letters(text, text) from public;
revoke all on function public.get_settings() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.admin_set_settings(jsonb) from public;
grant execute on function public.create_box(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_box(text) to anon, authenticated;
grant execute on function public.verify_owner(text, text) to anon, authenticated;
grant execute on function public.update_box_style(text, text, jsonb) to anon, authenticated;
grant execute on function public.add_letter(text, text, text, jsonb, text[]) to anon, authenticated;
grant execute on function public.list_letters_meta(text) to anon, authenticated;
grant execute on function public.get_letters(text, text) to anon, authenticated;
grant execute on function public.get_settings() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_set_settings(jsonb) to authenticated;

-- Storage: bucket público de solo lectura por URL; los anónimos solo pueden SUBIR .jpg con nombre uuid
-- (no pueden listar, sobrescribir ni borrar). Las rutas solo se conocen al abrir la carta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letter-images', 'letter-images', true, 3145728, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

drop policy if exists "postcard subir imagenes" on storage.objects;
create policy "postcard subir imagenes" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'letter-images' and name ~ '^[0-9a-f-]{36}\.jpg$');

-- =====================================================================
-- ADMINISTRADOR (haz esto UNA vez):
--  1) Authentication → Users → Add user (correo + contraseña, marca "Auto confirm").
--  2) Ejecuta, cambiando el correo:
--       insert into public.admins(user_id) select id from auth.users where email = 'TU_CORREO' on conflict do nothing;
--  3) En la web escribe 981423matteo981423 como nombre de buzón e inicia sesión con ese correo.
-- =====================================================================
