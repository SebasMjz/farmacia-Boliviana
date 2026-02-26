-- ============================================
-- Script: Fix Almacenes RLS
-- Descripción: Deshabilita RLS para almacenes (autenticación custom)
-- Fecha: 2026-01-02
-- ============================================

-- Eliminar todas las políticas existentes
DROP POLICY IF EXISTS "Usuarios pueden ver almacenes" ON public.almacenes;
DROP POLICY IF EXISTS "Admins pueden insertar almacenes" ON public.almacenes;
DROP POLICY IF EXISTS "Admins pueden actualizar almacenes" ON public.almacenes;
DROP POLICY IF EXISTS "Admins pueden eliminar almacenes" ON public.almacenes;

-- Deshabilitar RLS completamente (no se usa auth de Supabase)
ALTER TABLE public.almacenes DISABLE ROW LEVEL SECURITY;

-- Verificar que RLS esté deshabilitado
SELECT 
    schemaname, 
    tablename, 
    rowsecurity
FROM pg_tables 
WHERE tablename = 'almacenes';
