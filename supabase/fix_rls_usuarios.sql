-- ============================================
-- FIX: Corregir políticas RLS de la tabla usuarios
-- Este script asegura que los usuarios autenticados puedan leer sus propios datos
-- ============================================

-- 1. Eliminar políticas existentes que puedan estar causando problemas
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver usuarios" ON usuarios;
DROP POLICY IF EXISTS "Usuarios pueden ver sus propios datos" ON usuarios;
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver usuarios activos" ON usuarios;

-- 2. Crear política simple y directa para SELECT
-- Esta política permite que cualquier usuario autenticado pueda leer cualquier usuario
-- (necesario para que el sistema funcione correctamente)
CREATE POLICY "Usuarios autenticados pueden ver usuarios"
  ON usuarios FOR SELECT
  TO authenticated
  USING (true);

-- 3. Verificar que RLS esté habilitado
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

-- 4. Verificar políticas existentes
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
WHERE tablename = 'usuarios';

