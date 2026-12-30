-- Auto Comercial 360 · Esquema MVP
-- Roles: cliente, asesor, supervisor, gerente, admin

create extension if not exists pgcrypto;

-- ===== Catálogos base =====
create table public.sucursales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  ciudad text not null,
  direccion text,
  telefono text,
  whatsapp text,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.marcas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  logo_url text,
  activa boolean not null default true
);

create type public.categoria_vehiculo as enum ('auto','suv','camioneta','camion');
create type public.condicion_vehiculo as enum ('nuevo','usado');
create type public.disponibilidad as enum ('disponible','bajo_pedido','reservado','vendido');

create table public.modelos (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid not null references public.marcas(id),
  nombre text not null,
  categoria public.categoria_vehiculo not null,
  unique (marca_id, nombre)
);

create table public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references public.modelos(id),
  sucursal_id uuid references public.sucursales(id),
  version text not null,
  anio int not null check (anio between 1980 and 2100),
  condicion public.condicion_vehiculo not null default 'nuevo',
  precio numeric(12,2) not null check (precio >= 0),
  precio_promocion numeric(12,2) check (precio_promocion >= 0),
  disponibilidad public.disponibilidad not null default 'disponible',
  stock int not null default 1 check (stock >= 0),
  kilometraje int check (kilometraje >= 0),
  color text,
  motor text, potencia text, transmision text, traccion text, combustible text,
  pasajeros int, capacidad_carga text,
  descripcion text,
  beneficios text[] default '{}',
  ficha_tecnica jsonb not null default '{}',
  imagenes text[] not null default '{}',
  destacado boolean not null default false,
  es_ejemplo boolean not null default false, -- datos de demostración, NO inventario real
  publicado boolean not null default true,
  vistas int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accesorios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  precio numeric(12,2) not null default 0,
  activo boolean not null default true
);

create table public.promociones (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  imagen_url text,
  vehiculo_id uuid references public.vehiculos(id) on delete set null,
  inicio date not null default current_date,
  fin date,
  activa boolean not null default true
);

create table public.parametros_financieros (
  id int primary key default 1 check (id = 1),
  tasa_anual numeric(6,3) not null default 15.5,
  plazos int[] not null default '{12,24,36,48,60,72}',
  entrada_minima_pct numeric(5,2) not null default 20,
  seguro_anual_pct numeric(5,2) not null default 3.5,
  gastos_matricula numeric(12,2) not null default 0,
  descuento_max_asesor_pct numeric(5,2) not null default 3,
  descuento_max_supervisor_pct numeric(5,2) not null default 7,
  validez_cotizacion_dias int not null default 15,
  whatsapp_comercial text,
  updated_at timestamptz not null default now()
);
insert into public.parametros_financieros (id) values (1);

-- ===== Usuarios y roles =====
create type public.rol_usuario as enum ('cliente','asesor','supervisor','gerente','admin');

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  email text,
  telefono text,
  rol public.rol_usuario not null default 'cliente',
  sucursal_id uuid references public.sucursales(id),
  supervisor_id uuid references public.perfiles(id),
  activo boolean not null default true,
  meta_mensual numeric(12,2) default 0,
  created_at timestamptz not null default now()
);

create or replace function public.mi_rol() returns public.rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid() and activo
$$;

create or replace function public.es_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() in ('asesor','supervisor','gerente','admin'), false)
$$;

create or replace function public.es_gerencia() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() in ('gerente','admin'), false)
$$;

-- Perfil automático al registrarse
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', ''), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Clientes y oportunidades =====
create type public.etapa_oportunidad as enum
  ('nuevo','contactado','interesado','cotizado','negociacion','financiamiento','reservado','ganado','seguimiento_futuro','perdido');
create type public.motivo_perdida as enum
  ('precio','financiamiento','disponibilidad','competencia','decision_personal','otro');

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  nombres text not null,
  apellidos text not null default '',
  identificacion text,
  telefono text not null,
  email text,
  ciudad text,
  tipo_vehiculo_interes public.categoria_vehiculo,
  presupuesto numeric(12,2),
  forma_pago text check (forma_pago in ('contado','credito')),
  plazo_compra text,
  acepta_tratamiento_datos boolean not null default false,
  acepta_marketing boolean not null default false,
  preferencia_contacto text[] default '{}',
  origen text default 'web',
  asesor_id uuid references public.perfiles(id),
  sucursal_id uuid references public.sucursales(id),
  puntaje_intencion int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (acepta_tratamiento_datos)
);
create unique index clientes_identificacion_uq on public.clientes(identificacion) where identificacion is not null;
create index clientes_telefono_idx on public.clientes(telefono);

