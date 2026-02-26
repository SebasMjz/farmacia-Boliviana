-- =====================================================
-- AGREGAR COLUMNA color A laboratorios
-- =====================================================
-- Permite asignar un color identificador a cada laboratorio
-- para distinguir fácilmente productos del mismo nombre
-- =====================================================

-- Agregar columna color a laboratorios
ALTER TABLE laboratorios 
ADD COLUMN IF NOT EXISTS color varchar(7) DEFAULT '#3B82F6';

-- Comentario explicativo
COMMENT ON COLUMN laboratorios.color IS 
'Color identificador del laboratorio en formato hexadecimal (ej: #3B82F6). Se muestra como indicador visual en la lista de medicamentos.';

-- Asignar colores por defecto a laboratorios existentes (variedad de colores)
UPDATE laboratorios SET color = '#3B82F6' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#10B981' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#F59E0B' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#EF4444' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#8B5CF6' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#EC4899' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#14B8A6' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#F97316' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);
UPDATE laboratorios SET color = '#6366F1' WHERE color IS NULL AND id = (SELECT id FROM laboratorios WHERE color IS NULL LIMIT 1 OFFSET 0);

-- Asignar color por defecto a cualquier laboratorio restante
UPDATE laboratorios SET color = '#3B82F6' WHERE color IS NULL;
