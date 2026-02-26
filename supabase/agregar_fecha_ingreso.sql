-- =====================================================
-- AGREGAR CAMPO FECHA_INGRESO A LOTES
-- Fecha en que el lote (compra completa) ingresó a la empresa
-- =====================================================

-- Agregar campo fecha_ingreso a la tabla lotes_medicamentos
-- Este campo registra cuándo ingresó la compra completa
ALTER TABLE lotes_medicamentos
ADD COLUMN IF NOT EXISTS fecha_ingreso date DEFAULT CURRENT_DATE;

-- Comentario en la columna para documentación
COMMENT ON COLUMN lotes_medicamentos.fecha_ingreso IS 
'Fecha en que el lote completo ingresó a la empresa (antes de distribuir a almacenes)';

-- Actualizar registros existentes con la fecha actual si están NULL
UPDATE lotes_medicamentos
SET fecha_ingreso = CURRENT_DATE
WHERE fecha_ingreso IS NULL;

-- Eliminar fecha_ingreso de inventario si existe (ya no es necesaria ahí)
ALTER TABLE inventario
DROP COLUMN IF EXISTS fecha_ingreso;

-- =====================================================
-- FIN DEL SCRIPT
-- =====================================================
