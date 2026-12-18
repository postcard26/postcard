-- =====================================================================
-- POSTCARD · INSTALACIÓN COMPLETA DE SUPABASE (un solo archivo)
--
-- Cómo usarlo:
--   1) EDITA las dos líneas marcadas con ⬅ EDITA (tu correo y tu contraseña de administrador).
--   2) Pégalo ENTERO en Supabase → SQL Editor → Run.
--      (Si pregunta por "destructive operations", confirma: solo reemplaza funciones.)
--   3) Mira el resultado de la última consulta: debe decir "TODO OK".
--
-- Se puede ejecutar cuantas veces quieras: no borra buzones ni cartas.
-- Reemplaza todas las funciones por la versión correcta (elimina versiones viejas que
-- causaban conflictos) y deja la API recargada.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- 1) Limpieza de funciones antiguas (evita versiones duplicadas) ----------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as f
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('create_box','get_box','verify_owner','update_box_style','add_letter',
                        'list_letters_meta','get_letters','get_settings','admin_check',
                        'admin_set_settings','is_admin','link_device','my_boxes','device_owns',
                        '_hash','_dev_hash','_is_owner','_selftest')
  loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
end $$;
drop table if exists public.admins cascade;

-- 2) Tablas ------------------------------------------------------------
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
alter table public.app_settings add column if not exists admin_hash text;
alter table public.app_settings add column if not exists admin_email text;
insert into public.app_settings(id) values (1) on conflict do nothing;

create table if not exists public.device_boxes(
  device_hash text not null check (char_length(device_hash) = 64),
  box_slug text not null references public.boxes(slug) on delete cascade,
  label text not null default '' check (char_length(label) <= 80),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (device_hash, box_slug)
);
create index if not exists device_boxes_dev_idx on public.device_boxes(device_hash);

-- 3) RLS: activada y SIN políticas públicas = nadie accede directamente ----
alter table public.boxes enable row level security;
alter table public.letters enable row level security;
alter table public.app_settings enable row level security;
alter table public.device_boxes enable row level security;
revoke all on public.boxes, public.letters, public.app_settings, public.device_boxes from anon, authenticated;

-- 4) Funciones ------------------------------------------------------------
create function public._hash(k text) returns text
language sql immutable as $$ select encode(sha256(convert_to(k, 'utf8')), 'hex') $$;

create function public._dev_hash(p_device text) returns text
language sql immutable as $$
  select case when p_device ~ '^[0-9a-f]{64}$' then public._hash(p_device) end
$$;

create function public.verify_owner(p_slug text, p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.boxes where slug = p_slug and key_hash = public._hash(p_key))
$$;

create function public.device_owns(p_slug text, p_device text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.device_boxes d
                 where d.box_slug = p_slug and d.device_hash = public._dev_hash(p_device))
$$;

create function public._is_owner(p_slug text, p_key text, p_device text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.verify_owner(p_slug, p_key) or public.device_owns(p_slug, p_device)
$$;

create function public.create_box(p_name text, p_slug text, p_key text, p_style jsonb,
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

create function public.get_box(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', b.name, 'style', b.style, 'created_at', b.created_at,
         'count', (select count(*) from public.letters l where l.box_slug = b.slug))
  from public.boxes b where b.slug = p_slug
$$;

create function public.update_box_style(p_slug text, p_style jsonb,
                                        p_key text default null, p_device text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_style) > 4000 then raise exception 'estilo demasiado grande'; end if;
  if not public._is_owner(p_slug, p_key, p_device) then raise exception 'no autorizado'; end if;
  update public.boxes set style = p_style where slug = p_slug;
end $$;

-- Vincular un dispositivo a un buzón existente: exige la clave del buzón
create function public.link_device(p_slug text, p_key text, p_device text, p_label text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if public._dev_hash(p_device) is null then raise exception 'dispositivo invalido'; end if;
  if not public.verify_owner(p_slug, p_key) then raise exception 'no autorizado'; end if;
  insert into public.device_boxes(device_hash, box_slug, label)
  values (public._dev_hash(p_device), p_slug, left(coalesce(p_label, ''), 80))
  on conflict (device_hash, box_slug) do update set last_seen = now(), label = excluded.label;
end $$;

create function public.my_boxes(p_device text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'slug', b.slug, 'name', b.name, 'created_at', b.created_at,
           'count', (select count(*) from public.letters l where l.box_slug = b.slug)
         ) order by d.created_at), '[]'::jsonb)
  from public.device_boxes d join public.boxes b on b.slug = d.box_slug
  where d.device_hash = public._dev_hash(p_device)
$$;

create function public.add_letter(p_slug text, p_from text, p_body text, p_env jsonb, p_images text[]) returns uuid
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
create function public.list_letters_meta(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'env', env, 'created_at', created_at) order by created_at), '[]'::jsonb)
  from public.letters where box_slug = p_slug
