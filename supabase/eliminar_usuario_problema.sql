-- ============================================
-- Eliminar usuario que causa problemas
-- ID: af939d39-cf17-4b11-a348-0c90abdf8da0
-- ============================================

-- 1. Eliminar de la tabla usuarios (public)
DELETE FROM usuarios 
WHERE id = 'af939d39-cf17-4b11-a348-0c90abdf8da0';

-- 2. Eliminar de auth.users (requiere permisos de service_role)
-- NOTA: Esta operación debe ejecutarse con el rol service_role
-- Si no tienes acceso, puedes hacerlo desde el dashboard de Supabase > Authentication > Users
DELETE FROM auth.users 
WHERE id = 'af939d39-cf17-4b11-a348-0c90abdf8da0';

-- 3. Verificar que se eliminó
SELECT 
  'usuarios (public)' as tabla,
  COUNT(*) as registros
FROM usuarios 
WHERE id = 'af939d39-cf17-4b11-a348-0c90abdf8da0'
UNION ALL
SELECT 
  'auth.users' as tabla,
  COUNT(*) as registros
FROM auth.users 
WHERE id = 'af939d39-cf17-4b11-a348-0c90abdf8da0';

-- Si ambos devuelven 0, el usuario fue eliminado correctamente

