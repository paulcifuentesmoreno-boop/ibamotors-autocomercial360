-- Perfiles de back office aprobados por Paul (24-dic-2026). Va sola: ADD VALUE no puede usarse en la misma transacción.
alter type public.rol_usuario add value if not exists 'cumplimiento';
alter type public.rol_usuario add value if not exists 'facturacion';
