import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { Package, Search, AlertTriangle, Plus, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type Inventario = Database['public']['Tables']['inventario']['Row'];
type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];
type Lote = Database['public']['Tables']['lotes_medicamentos']['Row'];
type Almacen = Database['public']['Tables']['almacenes']['Row'];

interface InventarioCompleto extends Inventario {
  medicamento: Medicamento | null;
  sucursal: Sucursal | null;
  lote: Lote | null;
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

export default function Inventario() {
  const { usuario } = useAuth();
  const [inventario, setInventario] = useState<InventarioCompleto[]>([]);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSucursalId, setSelectedSucursalId] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const itemsPerPage = 10;
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    medicamento_id: '',
    sucursal_id: '',
    almacen_id: '',
    codigo_lote: '',
    fecha_vencimiento: '',
    notas: '',
    cantidad_entrada: 0,
    stock_minimo: 10,
    precio_compra: 0,
    precio_venta: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Cargar inventario con relaciones
      const { data: inventarioData, error: inventarioError } = await supabase
        .from('inventario')
        .select(`
          *,
          medicamento:medicamentos(*),
          sucursal:sucursales(*),
          lote:lotes_medicamentos(*)
        `)
        .order('created_at', { ascending: false });

      if (inventarioError) throw inventarioError;
      setInventario((inventarioData || []) as InventarioCompleto[]);

      // Cargar medicamentos
      const { data: medicamentosData, error: medicamentosError } = await supabase
        .from('medicamentos')
        .select('*')
        .eq('activo', true)
        .order('nombre_comercial');

      if (medicamentosError) throw medicamentosError;
      setMedicamentos(medicamentosData || []);

      // Cargar sucursales
      const { data: sucursalesData, error: sucursalesError } = await supabase
        .from('sucursales')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      if (sucursalesError) throw sucursalesError;
      setSucursales(sucursalesData || []);

      // Cargar almacenes
      const { data: almacenesData, error: almacenesError } = await supabase
        .from('almacenes')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      if (almacenesError) throw almacenesError;
      setAlmacenes(almacenesData || []);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  // Establecer sucursal por defecto
  useEffect(() => {
    if (sucursales.length > 0 && !selectedSucursalId) {
      setSelectedSucursalId(sucursales[0].id);
    }
  }, [sucursales]);

