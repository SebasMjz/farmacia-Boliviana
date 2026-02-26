-- ============================================
-- SCRIPT MÍNIMO - Solo lo nuevo que necesitas ejecutar
-- (Asumiendo que ya tienes las tablas básicas: usuarios, medicamentos, ventas, detalles_venta)
-- ============================================

-- 1. TABLA LABORATORIOS
CREATE TABLE IF NOT EXISTS laboratorios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  direccion text,
  telefono text,
  email text,
  activo boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE laboratorios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios autenticados pueden ver laboratorios activos"
  ON laboratorios FOR SELECT
  TO authenticated
  USING (activo = true OR EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = auth.uid() AND rol = 'admin'
  ));

CREATE POLICY "Solo admins pueden insertar laboratorios"
  ON laboratorios FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

CREATE POLICY "Solo admins pueden actualizar laboratorios"
  ON laboratorios FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

-- 2. TABLA SUCURSALES
CREATE TABLE IF NOT EXISTS sucursales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  direccion text NOT NULL,
  telefono text,
  email text,
  activo boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sucursales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios autenticados pueden ver sucursales activas"
  ON sucursales FOR SELECT
  TO authenticated
  USING (activo = true OR EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = auth.uid() AND rol = 'admin'
  ));

CREATE POLICY "Solo admins pueden insertar sucursales"
  ON sucursales FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

CREATE POLICY "Solo admins pueden actualizar sucursales"
  ON sucursales FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

-- 3. AGREGAR COLUMNAS A TABLAS EXISTENTES
ALTER TABLE usuarios 
  ADD COLUMN IF NOT EXISTS sucursal_id uuid REFERENCES sucursales(id);

ALTER TABLE medicamentos
  ADD COLUMN IF NOT EXISTS laboratorio_id uuid REFERENCES laboratorios(id);

ALTER TABLE ventas
  ADD COLUMN IF NOT EXISTS sucursal_id uuid REFERENCES sucursales(id);

-- 4. TABLA INVENTARIO
CREATE TABLE IF NOT EXISTS inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicamento_id uuid NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
  sucursal_id uuid NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
  stock_actual integer NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
  stock_minimo integer NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(medicamento_id, sucursal_id)
);

ALTER TABLE inventario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios autenticados pueden ver inventario"
  ON inventario FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden insertar inventario"
  ON inventario FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

CREATE POLICY "Usuarios autenticados pueden actualizar inventario"
  ON inventario FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. TABLA APERTURA_CIERRE_CAJA
CREATE TABLE IF NOT EXISTS apertura_cierre_caja (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id),
  sucursal_id uuid NOT NULL REFERENCES sucursales(id),
  fecha date NOT NULL DEFAULT CURRENT_DATE,
  monto_apertura numeric(10, 2) NOT NULL DEFAULT 0 CHECK (monto_apertura >= 0),
  monto_cierre numeric(10, 2),
  monto_esperado numeric(10, 2),
  diferencia numeric(10, 2),
  estado text NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
  observaciones text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índice único para permitir solo una caja abierta por usuario/sucursal/fecha
CREATE UNIQUE INDEX IF NOT EXISTS idx_caja_abierta_unica 
  ON apertura_cierre_caja(usuario_id, sucursal_id, fecha) 
  WHERE estado = 'abierta';

ALTER TABLE apertura_cierre_caja ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios autenticados pueden ver sus propios registros de caja"
  ON apertura_cierre_caja FOR SELECT
  TO authenticated
  USING (
    usuario_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

CREATE POLICY "Usuarios autenticados pueden insertar apertura de caja"
  ON apertura_cierre_caja FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "Usuarios autenticados pueden actualizar sus propios registros"
  ON apertura_cierre_caja FOR UPDATE
  TO authenticated
  USING (
    usuario_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  )
  WITH CHECK (
    usuario_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

-- 6. ÍNDICES
CREATE INDEX IF NOT EXISTS idx_laboratorios_nombre ON laboratorios(nombre);
CREATE INDEX IF NOT EXISTS idx_sucursales_nombre ON sucursales(nombre);
CREATE INDEX IF NOT EXISTS idx_inventario_medicamento ON inventario(medicamento_id);
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal ON inventario(sucursal_id);
CREATE INDEX IF NOT EXISTS idx_inventario_medicamento_sucursal ON inventario(medicamento_id, sucursal_id);
CREATE INDEX IF NOT EXISTS idx_ventas_sucursal ON ventas(sucursal_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_sucursal ON usuarios(sucursal_id);
CREATE INDEX IF NOT EXISTS idx_caja_usuario ON apertura_cierre_caja(usuario_id);
CREATE INDEX IF NOT EXISTS idx_caja_sucursal ON apertura_cierre_caja(sucursal_id);
CREATE INDEX IF NOT EXISTS idx_caja_fecha ON apertura_cierre_caja(fecha);
CREATE INDEX IF NOT EXISTS idx_caja_estado ON apertura_cierre_caja(estado);

-- 7. TRIGGERS para updated_at
CREATE TRIGGER update_laboratorios_updated_at
  BEFORE UPDATE ON laboratorios
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sucursales_updated_at
  BEFORE UPDATE ON sucursales
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inventario_updated_at
  BEFORE UPDATE ON inventario
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_caja_updated_at
  BEFORE UPDATE ON apertura_cierre_caja
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 8. FUNCIÓN para calcular monto esperado
CREATE OR REPLACE FUNCTION calcular_monto_esperado_caja(
  p_usuario_id uuid,
  p_sucursal_id uuid,
  p_fecha date
)
RETURNS numeric AS $$
DECLARE
  v_monto_apertura numeric;
  v_total_ventas numeric;
BEGIN
  SELECT monto_apertura INTO v_monto_apertura
  FROM apertura_cierre_caja
  WHERE usuario_id = p_usuario_id
    AND sucursal_id = p_sucursal_id
    AND fecha = p_fecha
    AND estado = 'abierta'
  LIMIT 1;

  SELECT COALESCE(SUM(total), 0) INTO v_total_ventas
  FROM ventas
  WHERE usuario_id = p_usuario_id
    AND sucursal_id = p_sucursal_id
    AND DATE(created_at) = p_fecha;

  RETURN COALESCE(v_monto_apertura, 0) + COALESCE(v_total_ventas, 0);
END;
$$ LANGUAGE plpgsql;

