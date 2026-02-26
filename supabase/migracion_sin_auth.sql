-- ============================================
-- Migración: Eliminar dependencia de auth.users
-- Usar solo tabla usuarios con contraseñas hasheadas
-- ============================================

-- 1. Agregar campo password_hash a usuarios
ALTER TABLE usuarios 
  ADD COLUMN IF NOT EXISTS password_hash text;

-- 2. Crear función para hashear contraseñas usando pgcrypto
CREATE OR REPLACE FUNCTION hash_password(password text)
RETURNS text AS $$
BEGIN
  RETURN crypt(password, gen_salt('bf', 10));
END;
$$ LANGUAGE plpgsql;

-- 3. Crear función para verificar contraseñas
CREATE OR REPLACE FUNCTION verify_password(password text, hash text)
RETURNS boolean AS $$
BEGIN
  RETURN hash = crypt(password, hash);
END;
$$ LANGUAGE plpgsql;

-- 4. Función para autenticar usuario (retorna el usuario si las credenciales son correctas)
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

-- 5. Actualizar políticas RLS para permitir autenticación
-- Permitir que cualquiera pueda llamar a authenticate_user (pero solo retorna datos si la contraseña es correcta)
GRANT EXECUTE ON FUNCTION authenticate_user(text, text) TO anon, authenticated;

-- 6. Crear función para actualizar contraseña (solo admins o el mismo usuario)
CREATE OR REPLACE FUNCTION update_user_password(
  p_user_id uuid,
  p_new_password text
)
RETURNS boolean AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  -- Verificar si el usuario actual es admin o es el mismo usuario
  SELECT EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = auth.uid()
    AND (rol = 'admin' OR id = p_user_id)
  ) INTO v_is_admin;
  
  IF NOT v_is_admin THEN
    RETURN false;
  END IF;
  
  -- Actualizar contraseña
  UPDATE usuarios
  SET password_hash = hash_password(p_new_password)
  WHERE id = p_user_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION update_user_password(uuid, text) TO authenticated;

-- 7. Comentarios
COMMENT ON FUNCTION hash_password IS 'Hashea una contraseña usando bcrypt';
COMMENT ON FUNCTION verify_password IS 'Verifica si una contraseña coincide con un hash';
COMMENT ON FUNCTION authenticate_user IS 'Autentica un usuario y retorna sus datos si las credenciales son correctas';
COMMENT ON FUNCTION update_user_password IS 'Actualiza la contraseña de un usuario (solo admins o el mismo usuario)';

