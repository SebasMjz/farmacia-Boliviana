-- ============================================
-- Refactorización: Inventario por Sucursal y Gestión de Precios
-- Sistema simplificado: solo inventario por sucursal (sin inventario global)
-- ============================================

-- 1. Eliminar campo email de sucursales y laboratorios
ALTER TABLE sucursales DROP COLUMN IF EXISTS email;
ALTER TABLE laboratorios DROP COLUMN IF EXISTS email;

-- 2. Eliminar stock_actual y stock_minimo de medicamentos (se maneja en inventario)
ALTER TABLE medicamentos DROP COLUMN IF EXISTS stock_actual;
ALTER TABLE medicamentos DROP COLUMN IF EXISTS stock_minimo;

-- 3. Agregar campos de precio al inventario para calcular ganancias
ALTER TABLE inventario 
  ADD COLUMN IF NOT EXISTS precio_compra numeric(10, 2) DEFAULT 0 CHECK (precio_compra >= 0),
  ADD COLUMN IF NOT EXISTS precio_venta numeric(10, 2) DEFAULT 0 CHECK (precio_venta >= 0);

-- 4. Crear tabla de movimientos de inventario (para rastrear distribución)
CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicamento_id uuid NOT NULL REFERENCES medicamentos(id),
  tipo text NOT NULL CHECK (tipo IN ('entrada', 'salida', 'transferencia', 'venta', 'ajuste')),
  cantidad integer NOT NULL,
  origen_id uuid, -- NULL para entrada desde proveedor, o sucursal_id para transferencia
  destino_id uuid, -- NULL para salida a venta, o sucursal_id para transferencia
  precio_unitario numeric(10, 2) DEFAULT 0,
  observaciones text,
  usuario_id uuid NOT NULL REFERENCES usuarios(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE movimientos_inventario ENABLE ROW LEVEL SECURITY;

-- Políticas para movimientos_inventario (eliminar si existen primero)
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver movimientos" ON movimientos_inventario;
DROP POLICY IF EXISTS "Usuarios autenticados pueden insertar movimientos" ON movimientos_inventario;

CREATE POLICY "Usuarios autenticados pueden ver movimientos"
  ON movimientos_inventario FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden insertar movimientos"
  ON movimientos_inventario FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid() OR EXISTS (
    SELECT 1 FROM usuarios WHERE id = auth.uid() AND rol = 'admin'
  ));

-- 5. Función para calcular ganancia bruta por medicamento en una sucursal
CREATE OR REPLACE FUNCTION calcular_ganancia_bruta(
  p_medicamento_id uuid,
  p_sucursal_id uuid
)
RETURNS numeric AS $$
DECLARE
  v_precio_compra numeric;
  v_precio_venta numeric;
  v_ganancia numeric;
BEGIN
  SELECT precio_compra, precio_venta
  INTO v_precio_compra, v_precio_venta
  FROM inventario
  WHERE medicamento_id = p_medicamento_id
    AND sucursal_id = p_sucursal_id;
  
  IF v_precio_compra IS NULL OR v_precio_venta IS NULL THEN
    RETURN 0;
  END IF;
  
  v_ganancia := v_precio_venta - v_precio_compra;
  RETURN GREATEST(v_ganancia, 0);
END;
$$ LANGUAGE plpgsql;

-- 6. Función para calcular ganancia bruta total de una venta
CREATE OR REPLACE FUNCTION calcular_ganancia_bruta_venta(p_venta_id uuid)
RETURNS numeric AS $$
DECLARE
  v_ganancia_total numeric := 0;
  v_detalle RECORD;
BEGIN
  FOR v_detalle IN
    SELECT 
      dv.medicamento_id,
      dv.cantidad,
      dv.precio_unitario,
      v.sucursal_id
    FROM detalles_venta dv
    JOIN ventas v ON dv.venta_id = v.id
    WHERE dv.venta_id = p_venta_id
  LOOP
    DECLARE
      v_precio_compra numeric;
      v_ganancia numeric;
    BEGIN
      SELECT precio_compra
      INTO v_precio_compra
      FROM inventario
      WHERE medicamento_id = v_detalle.medicamento_id
        AND sucursal_id = v_detalle.sucursal_id;
      
      IF v_precio_compra IS NOT NULL THEN
        v_ganancia := (v_detalle.precio_unitario - v_precio_compra) * v_detalle.cantidad;
        v_ganancia_total := v_ganancia_total + GREATEST(v_ganancia, 0);
      END IF;
    END;
  END LOOP;
  
  RETURN v_ganancia_total;
END;
$$ LANGUAGE plpgsql;

-- 7. Índices
CREATE INDEX IF NOT EXISTS idx_movimientos_medicamento ON movimientos_inventario(medicamento_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_tipo ON movimientos_inventario(tipo);
CREATE INDEX IF NOT EXISTS idx_movimientos_fecha ON movimientos_inventario(created_at);
CREATE INDEX IF NOT EXISTS idx_inventario_precios ON inventario(medicamento_id, sucursal_id);

-- 8. Comentarios
COMMENT ON TABLE movimientos_inventario IS 'Registro de todos los movimientos de inventario (entradas, salidas, transferencias)';
COMMENT ON FUNCTION calcular_ganancia_bruta IS 'Calcula la ganancia bruta por unidad de un medicamento en una sucursal';
COMMENT ON FUNCTION calcular_ganancia_bruta_venta IS 'Calcula la ganancia bruta total de una venta';
