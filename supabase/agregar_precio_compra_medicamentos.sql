-- Agregar precio_compra a medicamentos (precio base de referencia)
ALTER TABLE medicamentos 
  ADD COLUMN IF NOT EXISTS precio_compra numeric(10, 2) DEFAULT 0 CHECK (precio_compra >= 0);

COMMENT ON COLUMN medicamentos.precio_compra IS 'Precio de compra base del medicamento (referencia). Los precios específicos por lote se manejan en inventario.';