create table public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  vehiculo_id uuid references public.vehiculos(id) on delete set null,
  asesor_id uuid references public.perfiles(id),
  sucursal_id uuid references public.sucursales(id),
  etapa public.etapa_oportunidad not null default 'nuevo',
  tipo_solicitud text not null default 'informacion', -- informacion, prueba_manejo, visita, credito, cotizacion
  valor_estimado numeric(12,2),
  valor_venta numeric(12,2),
  motivo_perdida public.motivo_perdida,
  detalle_perdida text,
  fecha_recontacto date,
  proxima_actividad timestamptz,
  mensaje text,
  cerrada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index oport_etapa_idx on public.oportunidades(etapa);
create index oport_asesor_idx on public.oportunidades(asesor_id);

create table public.interacciones (
  id uuid primary key default gen_random_uuid(),
  oportunidad_id uuid references public.oportunidades(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  usuario_id uuid references public.perfiles(id),
  tipo text not null check (tipo in ('llamada','reunion','mensaje','correo','whatsapp','nota','cambio_etapa','sistema')),
  detalle text not null,
  created_at timestamptz not null default now()
);

create table public.actividades (
  id uuid primary key default gen_random_uuid(),
  oportunidad_id uuid references public.oportunidades(id) on delete cascade,
  cliente_id uuid references public.clientes(id) on delete cascade,
  asesor_id uuid references public.perfiles(id),
  sucursal_id uuid references public.sucursales(id),
  tipo text not null check (tipo in ('prueba_manejo','visita','reunion','videollamada','seguimiento','llamada')),
  titulo text not null,
  inicio timestamptz not null,
  fin timestamptz,
  estado text not null default 'programada' check (estado in ('programada','completada','cancelada','reprogramada','no_asistio')),
  notas text,
  recordatorio_enviado boolean not null default false,
  created_at timestamptz not null default now()
);
create index actividades_inicio_idx on public.actividades(inicio);

create table public.vistas_vehiculo (
  id bigint generated always as identity primary key,
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  cliente_id uuid references public.clientes(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ===== Cotizaciones =====
create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  oportunidad_id uuid references public.oportunidades(id) on delete set null,
  cliente_id uuid not null references public.clientes(id),
  vehiculo_id uuid not null references public.vehiculos(id),
  asesor_id uuid references public.perfiles(id),
  precio_base numeric(12,2) not null,
  accesorios jsonb not null default '[]',
  descuento_pct numeric(5,2) not null default 0,
  descuento_aprobado_por uuid references public.perfiles(id),
  seguro numeric(12,2) not null default 0,
  gastos_adicionales numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  forma_pago text not null default 'credito',
  entrada numeric(12,2) not null default 0,
  plazo_meses int,
  tasa_anual numeric(6,3),
  cuota_mensual numeric(12,2),
  condiciones text,
  estado text not null default 'emitida' check (estado in ('borrador','emitida','enviada','aceptada','rechazada','vencida')),
  valida_hasta date not null default (current_date + 15),
  created_at timestamptz not null default now()
);

-- ===== Postventa =====
create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  oportunidad_id uuid references public.oportunidades(id),
  cliente_id uuid not null references public.clientes(id),
  vehiculo_id uuid references public.vehiculos(id),
  asesor_id uuid references public.perfiles(id),
  sucursal_id uuid references public.sucursales(id),
  valor numeric(12,2) not null,
  vin text,
  placa text,
  fecha_venta date not null default current_date,
  fecha_entrega date,
  garantia_hasta date,
  proximo_mantenimiento date,
  created_at timestamptz not null default now()
);

create table public.encuestas (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas(id) on delete cascade,
  puntaje int check (puntaje between 0 and 10),
  comentario text,
  created_at timestamptz not null default now()
);

create table public.solicitudes_servicio (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid references public.ventas(id),
  cliente_id uuid references public.clientes(id),
  tipo text not null default 'mantenimiento',
  detalle text,
  fecha_preferida date,
  estado text not null default 'pendiente',
  created_at timestamptz not null default now()
);

create table public.campanas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null check (tipo in ('recuperacion','fidelizacion','promocion')),
  segmento jsonb not null default '{}',
  mensaje text not null,
  canal text not null default 'whatsapp',
  estado text not null default 'borrador',
  creada_por uuid references public.perfiles(id),
  created_at timestamptz not null default now()
);

create table public.favoritos (
  user_id uuid not null references auth.users(id) on delete cascade,
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  primary key (user_id, vehiculo_id)
);