  // Resetear página cuando cambia la búsqueda o sucursal
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedSucursalId]);

  // Filtrar inventario por búsqueda y sucursal seleccionada
  const filteredInventario = inventario.filter(item => {
    const matchSearch = searchTerm === '' || 
      item.medicamento?.nombre_comercial?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.medicamento?.nombre_generico?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchSucursal = !selectedSucursalId || item.sucursal_id === selectedSucursalId;
    
    return matchSearch && matchSucursal;
  });

  const stockBajo = filteredInventario.filter(item => item.stock_actual <= item.stock_minimo).length;
  const sucursalActual = sucursales.find(s => s.id === selectedSucursalId);

  // Paginación
  const totalPages = Math.ceil(filteredInventario.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = filteredInventario.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando inventario...</div>
      </div>
    );
  }

  const handleOpenForm = () => {
    setFormError('');
    const sucursalId = usuario?.sucursal_id || selectedSucursalId || '';
    // Buscar el primer almacén activo de la sucursal seleccionada
    const almacenPredeterminado = almacenes.find(a => a.sucursal_id === sucursalId);
    
    setFormData({
      medicamento_id: '',
      sucursal_id: sucursalId,
      almacen_id: almacenPredeterminado?.id || '',
      codigo_lote: '',
      fecha_vencimiento: '',
      notas: '',
      cantidad_entrada: 0,
      stock_minimo: 10,
      precio_compra: 0,
      precio_venta: 0,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formData.medicamento_id || !formData.sucursal_id || !formData.codigo_lote) {
      setFormError('Completa todos los campos obligatorios');
      return;
    }

    if (formData.cantidad_entrada <= 0) {
      setFormError('La cantidad debe ser mayor a 0');
      return;
    }

    try {
      // Buscar o crear el lote
      const { data: loteExistente } = await supabase
        .from('lotes_medicamentos')
        .select('*')
        .eq('medicamento_id', formData.medicamento_id)
        .eq('codigo_lote', formData.codigo_lote)
        .maybeSingle();

      let loteId = loteExistente?.id;
      if (!loteId) {
        const { data: nuevoLote, error: loteError } = await supabase
          .from('lotes_medicamentos')
          .insert([{
            medicamento_id: formData.medicamento_id,
            codigo_lote: formData.codigo_lote,
            fecha_vencimiento: formData.fecha_vencimiento || null,
            notas: formData.notas || null,
          }])
          .select()
          .single();

        if (loteError) throw loteError;
        loteId = nuevoLote?.id;
      }

      if (!loteId) {
        throw new Error('No se pudo registrar el lote.');
      }

      // Verificar si ya existe inventario para este lote en esta sucursal y almacén
      const { data: inventarioExistente } = await supabase
        .from('inventario')
        .select('*')
        .eq('medicamento_id', formData.medicamento_id)
        .eq('sucursal_id', formData.sucursal_id)
        .eq('almacen_id', formData.almacen_id || null)
        .eq('lote_id', loteId)
        .maybeSingle();

      if (inventarioExistente) {
        // Actualizar stock existente
        const nuevoStock = inventarioExistente.stock_actual + formData.cantidad_entrada;
        await supabase
          .from('inventario')
          .update({
            stock_actual: nuevoStock,
            precio_compra: formData.precio_compra,
            precio_venta: formData.precio_venta,
            stock_minimo: formData.stock_minimo,
          })
          .eq('id', inventarioExistente.id);
      } else {
        // Crear nuevo registro de inventario
        await supabase.from('inventario').insert([{
          medicamento_id: formData.medicamento_id,
          sucursal_id: formData.sucursal_id,
          almacen_id: formData.almacen_id || null,
          stock_actual: formData.cantidad_entrada,
          stock_minimo: formData.stock_minimo,
          precio_compra: formData.precio_compra,
          precio_venta: formData.precio_venta,
          lote_id: loteId,
        }]);
      }

      // Registrar movimiento de inventario
      if (usuario?.id) {
        await supabase.from('movimientos_inventario').insert([{
          medicamento_id: formData.medicamento_id,
          tipo: 'entrada',
          cantidad: formData.cantidad_entrada,
          destino_id: formData.sucursal_id,
          precio_unitario: formData.precio_compra,
          observaciones: `Lote: ${formData.codigo_lote}`,
          usuario_id: usuario.id,
        }]);
      }

      setShowForm(false);
      loadData();
    } catch (error: any) {
      console.error('Error al registrar lote:', error);
      setFormError(error.message || 'Error al registrar el lote');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Inventario</h1>
        <button
          onClick={handleOpenForm}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Registrar Lote
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Nuevo lote / stock</h2>
            <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 bg-red-50 text-red-700 px-4 py-2 rounded">{formError}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Medicamento *</label>
                <select
                  value={formData.medicamento_id}
                  onChange={(e) => setFormData({ ...formData, medicamento_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  required
                >
                  <option value="">Seleccione...</option>
                  {medicamentos.map(m => (
                    <option key={m.id} value={m.id}>{m.nombre_comercial}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal *</label>
                <select
                  value={formData.sucursal_id}
                  onChange={(e) => {
                    const nuevaSucursalId = e.target.value;
                    const primerAlmacen = almacenes.find(a => a.sucursal_id === nuevaSucursalId);
                    setFormData({ 
                      ...formData, 
                      sucursal_id: nuevaSucursalId,
                      almacen_id: primerAlmacen?.id || ''
                    });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  required
                >
                  <option value="">Seleccione...</option>
                  {sucursales.map(s => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Almacén *</label>
                <select
                  value={formData.almacen_id}
                  onChange={(e) => setFormData({ ...formData, almacen_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  required
                  disabled={!formData.sucursal_id}
                >
                  <option value="">Seleccione...</option>
                  {almacenes
                    .filter(a => a.sucursal_id === formData.sucursal_id)
                    .map(a => (
                      <option key={a.id} value={a.id}>{a.nombre}</option>
                    ))}
                </select>
                {!formData.sucursal_id && (
                  <p className="mt-1 text-xs text-gray-500">Primero seleccione una sucursal</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código de Lote *</label>
                <input
                  type="text"
                  value={formData.codigo_lote}
                  onChange={(e) => setFormData({ ...formData, codigo_lote: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Vencimiento</label>
                <input
                  type="date"
                  value={formData.fecha_vencimiento}
                  onChange={(e) => setFormData({ ...formData, fecha_vencimiento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cantidad a Ingresar *
                  <span className="text-xs text-gray-500 ml-2">(unidades que ingresan al inventario)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={formData.cantidad_entrada}
                  onChange={(e) => setFormData({ ...formData, cantidad_entrada: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="Ej: 100"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stock Mínimo *
                  <span className="text-xs text-gray-500 ml-2">(alerta cuando stock llegue a este nivel)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.stock_minimo}
                  onChange={(e) => setFormData({ ...formData, stock_minimo: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="Ej: 10"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Precio de Compra (Bs) *
                  <span className="text-xs text-gray-500 ml-2">(precio al que compraste)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formData.precio_compra}
                  onChange={(e) => setFormData({ ...formData, precio_compra: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="Ej: 5.50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Precio de Venta (Bs) *
                  <span className="text-xs text-gray-500 ml-2">(precio al que venderás)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formData.precio_venta}
                  onChange={(e) => setFormData({ ...formData, precio_venta: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="Ej: 8.00"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas Adicionales
                <span className="text-xs text-gray-500 ml-2">(opcional)</span>
              </label>
              <textarea
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="Información adicional sobre el lote..."
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                <strong>📋 Información:</strong> Si el lote ya existe en esta sucursal, la cantidad se sumará al stock actual.
                Se registrará automáticamente el movimiento de entrada al inventario.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Selector de Sucursal tipo tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-2">
        <div className="flex gap-2 overflow-x-auto">
          {sucursales.map(sucursal => {
            const inventarioSucursal = inventario.filter(item => item.sucursal_id === sucursal.id);
            const stockBajoSucursal = inventarioSucursal.filter(item => item.stock_actual <= item.stock_minimo).length;
            
            return (
              <button
                key={sucursal.id}
                onClick={() => setSelectedSucursalId(sucursal.id)}
                className={`flex-shrink-0 px-6 py-3 rounded-lg font-medium transition-all ${
                  selectedSucursalId === sucursal.id
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  <div className="text-left">
                    <p className="font-semibold">{sucursal.nombre}</p>
                    <p className={`text-xs ${
                      selectedSucursalId === sucursal.id ? 'text-emerald-100' : 'text-gray-500'
                    }`}>
                      {inventarioSucursal.length} productos
                      {stockBajoSucursal > 0 && ` • ${stockBajoSucursal} bajo`}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtro de búsqueda */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Buscar medicamento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Alertas de stock bajo */}
      {stockBajo > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            <h3 className="font-bold text-orange-900">
              {stockBajo} producto(s) con stock bajo en {sucursalActual?.nombre}
            </h3>
          </div>
        </div>
      )}

      {/* Tabla de inventario */}
      {!selectedSucursalId || filteredInventario.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="text-center py-8 text-gray-500">
            {searchTerm ? 'No se encontraron medicamentos' : selectedSucursalId ? 'No hay inventario registrado en esta sucursal' : 'Selecciona una sucursal'}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {/* Encabezado de sucursal */}
          <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 px-6 py-4 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Package className="w-6 h-6 text-white" />
                <div>
                  <h2 className="text-xl font-bold text-white">{sucursalActual?.nombre}</h2>
                  <p className="text-sm text-emerald-100">{sucursalActual?.direccion}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-emerald-100">Total productos</p>
                <p className="text-2xl font-bold text-white">{filteredInventario.length}</p>
              </div>
            </div>
          </div>

          {/* Tabla */}
          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Medicamento</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Lote</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Vencimiento</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Stock Actual</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Stock Mínimo</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {currentItems.map(item => {
                    const esStockBajo = item.stock_actual <= item.stock_minimo;
                    return (
                      <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-gray-400" />
                            <div>
                              <p className="font-medium text-gray-900">
                                {item.medicamento?.nombre_comercial || 'N/A'}
                              </p>
                              {item.medicamento?.nombre_generico && (
                                <p className="text-xs text-gray-500">{item.medicamento.nombre_generico}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-700">
                          {item.lote?.codigo_lote || 'N/A'}
                        </td>
                        <td className="py-3 px-4 text-gray-700">
                          {formatearFecha(item.lote?.fecha_vencimiento || null)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`font-bold ${
                            esStockBajo ? 'text-orange-600' : 'text-gray-900'
                          }`}>
                            {item.stock_actual}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-700">{item.stock_minimo}</td>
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

            {/* Paginación */}
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
                <div className="text-sm text-gray-700">
                  Mostrando {startIndex + 1} a {Math.min(endIndex, filteredInventario.length)} de {filteredInventario.length} productos
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  
                  <div className="flex gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                      // Mostrar primeras 2, últimas 2 y página actual con vecinas
                      if (
                        page === 1 ||
                        page === 2 ||
                        page === totalPages ||
                        page === totalPages - 1 ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={page}
                            onClick={() => goToPage(page)}
                            className={`w-10 h-10 rounded-lg font-medium transition-colors ${
                              currentPage === page
                                ? 'bg-emerald-600 text-white'
                                : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        );
                      } else if (page === currentPage - 2 || page === currentPage + 2) {
                        return <span key={page} className="px-2 text-gray-400">...</span>;
                      }
                      return null;
                    })}
                  </div>

                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

