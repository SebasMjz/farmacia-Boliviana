import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { ArrowLeft, Warehouse, Search } from 'lucide-react';

type Inventario = Database['public']['Tables']['inventario']['Row'];
type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];
type Almacen = Database['public']['Tables']['almacenes']['Row'];
type Lote = Database['public']['Tables']['lotes_medicamentos']['Row'];

interface InventarioCompleto extends Inventario {
  medicamento: Medicamento | null;
  lote: Lote | null;
}

interface GestionInventarioProps {
  sucursalId: string;
  almacenId: string;
  onBack: () => void;
}

// Función helper para formatear fechas a dd/mm/yyyy
const formatearFecha = (fecha: string | null) => {
  if (!fecha) return 'N/A';
  const date = new Date(fecha);
  const dia = date.getDate().toString().padStart(2, '0');
  const mes = (date.getMonth() + 1).toString().padStart(2, '0');
  const año = date.getFullYear();
  return `${dia}/${mes}/${año}`;
};

export default function GestionInventario({ sucursalId, almacenId, onBack }: GestionInventarioProps) {
  const [inventario, setInventario] = useState<InventarioCompleto[]>([]);
  const [sucursal, setSucursal] = useState<Sucursal | null>(null);
  const [almacen, setAlmacen] = useState<Almacen | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadData();
  }, [sucursalId, almacenId]);

  const loadData = async () => {
    try {
      // Cargar información de sucursal y almacén
      const [sucursalRes, almacenRes] = await Promise.all([
        supabase.from('sucursales').select('*').eq('id', sucursalId).single(),
        supabase.from('almacenes').select('*').eq('id', almacenId).single(),
      ]);

      // @ts-ignore - Supabase type inference issue
      if (sucursalRes.data) setSucursal(sucursalRes.data);
      // @ts-ignore - Supabase type inference issue
      if (almacenRes.data) setAlmacen(almacenRes.data);

      // Cargar inventario con información de medicamentos y lotes
      const { data: inventarioData, error } = await supabase
        .from('inventario')
        .select(`
          *,
          medicamento:medicamentos(*),
          lote:lotes_medicamentos(*)
        `)
        .eq('almacen_id', almacenId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // @ts-ignore - Supabase type inference issue
      setInventario(inventarioData || []);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filtrar inventario por término de búsqueda
  const filteredInventario = inventario.filter(item => {
    const searchLower = searchTerm.toLowerCase();
    return (
      item.medicamento?.nombre_comercial?.toLowerCase().includes(searchLower) ||
      item.medicamento?.nombre_generico?.toLowerCase().includes(searchLower) ||
      item.lote?.codigo_lote?.toLowerCase().includes(searchLower)
    );
  });

  // Calcular productos con stock bajo
  const stockBajo = filteredInventario.filter(item => item.stock_actual <= item.stock_minimo).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando inventario...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Volver a Almacenes</span>
        </button>

        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <span>{sucursal?.nombre}</span>
            <span>→</span>
            <span>{almacen?.nombre}</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Inventario del Almacén</h1>
          {almacen?.descripcion && (
            <p className="text-sm text-gray-600 mt-1">{almacen.descripcion}</p>
          )}
        </div>
      </div>

      {/* Búsqueda */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Buscar medicamento o lote..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Inventario */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">
            Productos en Inventario ({filteredInventario.length})
          </h2>
          {stockBajo > 0 && (
            <span className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-sm font-medium">
              {stockBajo} con stock bajo
            </span>
          )}
        </div>

        {filteredInventario.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Warehouse className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium mb-2">No hay productos en este almacén</p>
            <p className="text-sm">Los productos se registran desde "Entrada de Productos"</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Medicamento</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Lote</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Vencimiento</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Stock</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filteredInventario.map(item => {
                  const esStockBajo = item.stock_actual <= item.stock_minimo;
                  return (
                    <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div>
                          <p className="font-medium text-gray-900">
                            {item.medicamento?.nombre_comercial || 'N/A'}
                          </p>
                          {item.medicamento?.nombre_generico && (
                            <p className="text-xs text-gray-500">{item.medicamento.nombre_generico}</p>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-700">
                        {item.lote?.codigo_lote || 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-gray-700">
                        {formatearFecha(item.lote?.fecha_vencimiento || null)}
                      </td>
                      <td className="py-3 px-4">
                        <div>
                          <span className={`font-bold ${esStockBajo ? 'text-orange-600' : 'text-gray-900'}`}>
                            {item.stock_actual}
                          </span>
                          <span className="text-xs text-gray-500"> / {item.stock_minimo} mín</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          esStockBajo
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {esStockBajo ? 'Stock Bajo' : 'Normal'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