-- ===== Auditoría =====
create table public.auditoria (
  id bigint generated always as identity primary key,
  tabla text not null,
  registro_id text,
  accion text not null,
  usuario_id uuid,
  datos_antes jsonb,
  datos_despues jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.fn_auditoria() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.auditoria (tabla, registro_id, accion, usuario_id, datos_antes, datos_despues)
  values (tg_table_name,
          (case when tg_op='DELETE' then old.id else new.id end)::text,
          tg_op, auth.uid(),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['vehiculos','clientes','oportunidades','cotizaciones','ventas','perfiles','promociones','sucursales','marcas','modelos','campanas'] loop
    execute format('create trigger aud_%1$s after insert or update or delete on public.%1$s for each row execute function public.fn_auditoria()', t);
  end loop;
end $$;
create trigger aud_parametros after update on public.parametros_financieros
  for each row execute function public.fn_auditoria();

-- ===== Reglas de negocio =====
-- Historial automático al cambiar de etapa + cierre
create or replace function public.fn_oportunidad_etapa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.etapa is distinct from old.etapa then
    if new.etapa = 'perdido' and new.motivo_perdida is null then
      raise exception 'Debe registrar el motivo de pérdida';
    end if;
    if new.etapa in ('ganado','perdido') then new.cerrada_at := now(); else new.cerrada_at := null; end if;
    insert into public.interacciones (oportunidad_id, cliente_id, usuario_id, tipo, detalle)
    values (new.id, new.cliente_id, auth.uid(), 'cambio_etapa', old.etapa::text || ' → ' || new.etapa::text);
  end if;
  return new;
end $$;
create trigger trg_oport_etapa before update on public.oportunidades
  for each row execute function public.fn_oportunidad_etapa();

-- Asignación automática: asesor activo de la sucursal con menos oportunidades abiertas
create or replace function public.fn_asignar_asesor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.asesor_id is null then
    select p.id into new.asesor_id
    from public.perfiles p
    left join public.oportunidades o on o.asesor_id = p.id and o.etapa not in ('ganado','perdido')
    where p.rol = 'asesor' and p.activo
      and (new.sucursal_id is null or p.sucursal_id = new.sucursal_id or p.sucursal_id is null)
    group by p.id order by count(o.id), random() limit 1;
  end if;
  return new;
end $$;
create trigger trg_asignar_asesor before insert on public.oportunidades
  for each row execute function public.fn_asignar_asesor();

-- Descuentos según rol
create or replace function public.fn_validar_descuento() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.parametros_financieros; r public.rol_usuario;
begin
  select * into p from public.parametros_financieros where id = 1;
  r := public.mi_rol();
  if r = 'asesor' and new.descuento_pct > p.descuento_max_asesor_pct then
    raise exception 'Descuento supera el máximo permitido para asesor: % por ciento', p.descuento_max_asesor_pct;
  elsif r = 'supervisor' and new.descuento_pct > p.descuento_max_supervisor_pct then
    raise exception 'Descuento supera el máximo permitido para supervisor: % por ciento', p.descuento_max_supervisor_pct;
  end if;
  if new.descuento_pct > 0 and r in ('supervisor','gerente','admin') then new.descuento_aprobado_por := auth.uid(); end if;
  return new;
end $$;
create trigger trg_validar_descuento before insert or update of descuento_pct on public.cotizaciones
  for each row execute function public.fn_validar_descuento();

-- Formulario público: crea/actualiza cliente + oportunidad (+ actividad) en una sola llamada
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
      tipo_vehiculo_interes, presupuesto, forma_pago, plazo_compra, acepta_tratamiento_datos, acepta_marketing, preferencia_contacto, origen)
    values (auth.uid(), p->>'nombres', coalesce(p->>'apellidos',''), nullif(p->>'identificacion',''), p->>'telefono', nullif(p->>'email',''),
      nullif(p->>'ciudad',''), nullif(p->>'tipo_vehiculo_interes','')::public.categoria_vehiculo, nullif(p->>'presupuesto','')::numeric,
      nullif(p->>'forma_pago',''), nullif(p->>'plazo_compra',''), true, coalesce((p->>'acepta_marketing')::boolean,false),
      coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p->'preferencia_contacto') = 'array' then p->'preferencia_contacto' else '[]'::jsonb end)), '{}'),
      coalesce(nullif(p->>'origen',''), 'web'))
    returning id into c_id;
  else
    update public.clientes set email = coalesce(nullif(p->>'email',''), email), ciudad = coalesce(nullif(p->>'ciudad',''), ciudad),
      presupuesto = coalesce(nullif(p->>'presupuesto','')::numeric, presupuesto),
      acepta_marketing = coalesce((p->>'acepta_marketing')::boolean, acepta_marketing), updated_at = now()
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
  values (o_id, c_id, 'sistema', 'Solicitud web: ' || coalesce(p->>'tipo_solicitud','informacion'));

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
grant execute on function public.registrar_solicitud(jsonb) to anon, authenticated;

