-- =====================================================================
-- POSTCARD · administración con CORREO + CONTRASEÑA
-- Ejecuta este archivo (SQL Editor → Run). Se puede repetir.
-- No usa cuentas de Supabase Auth: el correo y la contraseña (cifrada con bcrypt)
-- se guardan en la tabla app_settings y se comprueban en el servidor.
-- =====================================================================

alter table public.app_settings add column if not exists admin_email text;

drop function if exists public.admin_check(text);
drop function if exists public.admin_set_settings(text, jsonb);

create or replace function public.admin_check(p_email text, p_pass text) returns boolean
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

create or replace function public.admin_set_settings(p_email text, p_pass text, p jsonb) returns void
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

revoke all on function public.admin_check(text, text) from public;
revoke all on function public.admin_set_settings(text, text, jsonb) from public;
grant execute on function public.admin_check(text, text) to anon, authenticated;
grant execute on function public.admin_set_settings(text, text, jsonb) to anon, authenticated;

-- =====================================================================
-- CORREO DE ADMINISTRADOR (haz esto una vez, en una consulta aparte):
--   update public.app_settings set admin_email = 'tu@correo.com' where id = 1;
-- Si quieres cambiar también la contraseña:
--   update public.app_settings set admin_hash = extensions.crypt('NUEVA_CONTRASEÑA_LARGA', extensions.gen_salt('bf')) where id = 1;
-- =====================================================================
