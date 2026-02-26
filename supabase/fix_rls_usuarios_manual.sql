-- ============================================
-- FIX: Corregir políticas RLS de usuarios para autenticación manual
-- Como no usamos auth.uid(), necesitamos políticas más simples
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

-- 2. Crear políticas simplificadas para autenticación manual
-- SELECT: Permitir a usuarios autenticados ver todos los usuarios
-- (La verificación de permisos se hace en el código de la aplicación)
CREATE POLICY "Usuarios autenticados pueden ver usuarios"
  ON usuarios FOR SELECT
  TO authenticated
  USING (true);

-- INSERT: Permitir a usuarios autenticados insertar usuarios
-- (La verificación de que sea admin se hace en el código de la aplicación)
CREATE POLICY "Usuarios autenticados pueden insertar usuarios"
  ON usuarios FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- UPDATE: Permitir a usuarios autenticados actualizar usuarios
-- (La verificación de permisos se hace en el código de la aplicación)
CREATE POLICY "Usuarios autenticados pueden actualizar usuarios"
  ON usuarios FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- DELETE: Permitir a usuarios autenticados eliminar usuarios (soft delete con activo=false)
CREATE POLICY "Usuarios autenticados pueden eliminar usuarios"
  ON usuarios FOR DELETE
  TO authenticated
  USING (true);

-- 3. Asegurar que RLS esté habilitado
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

-- 4. Verificar que las políticas se crearon correctamente
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'usuarios'
ORDER BY policyname;