create or replace function public.registrar_vista(v uuid) returns void
language sql security definer set search_path = public as $$
  update public.vehiculos set vistas = vistas + 1 where id = v;
  insert into public.vistas_vehiculo (vehiculo_id) values (v);
$$;
grant execute on function public.registrar_vista(uuid) to anon, authenticated;

-- ===== Seguridad (RLS) =====
alter table public.sucursales enable row level security;
alter table public.marcas enable row level security;
alter table public.modelos enable row level security;
alter table public.vehiculos enable row level security;
alter table public.accesorios enable row level security;
alter table public.promociones enable row level security;
alter table public.parametros_financieros enable row level security;
alter table public.perfiles enable row level security;
alter table public.clientes enable row level security;
alter table public.oportunidades enable row level security;
alter table public.interacciones enable row level security;
alter table public.actividades enable row level security;
alter table public.vistas_vehiculo enable row level security;
alter table public.cotizaciones enable row level security;
alter table public.ventas enable row level security;
alter table public.encuestas enable row level security;
alter table public.solicitudes_servicio enable row level security;
alter table public.campanas enable row level security;
alter table public.favoritos enable row level security;
alter table public.auditoria enable row level security;

-- Lectura pública del catálogo
create policy pub_read on public.sucursales for select using (activa or public.es_staff());
create policy pub_read on public.marcas for select using (true);
create policy pub_read on public.modelos for select using (true);
create policy pub_read on public.vehiculos for select using (publicado or public.es_staff());
create policy pub_read on public.accesorios for select using (true);
create policy pub_read on public.promociones for select using (activa or public.es_staff());
create policy pub_read on public.parametros_financieros for select using (true);

-- Administración del catálogo: gerente/admin
create policy adm_all on public.sucursales for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_all on public.marcas for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_all on public.modelos for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_all on public.vehiculos for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_all on public.accesorios for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_all on public.promociones for all using (public.es_gerencia()) with check (public.es_gerencia());
create policy adm_upd on public.parametros_financieros for update using (public.mi_rol() = 'admin');

-- Perfiles
create policy own_read on public.perfiles for select using (id = auth.uid() or public.es_staff());
create policy own_upd on public.perfiles for update using (id = auth.uid()) with check (id = auth.uid() and rol = public.mi_rol());
create policy adm_all on public.perfiles for all using (public.mi_rol() = 'admin') with check (public.mi_rol() = 'admin');

-- Visibilidad por rol: asesor = suyos; supervisor = su equipo; gerente/admin = todo
create or replace function public.puede_ver_asesor(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.mi_rol()
    when 'admin' then true when 'gerente' then true
    when 'supervisor' then a is null or a = auth.uid() or exists (select 1 from public.perfiles where id = a and supervisor_id = auth.uid())
    when 'asesor' then a = auth.uid()
    else false end
$$;

create policy staff_rw on public.clientes for all using (public.puede_ver_asesor(asesor_id) or (public.es_staff() and asesor_id is null) or user_id = auth.uid())
  with check (public.es_staff() or user_id = auth.uid());
create policy staff_rw on public.oportunidades for all using (public.puede_ver_asesor(asesor_id)) with check (public.es_staff());
create policy staff_rw on public.actividades for all using (public.puede_ver_asesor(asesor_id)) with check (public.es_staff());
create policy staff_rw on public.cotizaciones for all using (public.puede_ver_asesor(asesor_id)) with check (public.es_staff());
create policy staff_rw on public.ventas for all using (public.puede_ver_asesor(asesor_id)) with check (public.es_staff());
create policy staff_rw on public.interacciones for all
  using (public.es_staff() and exists (select 1 from public.clientes c where c.id = cliente_id and (public.puede_ver_asesor(c.asesor_id) or c.asesor_id is null)))
  with check (public.es_staff());
create policy staff_rw on public.encuestas for all using (public.es_staff()) with check (public.es_staff());
create policy staff_rw on public.solicitudes_servicio for all using (public.es_staff()) with check (public.es_staff());
create policy staff_rw on public.campanas for all using (public.mi_rol() in ('supervisor','gerente','admin')) with check (public.mi_rol() in ('supervisor','gerente','admin'));
create policy staff_read on public.vistas_vehiculo for select using (public.es_staff());
create policy own_rw on public.favoritos for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy adm_read on public.auditoria for select using (public.es_gerencia());

-- Storage: bucket público para imágenes de vehículos
insert into storage.buckets (id, name, public) values ('vehiculos','vehiculos', true) on conflict do nothing;
create policy veh_img_read on storage.objects for select using (bucket_id = 'vehiculos');
create policy veh_img_write on storage.objects for insert with check (bucket_id = 'vehiculos' and public.es_gerencia());
create policy veh_img_del on storage.objects for delete using (bucket_id = 'vehiculos' and public.es_gerencia());
