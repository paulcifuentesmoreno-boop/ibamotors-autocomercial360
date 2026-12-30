-- 006: un usuario puede tener perfiles adicionales (p. ej. Cumplimiento + Facturación),
-- el back office ve los nombres del equipo, ingreso por usuario y protección de campos del perfil.

alter table public.perfiles add column if not exists roles_extra public.rol_usuario[] not null default '{}';

create or replace function public.tiene_rol(r public.rol_usuario) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo and (rol = r or r = any(roles_extra)))
$$;
create or replace function public.es_backoffice() returns boolean
language sql stable security definer set search_path = public as $$
  select public.tiene_rol('cumplimiento') or public.tiene_rol('facturacion')
$$;
revoke execute on function public.tiene_rol(public.rol_usuario) from public, anon;
grant execute on function public.tiene_rol(public.rol_usuario) to authenticated;

-- Políticas de back office con perfiles adicionales
drop policy if exists fact_upd on public.oportunidades;
create policy fact_upd on public.oportunidades for update
  using (public.tiene_rol('facturacion') and etapa in ('negociacion','financiamiento','reservado','ganado'))
  with check (public.tiene_rol('facturacion'));
drop policy if exists fact_ins on public.ventas;
create policy fact_ins on public.ventas for insert with check (public.tiene_rol('facturacion') and public.op_en_cierre(oportunidad_id));
drop policy if exists cump_upd on public.hojas_negociacion;
create policy cump_upd on public.hojas_negociacion for update
  using (public.tiene_rol('cumplimiento') and public.op_en_cierre(oportunidad_id)) with check (public.tiene_rol('cumplimiento'));
drop policy if exists fact_upd on public.hojas_negociacion;
create policy fact_upd on public.hojas_negociacion for update
  using (public.tiene_rol('facturacion') and cump_estado = 'aprobado') with check (public.tiene_rol('facturacion') and cump_estado = 'aprobado');

-- El back office ve los nombres del equipo (asesor de cada venta)
create policy bo_read on public.perfiles for select using (public.es_backoffice());

-- Un usuario solo puede cambiar sus datos básicos y debe_cambiar; rol, perfiles, estado y usuario los cambia el administrador
create or replace function public.fn_proteger_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.mi_rol()::text, '') <> 'admin' and auth.uid() is not null then
    if new.rol is distinct from old.rol or new.roles_extra is distinct from old.roles_extra or new.activo is distinct from old.activo
       or new.usuario is distinct from old.usuario or new.email is distinct from old.email or new.supervisor_id is distinct from old.supervisor_id
       or new.meta_mensual is distinct from old.meta_mensual or new.sucursal_id is distinct from old.sucursal_id then
      raise exception 'Solo el administrador puede cambiar estos datos del perfil';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.fn_proteger_perfil() from public, anon, authenticated;
drop trigger if exists proteger_perfil on public.perfiles;
create trigger proteger_perfil before update on public.perfiles for each row execute function public.fn_proteger_perfil();

-- Ingreso con usuario (p. ej. "pcifuentes"): devuelve el correo para iniciar sesión
create or replace function public.correo_de_usuario(u text) returns text
language sql stable security definer set search_path = public as $$
  select email from public.perfiles where lower(usuario) = lower(trim(u)) and activo limit 1
$$;
revoke execute on function public.correo_de_usuario(text) from public;
grant execute on function public.correo_de_usuario(text) to anon, authenticated;