$$;

-- Contenido completo: solo dueño (clave o dispositivo vinculado) y pasada la fecha de apertura
create function public.get_letters(p_slug text, p_key text default null, p_device text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public._is_owner(p_slug, p_key, p_device) then raise exception 'no autorizado'; end if;
  if now() < (select open_at from public.app_settings where id = 1) then raise exception 'locked'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from_name', from_name, 'body', body, 'env', env,
          'images', to_jsonb(images), 'created_at', created_at) order by created_at), '[]'::jsonb)
          from public.letters where box_slug = p_slug);
end $$;

create function public.get_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open_at', open_at,
    'open_local', to_char(open_at at time zone 'Europe/Madrid', 'YYYY-MM-DD"T"HH24:MI'),
    'theme_mode', theme_mode, 'special_day', special_day,
    'special_from', to_char(special_from, 'HH24:MI'), 'special_to', to_char(special_to, 'HH24:MI'),
    'server_now', now())
  from public.app_settings where id = 1
$$;

create function public.admin_check(p_email text, p_pass text) returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  select (admin_hash is not null and admin_email is not null and p_email is not null and p_pass is not null
          and lower(btrim(admin_email)) = lower(btrim(p_email))
          and admin_hash = extensions.crypt(p_pass, admin_hash))
    into ok from public.app_settings where id = 1;
  if not coalesce(ok, false) then perform pg_sleep(1); end if;
  return coalesce(ok, false);
end $$;

create function public.admin_set_settings(p_email text, p_pass text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_check(p_email, p_pass) then raise exception 'no autorizado'; end if;
  update public.app_settings set
    open_at = coalesce((nullif(p->>'open_local', '')::timestamp) at time zone 'Europe/Madrid', open_at),
    theme_mode = coalesce(nullif(p->>'theme_mode', ''), theme_mode),
    special_day = coalesce(nullif(p->>'special_day', ''), special_day),
    special_from = coalesce(nullif(p->>'special_from', '')::time, special_from),
    special_to = coalesce(nullif(p->>'special_to', '')::time, special_to),
    updated_at = now()
  where id = 1;
end $$;

-- 5) Permisos de ejecución --------------------------------------------------
revoke all on function public._hash(text), public._dev_hash(text), public._is_owner(text, text, text) from public, anon, authenticated;
revoke all on function public.verify_owner(text, text), public.device_owns(text, text),
  public.create_box(text, text, text, jsonb, text, text), public.get_box(text),
  public.update_box_style(text, jsonb, text, text), public.link_device(text, text, text, text),
  public.my_boxes(text), public.add_letter(text, text, text, jsonb, text[]),
  public.list_letters_meta(text), public.get_letters(text, text, text), public.get_settings(),
  public.admin_check(text, text), public.admin_set_settings(text, text, jsonb) from public;
grant execute on function public.verify_owner(text, text), public.device_owns(text, text),
  public.create_box(text, text, text, jsonb, text, text), public.get_box(text),
  public.update_box_style(text, jsonb, text, text), public.link_device(text, text, text, text),
  public.my_boxes(text), public.add_letter(text, text, text, jsonb, text[]),
  public.list_letters_meta(text), public.get_letters(text, text, text), public.get_settings(),
  public.admin_check(text, text), public.admin_set_settings(text, text, jsonb) to anon, authenticated;

