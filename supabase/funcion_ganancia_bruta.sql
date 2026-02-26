-- Función para calcular ganancia bruta por período
-- Calcula la ganancia bruta basada en detalles_venta e inventario (precio_compra vs precio_venta)

CREATE OR REPLACE FUNCTION calcular_ganancia_bruta_periodo(
  p_fecha_inicio date,
  p_fecha_fin date,
  p_sucursal_id uuid DEFAULT NULL
)
RETURNS TABLE (
  fecha date,
  total_ventas numeric,
  total_ganancia_bruta numeric,
  cantidad_productos bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    DATE(v.created_at) as fecha,
    COALESCE(SUM(v.total), 0) as total_ventas,
    COALESCE(SUM(
      (dv.precio_unitario - COALESCE(inv.precio_compra, 0)) * dv.cantidad
    ), 0) as total_ganancia_bruta,
    COUNT(DISTINCT dv.medicamento_id) as cantidad_productos
  FROM ventas v
  INNER JOIN detalles_venta dv ON v.id = dv.venta_id
  INNER JOIN inventario inv ON 
    inv.medicamento_id = dv.medicamento_id 
    AND inv.sucursal_id = v.sucursal_id
    AND inv.lote_id = dv.lote_id
  WHERE 
    DATE(v.created_at) >= p_fecha_inicio
    AND DATE(v.created_at) <= p_fecha_fin
    AND (p_sucursal_id IS NULL OR v.sucursal_id = p_sucursal_id)
  GROUP BY DATE(v.created_at)
  ORDER BY fecha;
END;
$$ LANGUAGE plpgsql;

-- Función para obtener resumen de ganancia bruta (total)
CREATE OR REPLACE FUNCTION obtener_ganancia_bruta_resumen(
  p_dias integer DEFAULT 7,
  p_sucursal_id uuid DEFAULT NULL
)
RETURNS TABLE (
  total_ventas numeric,
  total_ganancia_bruta numeric,
  margen_ganancia numeric
) AS $$
DECLARE
  v_fecha_inicio date;
BEGIN
  v_fecha_inicio := CURRENT_DATE - p_dias;
  
  RETURN QUERY
  SELECT 
    COALESCE(SUM(v.total), 0) as total_ventas,
    COALESCE(SUM(
      (dv.precio_unitario - COALESCE(inv.precio_compra, 0)) * dv.cantidad
    ), 0) as total_ganancia_bruta,
    CASE 
      WHEN SUM(v.total) > 0 THEN
        (SUM((dv.precio_unitario - COALESCE(inv.precio_compra, 0)) * dv.cantidad) / SUM(v.total)) * 100
      ELSE 0
    END as margen_ganancia
  FROM ventas v
  INNER JOIN detalles_venta dv ON v.id = dv.venta_id
  INNER JOIN inventario inv ON 
    inv.medicamento_id = dv.medicamento_id 
    AND inv.sucursal_id = v.sucursal_id
    AND inv.lote_id = dv.lote_id
  WHERE 
    DATE(v.created_at) >= v_fecha_inicio
    AND (p_sucursal_id IS NULL OR v.sucursal_id = p_sucursal_id);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calcular_ganancia_bruta_periodo IS 'Calcula la ganancia bruta por día en un rango de fechas';
COMMENT ON FUNCTION obtener_ganancia_bruta_resumen IS 'Obtiene un resumen de ganancia bruta para los últimos N días';

