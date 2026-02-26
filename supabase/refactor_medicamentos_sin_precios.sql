-- =====================================================
-- REFACTORIZACIÓN: Mover precios de medicamentos a lotes
-- Los precios pertenecen al LOTE (compra específica), no al medicamento genérico
-- =====================================================

-- PASO 1: Agregar campos de precio a la tabla lotes_medicamentos
-- Los precios son específicos de cada lote (compra), no del medicamento en general

ALTER TABLE lotes_medicamentos 
ADD COLUMN IF NOT EXISTS precio_compra numeric DEFAULT 0;

ALTER TABLE lotes_medicamentos 
ADD COLUMN IF NOT EXISTS precio_venta numeric DEFAULT 0;

-- PASO 2: Migrar datos existentes (si hay precios en inventario, moverlos al lote)
-- Esto toma el precio de inventario y lo asigna al lote correspondiente
UPDATE lotes_medicamentos lm
SET 
  precio_compra = COALESCE((
    SELECT i.precio_compra 
    FROM inventario i 
    WHERE i.lote_id = lm.id 
    LIMIT 1
  ), 0),
  precio_venta = COALESCE((
    SELECT i.precio_venta 
    FROM inventario i 
    WHERE i.lote_id = lm.id 
    LIMIT 1
  ), 0)
WHERE lm.precio_compra = 0 OR lm.precio_venta = 0;

-- PASO 3: Eliminar campos de precio de la tabla medicamentos
-- Ya que los precios están en los lotes, no en el medicamento genérico

ALTER TABLE medicamentos 
DROP COLUMN IF EXISTS precio_compra;

ALTER TABLE medicamentos 
DROP COLUMN IF EXISTS precio_venta;

-- PASO 4: Eliminar fecha_vencimiento de medicamentos
-- La fecha de vencimiento es específica del lote, no del medicamento
ALTER TABLE medicamentos 
DROP COLUMN IF EXISTS fecha_vencimiento;

-- PASO 5: Eliminar precios de la tabla inventario (ya están en lotes)
-- El inventario solo debe rastrear stock, no precios
ALTER TABLE inventario 
DROP COLUMN IF EXISTS precio_compra;

ALTER TABLE inventario 
DROP COLUMN IF EXISTS precio_venta;

-- PASO 6: Simplificar tabla laboratorios (solo nombre y estado)
-- Eliminar campo teléfono que no es necesario
ALTER TABLE laboratorios
DROP COLUMN IF EXISTS telefono;

-- =====================================================
-- VERIFICACIÓN: Estructura final correcta
-- =====================================================

-- medicamentos: Solo catálogo básico (nombre, laboratorio, categorías, presentación)
-- lotes_medicamentos: Info del lote + PRECIOS (codigo_lote, fecha_vencimiento, precio_compra, precio_venta)
-- inventario: Solo stock por almacén (medicamento_id, lote_id, almacen_id, stock_actual, stock_minimo)

-- =====================================================
-- OPCIONAL: Índices para mejorar rendimiento
-- =====================================================

-- Índice para búsqueda rápida de lotes por código
CREATE INDEX IF NOT EXISTS idx_lotes_codigo 
ON lotes_medicamentos(codigo_lote);

-- Índice para búsqueda de lotes por medicamento
CREATE INDEX IF NOT EXISTS idx_lotes_medicamento 
ON lotes_medicamentos(medicamento_id);

-- Índice para búsqueda de inventario por lote
CREATE INDEX IF NOT EXISTS idx_inventario_lote 
ON inventario(lote_id);

-- Índice compuesto para búsquedas de inventario por almacén
CREATE INDEX IF NOT EXISTS idx_inventario_almacen_medicamento 
ON inventario(almacen_id, medicamento_id);

-- =====================================================
-- COMENTARIOS EN TABLAS (Documentación)
-- =====================================================

COMMENT ON TABLE medicamentos IS 
'Catálogo de medicamentos con información básica. Los precios y fechas de vencimiento se gestionan en cada lote.';

COMMENT ON TABLE lotes_medicamentos IS 
'Lotes de medicamentos con código único autogenerado (LOTE-YYYY-NNN), fecha de vencimiento y precios específicos de compra/venta.';

COMMENT ON TABLE inventario IS 
'Control de stock por almacén y lote. Los precios se obtienen desde el lote correspondiente.';

COMMENT ON COLUMN lotes_medicamentos.codigo_lote IS 
'Código único del lote con formato LOTE-YYYY-NNN (generado automáticamente desde la aplicación)';

COMMENT ON COLUMN lotes_medicamentos.precio_compra IS 
'Precio de compra de este lote específico';

COMMENT ON COLUMN lotes_medicamentos.precio_venta IS 
'Precio de venta de este lote específico';

-- =====================================================
-- FIN DEL SCRIPT
-- =====================================================
