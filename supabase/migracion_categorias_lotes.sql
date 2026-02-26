-- ============================================
-- Migración: Categorías múltiples y control de lotes
-- Ejecuta este script en el SQL Editor de Supabase
-- ============================================

-- 1. Tabla de categorías
CREATE TABLE IF NOT EXISTS categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  tipo text NOT NULL DEFAULT 'general',
  activo boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE categorias
  ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'general';

-- Semillas básicas
INSERT INTO categorias (nombre, tipo, activo) VALUES
  ('Analgésico', 'sintoma', true),
  ('Antibiótico', 'uso', true),
  ('Antiinflamatorio', 'uso', true),
  ('Antihistamínico', 'uso', true),
  ('Antigripal', 'uso', true),
  ('Antitusivo', 'uso', true),
  ('Digestivo', 'uso', true),
  ('Vitaminas', 'uso', true),
  ('Antihipertensivo', 'uso', true),
  ('Antidiabético', 'uso', true)
ON CONFLICT (nombre) DO NOTHING;

-- 2. Relación muchos-a-muchos: medicamentos <-> categorías
CREATE TABLE IF NOT EXISTS medicamentos_categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicamento_id uuid NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
  categoria_id uuid NOT NULL REFERENCES categorias(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (medicamento_id, categoria_id)
);

-- 3. Migrar categoría principal existente (si la hubiera)
INSERT INTO medicamentos_categorias (medicamento_id, categoria_id)
SELECT m.id, c.id
FROM medicamentos m
JOIN categorias c ON LOWER(c.nombre) = LOWER(m.categoria)
ON CONFLICT DO NOTHING;

-- 4. Tabla de lotes
CREATE TABLE IF NOT EXISTS lotes_medicamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicamento_id uuid NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
  codigo_lote text NOT NULL,
  fecha_vencimiento date,
  notas text,
  created_at timestamptz DEFAULT now(),
  UNIQUE (medicamento_id, codigo_lote)
);

-- 5. Ajustes en inventario para soportar lotes
ALTER TABLE inventario
  ADD COLUMN IF NOT EXISTS lote_id uuid;

-- Eliminar restricción de unicidad anterior si existe
DO $$
BEGIN
  ALTER TABLE inventario DROP CONSTRAINT IF EXISTS inventario_medicamento_id_sucursal_id_key;
EXCEPTION WHEN undefined_object THEN
  NULL;
END $$;

-- Crear lotes automáticos para filas existentes sin lote
WITH rows AS (
  SELECT 
    i.id AS inventario_id,
    i.medicamento_id,
    'AUTO-' || LEFT(i.id::text, 8) AS codigo_lote,
    COALESCE(m.fecha_vencimiento, (CURRENT_DATE + INTERVAL '1 year')::date) AS fecha_vencimiento
  FROM inventario i
  LEFT JOIN medicamentos m ON m.id = i.medicamento_id
  WHERE i.lote_id IS NULL
),
new_lotes AS (
  INSERT INTO lotes_medicamentos (id, medicamento_id, codigo_lote, fecha_vencimiento, notas)
  SELECT 
    gen_random_uuid(),
    medicamento_id,
    codigo_lote,
    fecha_vencimiento,
    'Lote migrado automáticamente'
  FROM rows
  RETURNING id, codigo_lote
)
UPDATE inventario i
SET lote_id = nl.id
FROM rows r
JOIN new_lotes nl ON nl.codigo_lote = r.codigo_lote
WHERE i.id = r.inventario_id AND i.lote_id IS NULL;

-- Asegurar que siempre exista un lote asociado
ALTER TABLE inventario
  ALTER COLUMN lote_id SET NOT NULL;

-- Nueva restricción de unicidad (mismo medicamento + sucursal + lote)
ALTER TABLE inventario
  DROP CONSTRAINT IF EXISTS inventario_medicamento_sucursal_lote_key;
ALTER TABLE inventario
  ADD CONSTRAINT inventario_medicamento_sucursal_lote_key
  UNIQUE (medicamento_id, sucursal_id, lote_id);

CREATE INDEX IF NOT EXISTS idx_inventario_lote ON inventario(lote_id);

-- 6. Los detalles de venta también guardan lote
ALTER TABLE detalles_venta
  ADD COLUMN IF NOT EXISTS lote_id uuid REFERENCES lotes_medicamentos(id);

-- 7. Política liberal (public) para evitar bloqueos mientras usamos autenticación manual
DO $$
DECLARE
  r RECORD;
  v_table_name text;
BEGIN
  FOR v_table_name IN 
    SELECT t.table_name
    FROM information_schema.tables t
    WHERE t.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
  LOOP
    -- Eliminar políticas actuales
    FOR r IN (
      SELECT p.policyname 
      FROM pg_policies p
      WHERE p.tablename = v_table_name
    ) LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON %I',
        r.policyname,
        v_table_name
      );
    END LOOP;

    -- Reglas CRUD abiertas para el rol public
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO public USING (true);',
      v_table_name || '_select',
      v_table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO public WITH CHECK (true);',
      v_table_name || '_insert',
      v_table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO public USING (true) WITH CHECK (true);',
      v_table_name || '_update',
      v_table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE TO public USING (true);',
      v_table_name || '_delete',
      v_table_name
    );

    EXECUTE format(
      'ALTER TABLE %I ENABLE ROW LEVEL SECURITY;',
      v_table_name
    );
  END LOOP;
END $$;


-- 8. Resumen
SELECT 
  tablename,
  COUNT(*) FILTER (WHERE cmd = 'SELECT') AS select_policies,
  COUNT(*) FILTER (WHERE cmd = 'INSERT') AS insert_policies,
  COUNT(*) FILTER (WHERE cmd = 'UPDATE') AS update_policies,
  COUNT(*) FILTER (WHERE cmd = 'DELETE') AS delete_policies
FROM pg_policies
WHERE tablename IN ('laboratorios','sucursales','medicamentos','inventario','etiquetas','medicamentos_etiquetas','categorias','medicamentos_categorias','lotes_medicamentos','ventas','detalles_venta')
GROUP BY tablename
ORDER BY tablename;

