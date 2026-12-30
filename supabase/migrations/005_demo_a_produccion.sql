-- Lleva a la base real lo aprobado en la vista previa (dic-2026):
-- back office (Cumplimiento/Facturación), usuario de ingreso, ubicación con códigos INEC,
-- Hoja de Negociación, conversaciones del agente de leads y configuración (prompt).

-- 1) Perfiles
alter table public.perfiles add column if not exists usuario text unique;
alter table public.perfiles add column if not exists debe_cambiar boolean not null default true;

create or replace function public.es_backoffice() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() in ('cumplimiento','facturacion'), false)
$$;
create or replace function public.op_en_cierre(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.oportunidades where id = o and etapa in ('negociacion','financiamiento','reservado','ganado'))
$$;
revoke execute on function public.es_backoffice(), public.op_en_cierre(uuid) from public, anon;
grant execute on function public.es_backoffice(), public.op_en_cierre(uuid) to authenticated;

-- 2) Ubicación del cliente (códigos INEC; el RESU de la UAFE usa cantón de 4 dígitos)
alter table public.clientes
  add column if not exists provincia text, add column if not exists provincia_cod text check (provincia_cod ~ '^[0-9]{2}$'),
  add column if not exists canton text, add column if not exists canton_cod text check (canton_cod ~ '^[0-9]{4}$'),
  add column if not exists parroquia text, add column if not exists parroquia_cod text check (parroquia_cod ~ '^[0-9]{6}$'),
  add column if not exists sector text, add column if not exists calle_principal text, add column if not exists numero_casa text,
  add column if not exists calle_secundaria text, add column if not exists referencia text;

create or replace function public.registrar_solicitud(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c_id uuid; o_id uuid; v_suc uuid;
begin
  if coalesce((p->>'acepta_tratamiento_datos')::boolean, false) = false then
    raise exception 'Debe autorizar el tratamiento de datos personales';
  end if;
  if coalesce(p->>'nombres','') = '' or coalesce(p->>'telefono','') = '' then
    raise exception 'Nombres y teléfono son obligatorios';
  end if;
  select id into c_id from public.clientes
   where (nullif(p->>'identificacion','') is not null and identificacion = p->>'identificacion')
      or telefono = p->>'telefono' limit 1;
  if c_id is null then
    insert into public.clientes (user_id, nombres, apellidos, identificacion, telefono, email, ciudad,
      tipo_vehiculo_interes, presupuesto, forma_pago, plazo_compra, acepta_tratamiento_datos, acepta_marketing, preferencia_contacto, origen,
      provincia, provincia_cod, canton, canton_cod, parroquia, parroquia_cod, sector, calle_principal, numero_casa, calle_secundaria, referencia)
    values (auth.uid(), p->>'nombres', coalesce(p->>'apellidos',''), nullif(p->>'identificacion',''), p->>'telefono', nullif(p->>'email',''),
      nullif(p->>'ciudad',''), nullif(p->>'tipo_vehiculo_interes','')::public.categoria_vehiculo, nullif(p->>'presupuesto','')::numeric,
      nullif(p->>'forma_pago',''), nullif(p->>'plazo_compra',''), true, coalesce((p->>'acepta_marketing')::boolean,false),
      coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p->'preferencia_contacto') = 'array' then p->'preferencia_contacto' else '[]'::jsonb end)), '{}'),
      coalesce(nullif(p->>'origen',''), 'web'),
      nullif(p->>'provincia',''), nullif(p->>'provincia_cod',''), nullif(p->>'canton',''), nullif(p->>'canton_cod',''), nullif(p->>'parroquia',''), nullif(p->>'parroquia_cod',''),
      nullif(p->>'sector',''), nullif(p->>'calle_principal',''), nullif(p->>'numero_casa',''), nullif(p->>'calle_secundaria',''), nullif(p->>'referencia',''))
    returning id into c_id;
  else
    update public.clientes set email = coalesce(nullif(p->>'email',''), email), ciudad = coalesce(nullif(p->>'ciudad',''), ciudad),
      presupuesto = coalesce(nullif(p->>'presupuesto','')::numeric, presupuesto),
      acepta_marketing = coalesce((p->>'acepta_marketing')::boolean, acepta_marketing),
      parroquia_cod = coalesce(parroquia_cod, nullif(p->>'parroquia_cod','')), parroquia = coalesce(parroquia, nullif(p->>'parroquia','')),
      canton_cod = coalesce(canton_cod, nullif(p->>'canton_cod','')), canton = coalesce(canton, nullif(p->>'canton','')),
      provincia_cod = coalesce(provincia_cod, nullif(p->>'provincia_cod','')), provincia = coalesce(provincia, nullif(p->>'provincia','')),
      calle_principal = coalesce(calle_principal, nullif(p->>'calle_principal','')), updated_at = now()
    where id = c_id;
  end if;

  select sucursal_id into v_suc from public.vehiculos where id = nullif(p->>'vehiculo_id','')::uuid;

  insert into public.oportunidades (cliente_id, vehiculo_id, sucursal_id, tipo_solicitud, mensaje, valor_estimado)
  values (c_id, nullif(p->>'vehiculo_id','')::uuid, coalesce(v_suc, nullif(p->>'sucursal_id','')::uuid),
          coalesce(p->>'tipo_solicitud','informacion'), nullif(p->>'mensaje',''),
          (select coalesce(precio_promocion, precio) from public.vehiculos where id = nullif(p->>'vehiculo_id','')::uuid))
  returning id into o_id;

  update public.clientes set asesor_id = coalesce(asesor_id, (select asesor_id from public.oportunidades where id = o_id)) where id = c_id;

  insert into public.interacciones (oportunidad_id, cliente_id, tipo, detalle)
  values (o_id, c_id, 'sistema', 'Solicitud ' || coalesce(nullif(p->>'origen',''),'web') || ': ' || coalesce(p->>'tipo_solicitud','informacion'));

  if nullif(p->>'fecha_actividad','') is not null then
    insert into public.actividades (oportunidad_id, cliente_id, asesor_id, sucursal_id, tipo, titulo, inicio)
    select o_id, c_id, o.asesor_id, o.sucursal_id,
           case p->>'tipo_solicitud' when 'prueba_manejo' then 'prueba_manejo' else 'visita' end,
           case p->>'tipo_solicitud' when 'prueba_manejo' then 'Prueba de manejo' else 'Visita al concesionario' end,
           (p->>'fecha_actividad')::timestamptz
    from public.oportunidades o where o.id = o_id;
    update public.oportunidades set proxima_actividad = (p->>'fecha_actividad')::timestamptz where id = o_id;
  end if;
  return o_id;
