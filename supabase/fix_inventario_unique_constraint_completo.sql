-- =====================================================
-- VERIFICAR Y ELIMINAR TODOS LOS ÍNDICES/CONSTRAINTS ÚNICOS PROBLEMÁTICOS
-- =====================================================

-- 1. Ver todas las restricciones únicas en la tabla inventario
SELECT 
    con.conname AS constraint_name,
    pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_constraint con
JOIN pg_class rel ON rel.oid = con.conrelid
WHERE rel.relname = 'inventario' 
  AND con.contype = 'u';  -- 'u' = unique constraint

-- 2. Ver todos los índices únicos en la tabla inventario
SELECT 
    i.relname AS index_name,
    ix.indisunique AS is_unique,
    a.attname AS column_name
FROM pg_index ix
JOIN pg_class i ON i.oid = ix.indexrelid
JOIN pg_class t ON t.oid = ix.indrelid
JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
WHERE t.relname = 'inventario'
  AND ix.indisunique = true
ORDER BY i.relname, a.attnum;

-- =====================================================
-- SOLUCIÓN: Eliminar TODOS los índices/constraints únicos problemáticos
-- =====================================================

-- Eliminar índice único si existe (puede ser el problema)
DROP INDEX IF EXISTS idx_inventario_lote;

-- Eliminar cualquier constraint único basado en lote
DROP INDEX IF EXISTS inventario_lote_id_key;
DROP INDEX IF EXISTS inventario_medicamento_lote_key;

-- Eliminar la constraint antigua que habíamos identificado
ALTER TABLE inventario 
DROP CONSTRAINT IF EXISTS inventario_medicamento_sucursal_lote_key;

-- Eliminar cualquier otra constraint única problemática
ALTER TABLE inventario 
DROP CONSTRAINT IF EXISTS inventario_lote_id_key;

ALTER TABLE inventario 
DROP CONSTRAINT IF EXISTS inventario_medicamento_lote_key;

-- =====================================================
-- Crear el índice correcto (NO ÚNICO) y la constraint correcta
-- =====================================================

-- Índice para performance (NO único, permite duplicados de lote_id)
CREATE INDEX IF NOT EXISTS idx_inventario_lote ON inventario(lote_id);

-- Constraint ÚNICA correcta: un lote puede estar en múltiples almacenes,
-- pero no duplicado en el MISMO almacén
ALTER TABLE inventario 
ADD CONSTRAINT inventario_medicamento_almacen_lote_key 
UNIQUE (medicamento_id, almacen_id, lote_id);

-- Comentario explicativo
COMMENT ON CONSTRAINT inventario_medicamento_almacen_lote_key ON inventario IS 
'Garantiza que no haya duplicados del mismo medicamento y lote en el mismo almacén. Permite el mismo lote en diferentes almacenes.';