-- 6) Storage: fotos de las cartas --------------------------------------------
-- Bucket público de lectura por URL; los anónimos solo pueden SUBIR .jpg con nombre uuid
-- (no pueden listar, sobrescribir ni borrar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letter-images', 'letter-images', true, 3145728, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

drop policy if exists "postcard subir imagenes" on storage.objects;
create policy "postcard subir imagenes" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'letter-images' and name ~ '^[0-9a-f-]{36}\.jpg$');

-- 7) ADMINISTRADOR ------------------------------------------------------------
do $$
declare
  v_email text := 'CAMBIA_ESTE_CORREO@ejemplo.com';   -- ⬅ EDITA: tu correo de administrador
  v_pass  text := 'CAMBIA_ESTA_CONTRASEÑA';           -- ⬅ EDITA: tu contraseña (larga)
begin
  if v_email <> 'CAMBIA_ESTE_CORREO@ejemplo.com' and v_pass <> 'CAMBIA_ESTA_CONTRASEÑA' then
    update public.app_settings
       set admin_email = lower(btrim(v_email)),
           admin_hash = extensions.crypt(v_pass, extensions.gen_salt('bf'))
     where id = 1;
  end if;
end $$;

-- 8) Recargar la API de Supabase ------------------------------------------------
notify pgrst, 'reload schema';

-- 9) Autocomprobación (crea un buzón de prueba, lo usa y lo borra) -----------------
create function public._selftest() returns text
language plpgsql security definer set search_path = public as $$
declare
  v_slug text := 'zz-selftest-0000';
  v_key text := '0123456789abcdef0123';
  v_dev text := repeat('ab', 32);
  v_other text := repeat('cd', 32);
  v jsonb;
  r text := '';
begin
  delete from public.boxes where slug = v_slug;
  perform public.create_box('Prueba', v_slug, v_key, '{}'::jsonb, v_dev, 'test');
  if not public.verify_owner(v_slug, v_key) then raise exception 'verify_owner no reconoce la clave'; end if;
  if public.verify_owner(v_slug, 'x' || v_key) then raise exception 'verify_owner acepta claves falsas'; end if;
  if not public.device_owns(v_slug, v_dev) then raise exception 'device_owns no reconoce el dispositivo'; end if;
  if public.device_owns(v_slug, v_other) then raise exception 'device_owns acepta dispositivos ajenos'; end if;
  perform public.add_letter(v_slug, 'Ana', 'Hola', jsonb_build_object('mat', 'mate'), '{}'::text[]);
  if jsonb_array_length(public.list_letters_meta(v_slug)) <> 1 then raise exception 'list_letters_meta'; end if;
  if (public.get_box(v_slug)->>'count')::int <> 1 then raise exception 'get_box'; end if;
  if jsonb_array_length(public.my_boxes(v_dev)) < 1 then raise exception 'my_boxes'; end if;
  perform public.update_box_style(v_slug, '{"a":1}'::jsonb, v_key, null);
  perform public.update_box_style(v_slug, '{"a":2}'::jsonb, null, v_dev);
  begin
    perform public.update_box_style(v_slug, '{}'::jsonb, 'mala', v_other);
    raise exception 'update_box_style acepta intrusos';
  exception when others then
    if sqlerrm like '%intrusos%' then raise; end if;
  end;
  begin
    v := public.get_letters(v_slug, v_key, null);
    r := r || 'cartas ya abiertas (fecha pasada). ';
  exception when others then
    if sqlerrm = 'locked' then r := r || 'cartas cerradas hasta la fecha (correcto). ';
    else raise; end if;
  end;
  perform public.get_settings();
  if public.admin_check('nadie@nada.com', 'nada') then raise exception 'admin_check acepta cualquier cosa'; end if;
  if not exists (select 1 from storage.buckets where id = 'letter-images') then raise exception 'falta el bucket letter-images'; end if;
  delete from public.boxes where slug = v_slug;
  r := r || case when (select admin_email is not null and admin_hash is not null from public.app_settings where id = 1)
                 then 'administrador configurado. '
                 else 'ATENCION: administrador SIN configurar (edita el correo y la contraseña del apartado 7 y vuelve a ejecutar). ' end;
  return 'TODO OK · ' || r;
exception when others then
  return 'FALLO: ' || sqlerrm;
end $$;
revoke all on function public._selftest() from public, anon, authenticated;

select public._selftest() as resultado;
