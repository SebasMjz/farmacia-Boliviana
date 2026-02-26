-- ============================================
-- FIX COMPLETO: Corregir políticas RLS de usuarios para autenticación manual
-- Como no usamos auth.uid(), necesitamos funciones SECURITY DEFINER
-- ============================================

-- 1. Eliminar TODAS las políticas existentes de usuarios
DO $$ 
DECLARE
  r RECORD;
BEGIN
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'usuarios') LOOP
    EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON usuarios';
  END LOOP;
END $$;

-- 2. Crear función para insertar usuarios (SECURITY DEFINER para bypass RLS)
CREATE OR REPLACE FUNCTION crear_usuario(
  p_email text,
  p_nombre_completo text,
  p_rol text,
  p_password text,
  p_sucursal_id uuid DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_user_id uuid;
  v_password_hash text;
BEGIN
  -- Hashear la contraseña
  v_password_hash := hash_password(p_password);
  
  -- Insertar el usuario
  INSERT INTO usuarios (
    email,
    nombre_completo,
    rol,
    activo,
    password_hash,
    sucursal_id
  ) VALUES (
    p_email,
    p_nombre_completo,
    p_rol::text,
    true,
    v_password_hash,
    p_sucursal_id
  ) RETURNING id INTO v_user_id;
  
  RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Crear función para actualizar usuarios
CREATE OR REPLACE FUNCTION actualizar_usuario(
  p_user_id uuid,
  p_email text DEFAULT NULL,
  p_nombre_completo text DEFAULT NULL,
  p_rol text DEFAULT NULL,
  p_activo boolean DEFAULT NULL,
  p_password text DEFAULT NULL,
  p_sucursal_id uuid DEFAULT NULL
)
RETURNS boolean AS $$
DECLARE
  v_password_hash text;
BEGIN
  -- Si se proporciona una nueva contraseña, hashearla
  IF p_password IS NOT NULL THEN
    v_password_hash := hash_password(p_password);
  END IF;
  
  -- Actualizar el usuario
  UPDATE usuarios
  SET 
    email = COALESCE(p_email, email),
    nombre_completo = COALESCE(p_nombre_completo, nombre_completo),
    rol = COALESCE(p_rol::text, rol),
    activo = COALESCE(p_activo, activo),
    password_hash = COALESCE(v_password_hash, password_hash),
    sucursal_id = COALESCE(p_sucursal_id, sucursal_id)
  WHERE id = p_user_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Otorgar permisos para ejecutar las funciones
GRANT EXECUTE ON FUNCTION crear_usuario(text, text, text, text, uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION actualizar_usuario(uuid, text, text, text, boolean, text, uuid) TO authenticated, anon;

-- 5. Crear políticas simplificadas para SELECT (lectura)
-- Permitir que usuarios autenticados vean todos los usuarios
CREATE POLICY "Usuarios autenticados pueden ver usuarios"
  ON usuarios FOR SELECT
  TO authenticated
  USING (true);

-- También permitir a usuarios anónimos ver usuarios (necesario para authenticate_user)
CREATE POLICY "Usuarios anónimos pueden ver usuarios activos"
  ON usuarios FOR SELECT
  TO anon
  USING (activo = true);

-- 6. Para INSERT/UPDATE/DELETE, las funciones SECURITY DEFINER las manejan
-- Pero necesitamos políticas básicas para que las funciones funcionen
CREATE POLICY "Permitir INSERT a través de función"
  ON usuarios FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Permitir UPDATE a través de función"
  ON usuarios FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Permitir DELETE a través de función"
  ON usuarios FOR DELETE
  TO authenticated
  USING (true);

-- 7. Asegurar que RLS esté habilitado
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

-- 8. Verificar que las políticas se crearon correctamente
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies 
WHERE tablename = 'usuarios'
ORDER BY policyname;

-- 9. Verificar que las funciones se crearon correctamente
SELECT 
  proname as function_name,
  pg_get_function_arguments(oid) as arguments
FROM pg_proc
WHERE proname IN ('crear_usuario', 'actualizar_usuario')
ORDER BY proname;

