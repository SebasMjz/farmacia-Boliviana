-- ============================================
-- DATOS DE PRUEBA - Farmacia Bolivia (Cochabamba)
-- Medicamentos, Laboratorios e Inventario
-- ============================================

-- 1. Crear Laboratorios Bolivianos comunes
INSERT INTO laboratorios (nombre, telefono, activo) VALUES
('Laboratorios Bagó', '+591 4 4456789', true),
('Laboratorios INTI', '+591 4 4234567', true),
('Laboratorios LAFAR', '+591 4 4567890', true),
('Laboratorios BagoMed', '+591 4 4123456', true),
('Laboratorios Recalcine', '+591 4 4345678', true),
('Laboratorios Sanofi', '+591 4 4456789', true),
('Laboratorios Bayer', '+591 4 4234567', true),
('Laboratorios Pfizer', '+591 4 4567890', true)
ON CONFLICT (nombre) DO NOTHING;

-- 2. Crear Sucursales (si no existen)
INSERT INTO sucursales (nombre, direccion, telefono, activo) VALUES
('Sucursal Centro', 'Av. Heroínas esq. España, Cochabamba', '+591 4 4251234', true),
('Sucursal Norte', 'Av. América esq. Libertad, Cochabamba', '+591 4 4255678', true)
ON CONFLICT DO NOTHING;

-- 3. Crear Etiquetas comunes
INSERT INTO etiquetas (nombre, tipo, activo) VALUES
('Dolor de cabeza', 'sintoma', true),
('Fiebre', 'sintoma', true),
('Gripe', 'sintoma', true),
('Tos', 'sintoma', true),
('Dolor muscular', 'sintoma', true),
('Dolor de garganta', 'sintoma', true),
('Resfriado', 'sintoma', true),
('Inflamación', 'sintoma', true),
('Alergia', 'sintoma', true),
('Acidez estomacal', 'sintoma', true),
('Diarrea', 'sintoma', true),
('Estreñimiento', 'sintoma', true),
('Analgésico', 'uso', true),
('Antipirético', 'uso', true),
('Antiinflamatorio', 'uso', true),
('Antibiótico', 'uso', true),
('Antihistamínico', 'uso', true),
('Antitusivo', 'uso', true),
('Digestivo', 'uso', true),
('Vitaminas', 'uso', true)
ON CONFLICT (nombre) DO NOTHING;

-- 4. Crear Medicamentos comunes en farmacias bolivianas
-- Obtener IDs de laboratorios
DO $$
DECLARE
  v_bago_id uuid;
  v_inti_id uuid;
  v_lafar_id uuid;
  v_bagomed_id uuid;
  v_recalcine_id uuid;
  v_sanofi_id uuid;
  v_bayer_id uuid;
  v_pfizer_id uuid;
  v_med_id uuid;
  v_etiqueta_id uuid;
