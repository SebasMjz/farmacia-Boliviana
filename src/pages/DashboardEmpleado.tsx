import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  DollarSign,
  X,
  Check
} from 'lucide-react';

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Inventario = Database['public']['Tables']['inventario']['Row'];
type Lote = Database['public']['Tables']['lotes_medicamentos']['Row'];

interface InventarioConLote extends Inventario {
  lote: Lote | null;
}

interface VentaDetalle {
  medicamento: Medicamento;
  cantidad: number;
  subtotal: number;
}

export default function DashboardEmpleado() {
  const { usuario } = useAuth();
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [inventario, setInventario] = useState<InventarioConLote[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [carrito, setCarrito] = useState<VentaDetalle[]>([]);
  const [loading, setLoading] = useState(false);
  const [ventasHoy, setVentasHoy] = useState(0);
  const [cajaAbierta, setCajaAbierta] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Cargar medicamentos activos
      const { data: medicamentosData, error: medicamentosError } = await supabase
        .from('medicamentos')
        .select('*')
        .eq('activo', true)
        .order('nombre_comercial');

      if (medicamentosError) throw medicamentosError;
      setMedicamentos(medicamentosData || []);

      // Cargar inventario de la sucursal del usuario
      if (usuario?.sucursal_id) {
        const { data: inventarioData, error: inventarioError } = await supabase
          .from('inventario')
          .select(`
            *,
            lote:lotes_medicamentos(*)
          `)
          .eq('sucursal_id', usuario.sucursal_id)
          .gt('stock_actual', 0);

        if (inventarioError) throw inventarioError;
        setInventario((inventarioData || []) as InventarioConLote[]);
      }

      // Cargar ventas del día
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const { data: ventasHoyData, error: ventasHoyError } = await supabase
        .from('ventas')
        .select('total')
        .gte('created_at', hoy.toISOString())
        .eq('usuario_id', usuario?.id || '');

      if (ventasHoyError) throw ventasHoyError;
      const totalHoy = ((ventasHoyData || []) as Array<{ total: number }>).reduce(
        (sum, v) => sum + (v.total || 0),
        0
      );
      setVentasHoy(totalHoy);

      // Cargar caja abierta
      if (usuario) {
        const hoyStr = new Date().toISOString().split('T')[0];
        const { data: cajaData } = await supabase
          .from('apertura_cierre_caja')
          .select('*')
          .eq('usuario_id', usuario.id)
          .eq('fecha', hoyStr)
          .eq('estado', 'abierta')
          .maybeSingle();
        setCajaAbierta(cajaData);
      }
    } catch (error) {
      console.error('Error al cargar datos:', error);
    }
  };

  const getStockDisponible = (medicamentoId: string): number => {
    return inventario
      .filter(i => i.medicamento_id === medicamentoId)
      .reduce((sum, fila) => sum + fila.stock_actual, 0);
  };

  const obtenerInventarioOrdenado = (medicamentoId: string) => {
    return inventario
      .filter(i => i.medicamento_id === medicamentoId)
      .sort((a, b) => {
        const fechaA = a.lote?.fecha_vencimiento
          ? new Date(a.lote.fecha_vencimiento).getTime()
          : Number.MAX_SAFE_INTEGER;
        const fechaB = b.lote?.fecha_vencimiento
          ? new Date(b.lote.fecha_vencimiento).getTime()
          : Number.MAX_SAFE_INTEGER;
        return fechaA - fechaB;
      });
  };

  const distribuirLotes = (medicamentoId: string, cantidad: number) => {
    let restante = cantidad;
    const filas = obtenerInventarioOrdenado(medicamentoId);
    const asignaciones: { inventarioId: string; loteId: string; cantidad: number; stockRestante: number }[] = [];

    for (const fila of filas) {
      if (restante <= 0) break;
      if (fila.stock_actual <= 0) continue;
      const usar = Math.min(restante, fila.stock_actual);
      asignaciones.push({
        inventarioId: fila.id,
        loteId: fila.lote_id,
        cantidad: usar,
        stockRestante: fila.stock_actual - usar,
      });
      restante -= usar;
    }

    if (restante > 0) {
      throw new Error('No hay stock suficiente para completar la venta.');
    }

    return asignaciones;
  };

  const filteredMedicamentos = medicamentos.filter(m => {
    const matchesSearch =
      m.nombre_comercial.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.nombre_generico?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.codigo_barra?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Solo mostrar medicamentos con stock disponible
    const stock = getStockDisponible(m.id);
    return matchesSearch && stock > 0;
  });

  const agregarAlCarrito = (medicamento: Medicamento) => {
    const stock = getStockDisponible(medicamento.id);
    if (stock === 0) {
      alert('No hay stock disponible');
      return;
    }

    const existente = carrito.find(item => item.medicamento.id === medicamento.id);

    if (existente) {
      if (existente.cantidad >= stock) {
        alert('No hay suficiente stock disponible');
        return;
      }
      setCarrito(
        carrito.map(item =>
          item.medicamento.id === medicamento.id
            ? {
                ...item,
                cantidad: item.cantidad + 1,
                subtotal: (item.cantidad + 1) * medicamento.precio_venta,
              }
            : item
        )
      );
    } else {
      setCarrito([
        ...carrito,
        {
          medicamento,
          cantidad: 1,
          subtotal: medicamento.precio_venta,
        },
      ]);
    }
  };

  const actualizarCantidad = (medicamentoId: string, cantidad: number) => {
    const item = carrito.find(i => i.medicamento.id === medicamentoId);
    if (!item) return;

    if (cantidad <= 0) {
      eliminarDelCarrito(medicamentoId);
      return;
    }

    if (cantidad > getStockDisponible(item.medicamento.id)) {
      alert('No hay suficiente stock disponible');
      return;
    }

    setCarrito(
      carrito.map(item =>
        item.medicamento.id === medicamentoId
          ? {
              ...item,
              cantidad,
              subtotal: cantidad * item.medicamento.precio_venta,
            }
          : item
      )
    );
  };

  const eliminarDelCarrito = (medicamentoId: string) => {
    setCarrito(carrito.filter(item => item.medicamento.id !== medicamentoId));
  };

  const calcularTotal = () => {
    return carrito.reduce((total, item) => total + item.subtotal, 0);
  };

  const confirmarVenta = async () => {
    if (carrito.length === 0) {
      alert('El carrito está vacío');
      return;
    }

    if (!confirm(`¿Confirmar venta por $${calcularTotal().toFixed(2)}?`)) return;

    setLoading(true);

    try {
      const sucursalVenta = usuario?.sucursal_id;
      if (!sucursalVenta) {
        alert('No tienes una sucursal asignada. Contacta al administrador.');
        setLoading(false);
        return;
      }

      const hoy = new Date().toISOString().split('T')[0];
      const { data: cajaAbierta, error: cajaError } = await supabase
        .from('apertura_cierre_caja')
        .select('id')
        .eq('usuario_id', usuario!.id)
        .eq('sucursal_id', sucursalVenta)
        .eq('fecha', hoy)
        .eq('estado', 'abierta')
        .maybeSingle();

      if (cajaError) throw cajaError;
      if (!cajaAbierta) {
        alert('Debes abrir tu caja antes de registrar ventas.');
        setLoading(false);
        return;
      }

      const ventaData: Database['public']['Tables']['ventas']['Insert'] = {
        usuario_id: usuario!.id,
        total: calcularTotal(),
        sucursal_id: sucursalVenta,
      };

      const { data: ventaResult, error: ventaError } = await supabase
        .from('ventas')
        // @ts-expect-error - Supabase type inference issue
        .insert([ventaData])
        .select()
        .single();

      if (ventaError) throw ventaError;

      const detallesVenta: Database['public']['Tables']['detalles_venta']['Insert'][] = [];
      const actualizaciones: { inventarioId: string; stockRestante: number }[] = [];

      for (const item of carrito) {
        const asignaciones = distribuirLotes(item.medicamento.id, item.cantidad);
        asignaciones.forEach(asign => {
          // Buscar el precio_venta del inventario (lote) específico
          const inventarioItem = inventario.find(inv => inv.id === asign.inventarioId);
          const precioVenta = inventarioItem?.precio_venta || item.medicamento.precio_venta;
          
          detallesVenta.push({
            venta_id: (ventaResult as { id: string }).id,
            medicamento_id: item.medicamento.id,
            lote_id: asign.loteId,
            cantidad: asign.cantidad,
            precio_unitario: precioVenta,
            subtotal: asign.cantidad * precioVenta,
          });
          actualizaciones.push({
            inventarioId: asign.inventarioId,
            stockRestante: asign.stockRestante,
          });
        });
      }

      const { error: detallesError } = await supabase
        .from('detalles_venta')
        // @ts-expect-error - Supabase type inference issue
        .insert(detallesVenta);

      if (detallesError) throw detallesError;

      for (const upd of actualizaciones) {
        const { error: updateError } = await supabase
          .from('inventario')
          // @ts-expect-error - Supabase type inference issue
          .update({ stock_actual: upd.stockRestante })
          .eq('id', upd.inventarioId);

        if (updateError) {
          console.error('Error al actualizar inventario:', updateError);
        }
      }

      alert('Venta registrada exitosamente');
      setCarrito([]);
      setSearchTerm('');
      loadData();
    } catch (error) {
      console.error('Error al registrar venta:', error);
      alert('Error al registrar la venta. Por favor, intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header con resumen rápido */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Ventas Hoy</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                ${ventasHoy.toFixed(2)}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-emerald-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Items en Carrito</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{carrito.length}</p>
            </div>
            <ShoppingCart className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        {cajaAbierta && (
          <div className="bg-emerald-50 rounded-lg shadow-sm border-2 border-emerald-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-emerald-700">Caja Abierta</p>
                <p className="text-xl font-bold text-emerald-900 mt-1">
                  ${cajaAbierta.monto_apertura.toFixed(2)}
                </p>
              </div>
              <Check className="w-8 h-8 text-emerald-600" />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel de búsqueda y medicamentos */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Buscar medicamento por nombre, genérico o código de barras..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                autoFocus
              />
            </div>
          </div>

          <div className="max-h-[600px] overflow-y-auto">
            {filteredMedicamentos.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                {searchTerm ? 'No se encontraron medicamentos' : 'Busca un medicamento para comenzar'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {filteredMedicamentos.map(medicamento => {
                  const stock = getStockDisponible(medicamento.id);
                  const enCarrito = carrito.find(item => item.medicamento.id === medicamento.id);
                  return (
                    <div
                      key={medicamento.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        enCarrito
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                      onClick={() => agregarAlCarrito(medicamento)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{medicamento.nombre_comercial}</p>
                          {medicamento.nombre_generico && (
                            <p className="text-sm text-gray-600">{medicamento.nombre_generico}</p>
                          )}
                          <div className="flex items-center gap-4 mt-1">
                            <span className="text-sm font-bold text-emerald-600">
                              ${medicamento.precio_venta.toFixed(2)}
                            </span>
                            <span className="text-xs text-gray-500">
                              Stock: {stock}
                            </span>
                          </div>
                        </div>
                        {enCarrito && (
                          <div className="ml-4 flex items-center gap-2">
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                actualizarCantidad(medicamento.id, enCarrito.cantidad - 1);
                              }}
                              className="p-1 text-emerald-600 hover:bg-emerald-100 rounded"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-bold text-emerald-600 w-8 text-center">
                              {enCarrito.cantidad}
                            </span>
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                actualizarCantidad(medicamento.id, enCarrito.cantidad + 1);
                              }}
                              className="p-1 text-emerald-600 hover:bg-emerald-100 rounded"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Panel del carrito */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Carrito de Venta</h2>
            {carrito.length > 0 && (
              <button
                onClick={() => setCarrito([])}
                className="text-sm text-red-600 hover:text-red-700"
              >
                Limpiar
              </button>
            )}
          </div>

          {carrito.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <ShoppingCart className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>El carrito está vacío</p>
              <p className="text-sm mt-1">Busca y selecciona medicamentos</p>
            </div>
          ) : (
            <>
              <div className="space-y-2 max-h-[400px] overflow-y-auto mb-4">
                {carrito.map(item => (
                  <div
                    key={item.medicamento.id}
                    className="p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm text-gray-900">
                          {item.medicamento.nombre_comercial}
                        </p>
                        <p className="text-xs text-gray-600 mt-1">
                          ${item.medicamento.precio_venta.toFixed(2)} x {item.cantidad}
                        </p>
                      </div>
                      <button
                        onClick={() => eliminarDelCarrito(item.medicamento.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded ml-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => actualizarCantidad(item.medicamento.id, item.cantidad - 1)}
                          className="p-1 text-gray-600 hover:bg-gray-200 rounded"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-gray-900 w-8 text-center">
                          {item.cantidad}
                        </span>
                        <button
                          onClick={() => actualizarCantidad(item.medicamento.id, item.cantidad + 1)}
                          className="p-1 text-gray-600 hover:bg-gray-200 rounded"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="font-bold text-emerald-600">
                        ${item.subtotal.toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-lg font-bold text-gray-900">Total:</span>
                  <span className="text-2xl font-bold text-emerald-600">
                    ${calcularTotal().toFixed(2)}
                  </span>
                </div>
                <button
                  onClick={confirmarVenta}
                  disabled={loading || carrito.length === 0}
                  className="w-full bg-emerald-600 text-white py-3 rounded-lg font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    'Procesando...'
                  ) : (
                    <>
                      <Check className="w-5 h-5" />
                      Confirmar Venta
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

