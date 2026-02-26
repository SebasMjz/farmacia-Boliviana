-- =====================================================
-- AGREGAR COLUMNA stock_minimo A medicamentos
-- =====================================================
-- El stock mínimo debe estar definido en medicamentos como valor por defecto
-- y se copia a inventario cuando se registran productos
-- =====================================================

-- Agregar columna stock_minimo a medicamentos
ALTER TABLE medicamentos 
ADD COLUMN IF NOT EXISTS stock_minimo integer NOT NULL DEFAULT 10;

-- Comentario explicativo
COMMENT ON COLUMN medicamentos.stock_minimo IS 
'Cantidad mínima recomendada antes de alertar stock bajo. Se aplica por defecto al registrar inventario.';

-- Actualizar medicamentos existentes que no tengan stock_minimo
UPDATE medicamentos 
SET stock_minimo = 10 
WHERE stock_minimo IS NULL;
