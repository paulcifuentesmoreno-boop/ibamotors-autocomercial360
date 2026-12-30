revoke execute on function public.fn_asignar_asesor(), public.fn_auditoria(), public.fn_oportunidad_etapa(), public.fn_validar_descuento(), public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.puede_ver_asesor(uuid) from public, anon;
grant execute on function public.puede_ver_asesor(uuid) to authenticated;
