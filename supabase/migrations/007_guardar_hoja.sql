-- 007: guardar la Hoja de Negociación por partes (sin pisar lo que escribió otra persona)
-- y reflejar en columnas el estado de Cumplimiento y Facturación.

create or replace function public.fn_hoja_columnas() returns trigger
language plpgsql set search_path = public as $$
declare d jsonb := new.datos;
begin
  new.cump_estado := coalesce(nullif(d->>'_cump_estado',''), 'pendiente');
  new.cump_obs := nullif(d->>'_cump_obs','');
  new.cump_fecha := case when coalesce(d->>'_cump_fecha','') ~ '^\d{4}-\d{2}-\d{2}' then (d->>'_cump_fecha')::timestamptz end;
  new.fact_estado := coalesce(nullif(d->>'_fact_estado',''), 'pendiente');
  new.n_factura := nullif(d->>'n_factura','');
  new.chasis := case when length(coalesce(d->>'chasis','')) = 17 then d->>'chasis' end;
  new.motor := nullif(d->>'motor','');
  new.pagos := case when coalesce(d->>'_pagos','') like '[%' then (d->>'_pagos')::jsonb else '[]'::jsonb end;
  if tg_op = 'INSERT' or new.cump_estado is distinct from old.cump_estado then
    new.cump_por := case when new.cump_estado = 'pendiente' then null else auth.uid() end;
  end if;
  if tg_op = 'INSERT' or new.fact_estado is distinct from old.fact_estado then
    new.fact_por := case when new.fact_estado = 'facturado' then auth.uid() end;
    new.fact_fecha := case when new.fact_estado = 'facturado' then now() end;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.fn_hoja_columnas() from public, anon, authenticated;
drop trigger if exists hoja_columnas on public.hojas_negociacion;
create trigger hoja_columnas before insert or update on public.hojas_negociacion for each row execute function public.fn_hoja_columnas();

-- Se ejecuta con los permisos de quien llama (RLS aplica)
create or replace function public.guardar_hoja(op uuid, cambios jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare r jsonb;
begin
  update public.hojas_negociacion set datos = datos || cambios where oportunidad_id = op returning datos into r;
  if not found then
    insert into public.hojas_negociacion (oportunidad_id, datos) values (op, cambios) returning datos into r;
  end if;
  return r;
end $$;
revoke execute on function public.guardar_hoja(uuid, jsonb) from public, anon;
grant execute on function public.guardar_hoja(uuid, jsonb) to authenticated;
