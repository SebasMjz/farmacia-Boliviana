-- ============================================
-- Script: Agregar Almacenes y Limpiar Código de Barra
-- Descripción: Crea tabla de almacenes, modifica inventario y elimina codigo_barra
-- Fecha: 2026-01-02
-- ============================================

-- 1. Crear tabla de almacenes
CREATE TABLE IF NOT EXISTS public.almacenes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sucursal_id UUID NOT NULL REFERENCES public.sucursales(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    descripcion TEXT,
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Agregar índices para almacenes
CREATE INDEX IF NOT EXISTS idx_almacenes_sucursal_id ON public.almacenes(sucursal_id);
CREATE INDEX IF NOT EXISTS idx_almacenes_activo ON public.almacenes(activo);

-- 3. Agregar columna almacen_id a inventario
ALTER TABLE public.inventario 
ADD COLUMN IF NOT EXISTS almacen_id UUID REFERENCES public.almacenes(id) ON DELETE CASCADE;

-- 4. Crear índice para almacen_id en inventario
CREATE INDEX IF NOT EXISTS idx_inventario_almacen_id ON public.inventario(almacen_id);

-- 5. Eliminar columna codigo_barra de medicamentos
ALTER TABLE public.medicamentos 
DROP COLUMN IF EXISTS codigo_barra;

-- 6. Habilitar RLS en almacenes
ALTER TABLE public.almacenes ENABLE ROW LEVEL SECURITY;

-- 7. Crear políticas RLS para almacenes
DROP POLICY IF EXISTS "Usuarios pueden ver almacenes" ON public.almacenes;
CREATE POLICY "Usuarios pueden ver almacenes"
    ON public.almacenes FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins pueden insertar almacenes" ON public.almacenes;
CREATE POLICY "Admins pueden insertar almacenes"
    ON public.almacenes FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() IN (
            SELECT id FROM public.usuarios WHERE rol = 'admin'
        )
    );

DROP POLICY IF EXISTS "Admins pueden actualizar almacenes" ON public.almacenes;
CREATE POLICY "Admins pueden actualizar almacenes"
    ON public.almacenes FOR UPDATE
    TO authenticated
    USING (
        auth.uid() IN (
            SELECT id FROM public.usuarios WHERE rol = 'admin'
        )
    )
    WITH CHECK (
        auth.uid() IN (
            SELECT id FROM public.usuarios WHERE rol = 'admin'
        )
    );

DROP POLICY IF EXISTS "Admins pueden eliminar almacenes" ON public.almacenes;
CREATE POLICY "Admins pueden eliminar almacenes"
    ON public.almacenes FOR DELETE
    TO authenticated
    USING (
        auth.uid() IN (
            SELECT id FROM public.usuarios WHERE rol = 'admin'
        )
    );

-- 8. Crear trigger para actualizar updated_at en almacenes
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_almacenes_updated_at ON public.almacenes;
CREATE TRIGGER update_almacenes_updated_at
    BEFORE UPDATE ON public.almacenes
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 9. Insertar almacén principal por defecto para cada sucursal existente
INSERT INTO public.almacenes (sucursal_id, nombre, descripcion)
SELECT 
    id,
    'Almacén Principal',
    'Almacén principal de ' || nombre
FROM public.sucursales
WHERE activo = true
ON CONFLICT DO NOTHING;

-- 10. Actualizar registros de inventario existentes con el almacén principal
UPDATE public.inventario i
SET almacen_id = a.id
FROM public.almacenes a
WHERE i.sucursal_id = a.sucursal_id
  AND a.nombre = 'Almacén Principal'
  AND i.almacen_id IS NULL;

-- 11. Comentarios para documentación
COMMENT ON TABLE public.almacenes IS 'Almacenes dentro de cada sucursal para organizar el inventario';
COMMENT ON COLUMN public.almacenes.sucursal_id IS 'Sucursal a la que pertenece el almacén';
COMMENT ON COLUMN public.almacenes.nombre IS 'Nombre del almacén (ej: Almacén Principal, Refrigerados, etc.)';
COMMENT ON COLUMN public.almacenes.descripcion IS 'Descripción opcional del almacén';
COMMENT ON COLUMN public.inventario.almacen_id IS 'Almacén específico donde se encuentra el stock';

-- Verificación
SELECT 'Script ejecutado correctamente' AS status;
SELECT 'Total de almacenes creados:' AS info, COUNT(*) AS cantidad FROM public.almacenes;