BEGIN
  -- Obtener IDs de laboratorios
  SELECT id INTO v_bago_id FROM laboratorios WHERE nombre = 'Laboratorios Bagó' LIMIT 1;
  SELECT id INTO v_inti_id FROM laboratorios WHERE nombre = 'Laboratorios INTI' LIMIT 1;
  SELECT id INTO v_lafar_id FROM laboratorios WHERE nombre = 'Laboratorios LAFAR' LIMIT 1;
  SELECT id INTO v_bagomed_id FROM laboratorios WHERE nombre = 'Laboratorios BagoMed' LIMIT 1;
  SELECT id INTO v_recalcine_id FROM laboratorios WHERE nombre = 'Laboratorios Recalcine' LIMIT 1;
  SELECT id INTO v_sanofi_id FROM laboratorios WHERE nombre = 'Laboratorios Sanofi' LIMIT 1;
  SELECT id INTO v_bayer_id FROM laboratorios WHERE nombre = 'Laboratorios Bayer' LIMIT 1;
  SELECT id INTO v_pfizer_id FROM laboratorios WHERE nombre = 'Laboratorios Pfizer' LIMIT 1;

  -- Insertar medicamentos
  INSERT INTO medicamentos (nombre_comercial, nombre_generico, laboratorio, laboratorio_id, categoria, presentacion, precio_venta, fecha_vencimiento, codigo_barra, activo) VALUES
  -- Analgésicos y Antipiréticos
  ('Paracetamol 500mg', 'Paracetamol', 'Laboratorios Bagó', v_bago_id, 'Analgésico', 'Tabletas', 2.50, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567890', true),
  ('Ibuprofeno 400mg', 'Ibuprofeno', 'Laboratorios INTI', v_inti_id, 'Antiinflamatorio', 'Tabletas', 3.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567891', true),
  ('Diclofenaco 50mg', 'Diclofenaco', 'Laboratorios LAFAR', v_lafar_id, 'Antiinflamatorio', 'Tabletas', 4.50, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567892', true),
  ('Aspirina 500mg', 'Ácido Acetilsalicílico', 'Laboratorios Bayer', v_bayer_id, 'Analgésico', 'Tabletas', 2.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567893', true),
  ('Naproxeno 500mg', 'Naproxeno', 'Laboratorios BagoMed', v_bagomed_id, 'Antiinflamatorio', 'Tabletas', 5.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567894', true),
  
  -- Antigripales
  ('Gripex Forte', 'Paracetamol + Clorfenamina + Cafeína', 'Laboratorios INTI', v_inti_id, 'Antigripal', 'Tabletas', 8.50, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567895', true),
  ('Tafirol', 'Paracetamol + Clorfenamina', 'Laboratorios Bagó', v_bago_id, 'Antigripal', 'Tabletas', 7.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567896', true),
  ('Gripalex', 'Paracetamol + Fenilefrina', 'Laboratorios LAFAR', v_lafar_id, 'Antigripal', 'Tabletas', 9.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567897', true),
  
  -- Antitusivos
  ('Jarabe para la Tos', 'Dextrometorfano', 'Laboratorios Recalcine', v_recalcine_id, 'Antitusivo', 'Jarabe', 12.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567898', true),
  ('Tossec', 'Dextrometorfano + Guaifenesina', 'Laboratorios INTI', v_inti_id, 'Antitusivo', 'Jarabe', 15.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567899', true),
  
  -- Antibióticos
  ('Amoxicilina 500mg', 'Amoxicilina', 'Laboratorios Bagó', v_bago_id, 'Antibiótico', 'Cápsulas', 25.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567900', true),
  ('Azitromicina 500mg', 'Azitromicina', 'Laboratorios Pfizer', v_pfizer_id, 'Antibiótico', 'Tabletas', 35.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567901', true),
  ('Cefalexina 500mg', 'Cefalexina', 'Laboratorios LAFAR', v_lafar_id, 'Antibiótico', 'Cápsulas', 28.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567902', true),
  
  -- Digestivos
  ('Omeprazol 20mg', 'Omeprazol', 'Laboratorios BagoMed', v_bagomed_id, 'Digestivo', 'Cápsulas', 18.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567903', true),
  ('Lansoprazol 30mg', 'Lansoprazol', 'Laboratorios INTI', v_inti_id, 'Digestivo', 'Cápsulas', 20.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567904', true),
  ('Alka-Seltzer', 'Ácido Acetilsalicílico + Bicarbonato', 'Laboratorios Bayer', v_bayer_id, 'Digestivo', 'Efervescente', 6.50, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567905', true),
  ('Pepto Bismol', 'Subsalicilato de Bismuto', 'Laboratorios Pfizer', v_pfizer_id, 'Digestivo', 'Suspensión', 22.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567906', true),
  
  -- Antihistamínicos
  ('Loratadina 10mg', 'Loratadina', 'Laboratorios Bagó', v_bago_id, 'Antihistamínico', 'Tabletas', 8.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567907', true),
  ('Cetirizina 10mg', 'Cetirizina', 'Laboratorios INTI', v_inti_id, 'Antihistamínico', 'Tabletas', 7.50, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567908', true),
  ('Desloratadina 5mg', 'Desloratadina', 'Laboratorios LAFAR', v_lafar_id, 'Antihistamínico', 'Tabletas', 10.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567909', true),
  
  -- Vitaminas
  ('Vitamina C 1000mg', 'Ácido Ascórbico', 'Laboratorios Recalcine', v_recalcine_id, 'Vitamina', 'Tabletas', 15.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567910', true),
  ('Vitamina D3 2000UI', 'Colecalciferol', 'Laboratorios BagoMed', v_bagomed_id, 'Vitamina', 'Cápsulas', 25.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567911', true),
  ('Multivitamínico', 'Complejo B + Vitaminas', 'Laboratorios Sanofi', v_sanofi_id, 'Vitamina', 'Tabletas', 30.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567912', true),
  ('Hierro + Ácido Fólico', 'Sulfato Ferroso + Ácido Fólico', 'Laboratorios INTI', v_inti_id, 'Vitamina', 'Tabletas', 18.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567913', true),
  
  -- Antiinflamatorios tópicos
  ('Diclofenaco Gel 1%', 'Diclofenaco', 'Laboratorios LAFAR', v_lafar_id, 'Antiinflamatorio', 'Gel', 16.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567914', true),
  ('Voltaren Gel', 'Diclofenaco', 'Laboratorios Bayer', v_bayer_id, 'Antiinflamatorio', 'Gel', 20.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567915', true),
  ('Ibuprofeno Gel 5%', 'Ibuprofeno', 'Laboratorios Bagó', v_bago_id, 'Antiinflamatorio', 'Gel', 14.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567916', true),
  
  -- Más medicamentos comunes
  ('Salbutamol Inhalador', 'Salbutamol', 'Laboratorios Pfizer', v_pfizer_id, 'Antitusivo', 'Inhalador', 45.00, (CURRENT_DATE + INTERVAL '1 year')::date, '7701234567917', true),
  ('Metformina 500mg', 'Metformina', 'Laboratorios Bagó', v_bago_id, 'Antidiabético', 'Tabletas', 12.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567918', true),
  ('Losartan 50mg', 'Losartan', 'Laboratorios INTI', v_inti_id, 'Antihipertensivo', 'Tabletas', 22.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567919', true),
  ('Atorvastatina 20mg', 'Atorvastatina', 'Laboratorios Pfizer', v_pfizer_id, 'Antihipertensivo', 'Tabletas', 28.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567920', true),
  ('Sertralina 50mg', 'Sertralina', 'Laboratorios BagoMed', v_bagomed_id, 'Antidepresivo', 'Tabletas', 35.00, (CURRENT_DATE + INTERVAL '2 years')::date, '7701234567921', true)
  ON CONFLICT DO NOTHING;

  -- Asociar etiquetas a medicamentos
  -- Paracetamol
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Paracetamol 500mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Dolor de cabeza' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Fiebre' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Analgésico' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Antipirético' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Ibuprofeno
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Ibuprofeno 400mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Dolor muscular' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Inflamación' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Antiinflamatorio' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Gripex
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Gripex Forte' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Gripe' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Resfriado' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Fiebre' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Jarabe para la Tos
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Jarabe para la Tos' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Tos' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Antitusivo' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Amoxicilina
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Amoxicilina 500mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Antibiótico' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Omeprazol
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Omeprazol 20mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Acidez estomacal' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Digestivo' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Loratadina
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Loratadina 10mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Alergia' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Antihistamínico' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

  -- Vitamina C
  SELECT id INTO v_med_id FROM medicamentos WHERE nombre_comercial = 'Vitamina C 1000mg' LIMIT 1;
  SELECT id INTO v_etiqueta_id FROM etiquetas WHERE nombre = 'Vitaminas' LIMIT 1;
  INSERT INTO medicamentos_etiquetas (medicamento_id, etiqueta_id) VALUES (v_med_id, v_etiqueta_id) ON CONFLICT DO NOTHING;

END $$;

-- 5. Crear Inventario para ambas sucursales
DO $$
DECLARE
  v_sucursal_centro_id uuid;
  v_sucursal_norte_id uuid;
  v_med_id uuid;
  v_inv_id uuid;
BEGIN
  -- Obtener IDs de sucursales
  SELECT id INTO v_sucursal_centro_id FROM sucursales WHERE nombre = 'Sucursal Centro' LIMIT 1;
  SELECT id INTO v_sucursal_norte_id FROM sucursales WHERE nombre = 'Sucursal Norte' LIMIT 1;

  -- Si no hay sucursales, usar la primera disponible
  IF v_sucursal_centro_id IS NULL OR v_sucursal_norte_id IS NULL THEN
    SELECT id INTO v_sucursal_centro_id FROM sucursales WHERE activo = true LIMIT 1;
    v_sucursal_norte_id := v_sucursal_centro_id;
  END IF;

  -- Insertar inventario para cada medicamento en ambas sucursales
  FOR v_med_id IN SELECT id FROM medicamentos WHERE activo = true LOOP
    -- Sucursal Centro
    INSERT INTO inventario (medicamento_id, sucursal_id, stock_actual, stock_minimo, precio_compra, precio_venta)
    SELECT 
      v_med_id,
      v_sucursal_centro_id,
      (RANDOM() * 100 + 20)::integer, -- Stock aleatorio entre 20 y 120
      10, -- Stock mínimo
      (SELECT precio_venta * 0.6 FROM medicamentos WHERE id = v_med_id), -- Precio compra 60% del precio venta
      (SELECT precio_venta FROM medicamentos WHERE id = v_med_id)
    ON CONFLICT (medicamento_id, sucursal_id) DO UPDATE SET
      stock_actual = EXCLUDED.stock_actual,
      precio_compra = EXCLUDED.precio_compra,
      precio_venta = EXCLUDED.precio_venta;

    -- Sucursal Norte (si existe)
    IF v_sucursal_norte_id IS NOT NULL AND v_sucursal_norte_id != v_sucursal_centro_id THEN
      INSERT INTO inventario (medicamento_id, sucursal_id, stock_actual, stock_minimo, precio_compra, precio_venta)
      SELECT 
        v_med_id,
        v_sucursal_norte_id,
        (RANDOM() * 80 + 15)::integer, -- Stock aleatorio entre 15 y 95
        10,
        (SELECT precio_venta * 0.6 FROM medicamentos WHERE id = v_med_id),
        (SELECT precio_venta FROM medicamentos WHERE id = v_med_id)
      ON CONFLICT (medicamento_id, sucursal_id) DO UPDATE SET
        stock_actual = EXCLUDED.stock_actual,
        precio_compra = EXCLUDED.precio_compra,
        precio_venta = EXCLUDED.precio_venta;
    END IF;
  END LOOP;
END $$;

-- 6. Verificar datos insertados
SELECT 
  'Laboratorios' as tipo,
  COUNT(*) as cantidad
FROM laboratorios
WHERE activo = true
UNION ALL
SELECT 
  'Medicamentos' as tipo,
  COUNT(*) as cantidad
FROM medicamentos
WHERE activo = true
UNION ALL
SELECT 
  'Etiquetas' as tipo,
  COUNT(*) as cantidad
FROM etiquetas
WHERE activo = true
UNION ALL
SELECT 
  'Items en Inventario' as tipo,
  COUNT(*) as cantidad
FROM inventario
UNION ALL
SELECT 
  'Sucursales' as tipo,
  COUNT(*) as cantidad
FROM sucursales
WHERE activo = true;

-- 7. Mostrar resumen de inventario por sucursal
SELECT 
  s.nombre as sucursal,
  COUNT(i.id) as total_productos,
  SUM(i.stock_actual) as stock_total,
  SUM(i.stock_actual * i.precio_venta) as valor_inventario
FROM sucursales s
LEFT JOIN inventario i ON i.sucursal_id = s.id
WHERE s.activo = true
GROUP BY s.id, s.nombre
ORDER BY s.nombre;

