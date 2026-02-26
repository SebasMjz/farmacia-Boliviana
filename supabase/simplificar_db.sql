-- ============================================
-- Simplificación de la Base de Datos
-- Eliminar complejidad innecesaria
-- ============================================

-- 1. Eliminar inventario_global (no es necesario, usamos solo inventario por sucursal)
DROP TABLE IF EXISTS inventario_global CASCADE;

-- 2. Quitar direccion de laboratorios
ALTER TABLE laboratorios DROP COLUMN IF EXISTS direccion;

-- 3. Crear tabla de etiquetas (sintomas/usos)
CREATE TABLE IF NOT EXISTS etiquetas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  tipo text NOT NULL DEFAULT 'sintoma' CHECK (tipo IN ('sintoma', 'uso', 'categoria')),
  activo boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE etiquetas ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas si existen
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver etiquetas activas" ON etiquetas;
DROP POLICY IF EXISTS "Solo admins pueden gestionar etiquetas" ON etiquetas;

CREATE POLICY "Usuarios autenticados pueden ver etiquetas activas"
  ON etiquetas FOR SELECT
  TO authenticated
  USING (activo = true OR EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = auth.uid() AND rol = 'admin'
  ));

CREATE POLICY "Solo admins pueden gestionar etiquetas"
  ON etiquetas FOR ALL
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

-- 4. Crear tabla de relación muchos-a-muchos entre medicamentos y etiquetas
CREATE TABLE IF NOT EXISTS medicamentos_etiquetas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicamento_id uuid NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
  etiqueta_id uuid NOT NULL REFERENCES etiquetas(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(medicamento_id, etiqueta_id)
);

ALTER TABLE medicamentos_etiquetas ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas si existen
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver relaciones medicamentos-etiquetas" ON medicamentos_etiquetas;
DROP POLICY IF EXISTS "Solo admins pueden gestionar relaciones" ON medicamentos_etiquetas;

CREATE POLICY "Usuarios autenticados pueden ver relaciones medicamentos-etiquetas"
  ON medicamentos_etiquetas FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Solo admins pueden gestionar relaciones"
  ON medicamentos_etiquetas FOR ALL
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

-- 5. Eliminar campo sintomas_usos de medicamentos (ahora se usa etiquetas)
ALTER TABLE medicamentos DROP COLUMN IF EXISTS sintomas_usos;

-- 6. Mantener movimientos_inventario (es útil para auditoría)
-- Ya está creada, solo asegurarnos de que esté bien

-- 7. Índices para mejorar búsquedas
CREATE INDEX IF NOT EXISTS idx_etiquetas_nombre ON etiquetas(nombre);
CREATE INDEX IF NOT EXISTS idx_etiquetas_tipo ON etiquetas(tipo);
CREATE INDEX IF NOT EXISTS idx_medicamentos_etiquetas_medicamento ON medicamentos_etiquetas(medicamento_id);
CREATE INDEX IF NOT EXISTS idx_medicamentos_etiquetas_etiqueta ON medicamentos_etiquetas(etiqueta_id);

-- 8. Función para buscar medicamentos por etiqueta
CREATE OR REPLACE FUNCTION buscar_medicamentos_por_etiqueta(p_etiqueta_nombre text)
RETURNS TABLE (
  id uuid,
  nombre_comercial text,
  nombre_generico text,
  laboratorio text,
  categoria text,
  presentacion text,
  precio_venta numeric,
  activo boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT
    m.id,
    m.nombre_comercial,
    m.nombre_generico,
    m.laboratorio,
    m.categoria,
    m.presentacion,
    m.precio_venta,
    m.activo
  FROM medicamentos m
  INNER JOIN medicamentos_etiquetas me ON m.id = me.medicamento_id
  INNER JOIN etiquetas e ON me.etiqueta_id = e.id
  WHERE LOWER(e.nombre) LIKE LOWER('%' || p_etiqueta_nombre || '%')
    AND m.activo = true
    AND e.activo = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION buscar_medicamentos_por_etiqueta(text) TO authenticated, anon;

-- 9. Insertar etiquetas comunes de ejemplo
INSERT INTO etiquetas (nombre, tipo) VALUES
  ('Dolor de cabeza', 'sintoma'),
  ('Fiebre', 'sintoma'),
  ('Gripe', 'sintoma'),
  ('Tos', 'sintoma'),
  ('Dolor muscular', 'sintoma'),
  ('Inflamación', 'sintoma'),
  ('Alergia', 'sintoma'),
  ('Acidez', 'sintoma'),
  ('Antibiótico', 'uso'),
  ('Analgésico', 'uso'),
  ('Antihistamínico', 'uso'),
  ('Antiinflamatorio', 'uso'),
  ('Antipirético', 'uso')
ON CONFLICT (nombre) DO NOTHING;

-- 10. Comentarios
COMMENT ON TABLE etiquetas IS 'Etiquetas para síntomas, usos y categorías de medicamentos';
COMMENT ON TABLE medicamentos_etiquetas IS 'Relación muchos-a-muchos entre medicamentos y etiquetas';
COMMENT ON FUNCTION buscar_medicamentos_por_etiqueta IS 'Busca medicamentos que tengan una etiqueta específica';