end $$;

-- 3) Back office: solo ventas en cierre
create policy bo_read on public.oportunidades for select using (public.es_backoffice() and etapa in ('negociacion','financiamiento','reservado','ganado'));
create policy fact_upd on public.oportunidades for update using (public.mi_rol() = 'facturacion' and etapa in ('negociacion','financiamiento','reservado','ganado')) with check (public.mi_rol() = 'facturacion');
create policy bo_read on public.clientes for select using (public.es_backoffice() and exists (select 1 from public.oportunidades o where o.cliente_id = clientes.id and o.etapa in ('negociacion','financiamiento','reservado','ganado')));
create policy bo_read on public.cotizaciones for select using (public.es_backoffice() and public.op_en_cierre(oportunidad_id));
create policy bo_read on public.ventas for select using (public.es_backoffice());
create policy fact_ins on public.ventas for insert with check (public.mi_rol() = 'facturacion' and public.op_en_cierre(oportunidad_id));
create policy bo_notas on public.interacciones for select using (public.es_backoffice() and tipo = 'nota' and public.op_en_cierre(oportunidad_id));
create policy bo_notas_ins on public.interacciones for insert with check (public.es_backoffice() and tipo = 'nota' and usuario_id = auth.uid());

-- 4) Hoja de Negociación (reemplaza el Excel "Formato Generador")
create table if not exists public.hojas_negociacion (
  id uuid not null default gen_random_uuid() unique,
  oportunidad_id uuid primary key references public.oportunidades(id) on delete cascade,
  datos jsonb not null default '{}',
  cump_estado text not null default 'pendiente' check (cump_estado in ('pendiente','aprobado','observado')),
  cump_obs text, cump_por uuid references public.perfiles(id), cump_fecha timestamptz,
  fact_estado text not null default 'pendiente' check (fact_estado in ('pendiente','facturado')),
  n_factura text, chasis text check (chasis is null or length(chasis) = 17), motor text,
  pagos jsonb not null default '[]', fact_por uuid references public.perfiles(id), fact_fecha timestamptz,
  generado_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.hojas_negociacion enable row level security;
create policy com_rw on public.hojas_negociacion for all
  using (public.es_staff() and exists (select 1 from public.oportunidades o where o.id = oportunidad_id and public.puede_ver_asesor(o.asesor_id)))
  with check (public.es_staff() and exists (select 1 from public.oportunidades o where o.id = oportunidad_id and public.puede_ver_asesor(o.asesor_id)));
create policy bo_read on public.hojas_negociacion for select using (public.es_backoffice() and public.op_en_cierre(oportunidad_id));
create policy cump_upd on public.hojas_negociacion for update using (public.mi_rol() = 'cumplimiento' and public.op_en_cierre(oportunidad_id)) with check (public.mi_rol() = 'cumplimiento');
create policy fact_upd on public.hojas_negociacion for update using (public.mi_rol() = 'facturacion' and cump_estado = 'aprobado') with check (public.mi_rol() = 'facturacion' and cump_estado = 'aprobado');
create trigger aud_hojas after insert or update or delete on public.hojas_negociacion for each row execute function public.fn_auditoria();

-- 5) Conversaciones del agente de leads 24/7 (WhatsApp / chat web). Solo el servidor (service role) escribe.
create table if not exists public.conversaciones_leads (
  id uuid primary key default gen_random_uuid(),
  canal text not null default 'whatsapp' check (canal in ('whatsapp','web','facebook','instagram')),
  contacto text not null,
  mensajes jsonb not null default '[]',
  estado text not null default 'abierta' check (estado in ('abierta','calificada','derivada_humano','cerrada','sin_autorizacion')),
  autoriza_datos boolean, autoriza_fecha timestamptz,
  resumen jsonb, cliente_id uuid references public.clientes(id) on delete set null,
  oportunidad_id uuid references public.oportunidades(id) on delete set null,
  ultimo_mensaje_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists conv_contacto_idx on public.conversaciones_leads(canal, contacto);
alter table public.conversaciones_leads enable row level security;
create policy staff_read on public.conversaciones_leads for select using (
  public.mi_rol() in ('supervisor','gerente','admin')
  or (public.mi_rol() = 'asesor' and exists (select 1 from public.clientes c where c.id = cliente_id and c.asesor_id = auth.uid())));

-- 6) Configuración (prompt del asistente de leads, etc.)
create table if not exists public.configuracion (
  clave text primary key, valor text not null, actualizado_por uuid references public.perfiles(id), updated_at timestamptz not null default now()
);
alter table public.configuracion enable row level security;
create policy staff_read on public.configuracion for select using (public.es_staff());
create policy jefes_rw on public.configuracion for all using (public.mi_rol() in ('supervisor','gerente','admin')) with check (public.mi_rol() in ('supervisor','gerente','admin'));
