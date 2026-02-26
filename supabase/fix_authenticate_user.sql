-- ============================================
-- FIX: Corregir función authenticate_user
-- El error "column reference email is ambiguous" se debe a que
-- no especificamos la tabla en la cláusula WHERE
-- ============================================

CREATE OR REPLACE FUNCTION authenticate_user(p_email text, p_password text)
RETURNS TABLE (
  id uuid,
  email text,
  nombre_completo text,
  rol text,
  activo boolean,
  sucursal_id uuid,
  created_at timestamptz
) AS $$
DECLARE
  v_user usuarios%ROWTYPE;
BEGIN
  -- Especificar claramente que email viene de la tabla usuarios
  SELECT * INTO v_user
  FROM usuarios
  WHERE usuarios.email = p_email
    AND usuarios.activo = true;
  
  IF v_user IS NULL THEN
    RETURN;
  END IF;
  
  -- Verificar contraseña
  IF v_user.password_hash IS NULL OR NOT verify_password(p_password, v_user.password_hash) THEN
    RETURN;
  END IF;
  
  RETURN QUERY SELECT 
    v_user.id,
    v_user.email,
    v_user.nombre_completo,
    v_user.rol,
    v_user.activo,
    v_user.sucursal_id,
    v_user.created_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verificar que la función se creó correctamente
SELECT 
  proname as function_name,
  pg_get_function_arguments(oid) as arguments,
  pg_get_function_result(oid) as return_type
FROM pg_proc
WHERE proname = 'authenticate_user';

