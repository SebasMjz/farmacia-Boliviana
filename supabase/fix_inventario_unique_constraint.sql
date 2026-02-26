-- =====================================================
-- FIX: Restricción única de inventario
-- =====================================================
-- Problema: La restricción UNIQUE (medicamento_id, sucursal_id, lote_id) 
-- impide distribuir el mismo lote a múltiples almacenes de una sucursal
-- 
-- Solución: Cambiar a UNIQUE (medicamento_id, almacen_id, lote_id)
-- para permitir el mismo lote en diferentes almacenes
-- =====================================================

-- Eliminar la restricción antigua
ALTER TABLE inventario 
DROP CONSTRAINT IF EXISTS inventario_medicamento_sucursal_lote_key;

-- Crear la nueva restricción correcta
ALTER TABLE inventario 
ADD CONSTRAINT inventario_medicamento_almacen_lote_key 
UNIQUE (medicamento_id, almacen_id, lote_id);

-- Comentario explicativo
COMMENT ON CONSTRAINT inventario_medicamento_almacen_lote_key ON inventario IS 
'Garantiza que no haya duplicados del mismo medicamento y lote en el mismo almacén. Permite el mismo lote en diferentes almacenes de la misma sucursal.';
