-- Ajustar índice único de cajas para permitir múltiples cajas abiertas (una por sucursal)
-- Eliminar el índice anterior que incluía usuario_id
DROP INDEX IF EXISTS idx_caja_abierta_unica;

-- Crear nuevo índice que solo permite una caja abierta por sucursal/fecha
-- Esto permite que diferentes usuarios abran cajas en diferentes sucursales
-- pero solo una caja abierta por sucursal al mismo tiempo
CREATE UNIQUE INDEX IF NOT EXISTS idx_caja_abierta_unica 
  ON apertura_cierre_caja(sucursal_id, fecha) 
  WHERE estado = 'abierta';

COMMENT ON INDEX idx_caja_abierta_unica IS 'Permite solo una caja abierta por sucursal y fecha, permitiendo múltiples cajas abiertas en diferentes sucursales simultáneamente';

