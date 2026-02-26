-- ============================================
-- Establecer contraseñas para usuarios existentes
-- ============================================

-- 1. Asegurar que la extensión pgcrypto esté habilitada
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Establecer contraseñas para los usuarios existentes
-- NOTA: Cambia estas contraseñas después del primer login

-- Usuario empleado
UPDATE usuarios
SET password_hash = hash_password('empleado123')
WHERE email = 'empleado@farmacia.com';

-- Usuario admin (Sebastian)
UPDATE usuarios
SET password_hash = hash_password('admin123')
WHERE email = 'sebastian@gmail.com';

-- 3. Verificar que las contraseñas se establecieron
SELECT 
  email,
  nombre_completo,
  rol,
  CASE 
    WHEN password_hash IS NOT NULL THEN 'Contraseña establecida'
    ELSE 'Sin contraseña'
  END as estado_password
FROM usuarios
ORDER BY email;

