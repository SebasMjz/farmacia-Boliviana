import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  DollarSign
} from 'lucide-react';

// Función helper para formatear fecha y hora a dd/mm/yyyy HH:mm
const formatearFechaHora = (fecha: string | null) => {
  if (!fecha) return 'N/A';
  const date = new Date(fecha);
  const dia = date.getDate().toString().padStart(2, '0');
  const mes = (date.getMonth() + 1).toString().padStart(2, '0');
  const año = date.getFullYear();
  const hora = date.getHours().toString().padStart(2, '0');
  const minuto = date.getMinutes().toString().padStart(2, '0');
  return `${dia}/${mes}/${año} ${hora}:${minuto}`;
};

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Inventario = Database['public']['Tables']['inventario']['Row'];
type Lote = Database['public']['Tables']['lotes_medicamentos']['Row'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];

interface InventarioConLote extends Inventario {
  lote: Lote | null;
}

interface VentaDetalle {
  medicamento: Medicamento;
  cantidad: number;
  subtotal: number;
}

interface VentaConDetalles {
  id: string;
  total: number;
  created_at: string;
  usuario: {
    nombre_completo: string;
  };
  detalles: Array<{
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
    medicamento: {
      nombre_comercial: string;
    };
  }>;
}

export default function Ventas() {
  const { usuario } = useAuth();
  const [mostrarNuevaVenta, setMostrarNuevaVenta] = useState(false);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [inventario, setInventario] = useState<InventarioConLote[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [carrito, setCarrito] = useState<VentaDetalle[]>([]);
  const [loading, setLoading] = useState(false);
  const [ventas, setVentas] = useState<VentaConDetalles[]>([]);
  const [loadingVentas, setLoadingVentas] = useState(true);
  const [selectedSucursal, setSelectedSucursal] = useState(usuario?.sucursal_id || '');

  useEffect(() => {
    loadMedicamentos();
    loadVentas();
  }, []);

  useEffect(() => {
    loadInventario();
  }, [selectedSucursal]);

useEffect(() => {
  if (usuario?.sucursal_id && !selectedSucursal) {
    setSelectedSucursal(usuario.sucursal_id);
  }
}, [usuario?.sucursal_id]);

  const loadMedicamentos = async () => {
    try {
      const { data, error } = await supabase
        .from('medicamentos')
        .select('*')
        .eq('activo', true)
        .order('nombre_comercial');

      if (error) throw error;
      setMedicamentos(data || []);
      if (sucursales.length === 0) {
        const { data: sucData } = await supabase
          .from('sucursales')
          .select('*')
          .eq('activo', true)
          .order('nombre');
        setSucursales((sucData || []) as Sucursal[]);
      }
      await loadInventario();
    } catch (error) {
      console.error('Error al cargar medicamentos:', error);
    }
  };

  const loadInventario = async () => {
    try {
      let query = supabase
        .from('inventario')
        .select(`
          *,
          lote:lotes_medicamentos(*)
        `)
        .gt('stock_actual', 0);

      const sucursalVenta = selectedSucursal || usuario?.sucursal_id;
      if (sucursalVenta) {
        query = query.eq('sucursal_id', sucursalVenta);
      }

      const { data, error } = await query;
      if (error) throw error;
      setInventario((data || []) as InventarioConLote[]);
    } catch (error) {
      console.error('Error al cargar inventario:', error);
    }
  };

  const getStockDisponible = (medicamentoId: string) => {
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

  const loadVentas = async () => {
    try {
      const { data: ventasData, error: ventasError } = await supabase
        .from('ventas')
        .select(`
          id,
          total,
          created_at,
          usuario:usuarios(nombre_completo)
        `)
        .order('created_at', { ascending: false })
        .limit(20);

      if (ventasError) throw ventasError;

      const ventasConDetalles = await Promise.all(
        (ventasData || []).map(async (venta: any) => {
          const { data: detalles, error: detallesError } = await supabase
            .from('detalles_venta')
            .select(`
              cantidad,
              precio_unitario,
              subtotal,
              medicamento:medicamentos(nombre_comercial)
            `)
            .eq('venta_id', venta.id);

          if (detallesError) throw detallesError;

          return {
            ...venta,
            detalles: detalles || [],
          };
        })
      );

      setVentas(ventasConDetalles);
    } catch (error) {
      console.error('Error al cargar ventas:', error);
    } finally {
      setLoadingVentas(false);
    }
  };

  const filteredMedicamentos = medicamentos.filter(m => {
    const matchesSearch =
      m.nombre_comercial.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.nombre_generico?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.codigo_barra?.toLowerCase().includes(searchTerm.toLowerCase());

    const stock = getStockDisponible(m.id);
    return matchesSearch && stock > 0;
  });

  const agregarAlCarrito = (medicamento: Medicamento) => {
    const stock = getStockDisponible(medicamento.id);
    if (stock === 0) {
      alert('No hay stock disponible para este medicamento');
      return;
    }

    const existente = carrito.find(item => item.medicamento.id === medicamento.id);

    if (existente) {
      if (existente.cantidad >= stock) {
        alert('No hay suficiente stock disponible');
        return;
      }
      setCarrito(carrito.map(item =>
        item.medicamento.id === medicamento.id
          ? {
              ...item,
              cantidad: item.cantidad + 1,
              subtotal: (item.cantidad + 1) * medicamento.precio_venta
            }
          : item
      ));
    } else {
      setCarrito([...carrito, {
        medicamento,
        cantidad: 1,
        subtotal: medicamento.precio_venta
      }]);
    }
  };

  const actualizarCantidad = (medicamentoId: string, cantidad: number) => {
    const item = carrito.find(i => i.medicamento.id === medicamentoId);
    if (!item) return;

    if (cantidad <= 0) {
      eliminarDelCarrito(medicamentoId);
      return;
    }

    const stockDisponible = getStockDisponible(medicamentoId);
    if (cantidad > stockDisponible) {
      alert('No hay suficiente stock disponible');
      return;
    }

    setCarrito(carrito.map(item =>
      item.medicamento.id === medicamentoId
        ? {
            ...item,
            cantidad,
            subtotal: cantidad * item.medicamento.precio_venta
          }
        : item
    ));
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

    if (!confirm('¿Confirmar esta venta?')) return;

    setLoading(true);

    try {
      const sucursalVenta = usuario?.sucursal_id || selectedSucursal;
      if (!sucursalVenta) {
        alert('Debes seleccionar una sucursal para registrar la venta.');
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
        alert('Debes abrir caja en la sucursal seleccionada antes de registrar ventas.');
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
      setMostrarNuevaVenta(false);
      loadMedicamentos();
      loadInventario();
      loadVentas();
    } catch (error) {
      console.error('Error al registrar venta:', error);
      alert('Error al registrar la venta');
    } finally {
      setLoading(false);
    }
  };

  if (mostrarNuevaVenta) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Nueva Venta</h1>
          <button
            onClick={() => {
              setMostrarNuevaVenta(false);
              setCarrito([]);
              setSearchTerm('');
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
        </div>

        {usuario?.rol === 'admin' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal</label>
            <select
              value={selectedSucursal}
              onChange={(e) => setSelectedSucursal(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Selecciona una sucursal</option>
              {sucursales.map(s => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>
            {!selectedSucursal && (
              <p className="text-xs text-red-600 mt-2">
                Debes seleccionar la sucursal desde la cual registrarás la venta.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar medicamento..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 max-h-[500px] overflow-y-auto">
              {filteredMedicamentos.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  No se encontraron medicamentos
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredMedicamentos.map(medicamento => (
                    <div
                      key={medicamento.id}
                      className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => agregarAlCarrito(medicamento)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{medicamento.nombre_comercial}</p>
                          <p className="text-sm text-gray-500">{medicamento.laboratorio}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-emerald-600">${medicamento.precio_venta.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sticky top-6">
              <div className="flex items-center gap-2 mb-4">
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-gray-900">Carrito</h2>
              </div>

              {carrito.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  El carrito está vacío
                </div>
              ) : (
                <>
                  <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto">
                    {carrito.map(item => (
                      <div key={item.medicamento.id} className="border border-gray-200 rounded-lg p-3">
                        <div className="flex items-start justify-between mb-2">
                          <p className="font-medium text-sm text-gray-900 flex-1">
                            {item.medicamento.nombre_comercial}
                          </p>
                          <button
                            onClick={() => eliminarDelCarrito(item.medicamento.id)}
                            className="text-red-600 hover:bg-red-50 p-1 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => actualizarCantidad(item.medicamento.id, item.cantidad - 1)}
                              className="w-6 h-6 flex items-center justify-center bg-gray-100 rounded hover:bg-gray-200"
                            >
                              -
                            </button>
                            <span className="w-8 text-center font-medium">{item.cantidad}</span>
                            <button
                              onClick={() => actualizarCantidad(item.medicamento.id, item.cantidad + 1)}
                              className="w-6 h-6 flex items-center justify-center bg-gray-100 rounded hover:bg-gray-200"
                            >
                              +
                            </button>
                          </div>
                          <p className="font-bold text-emerald-600">${item.subtotal.toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-gray-200 pt-4 mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-600">Total:</span>
                      <span className="text-2xl font-bold text-gray-900">${calcularTotal().toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    onClick={confirmarVenta}
                    disabled={loading}
                    className="w-full bg-emerald-600 text-white py-3 rounded-lg font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <DollarSign className="w-5 h-5" />
                    {loading ? 'Procesando...' : 'Confirmar Venta'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Ventas</h1>
        <button
          onClick={() => setMostrarNuevaVenta(true)}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nueva Venta
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Ventas Recientes</h2>

        {loadingVentas ? (
          <div className="text-center py-8 text-gray-500">Cargando ventas...</div>
        ) : ventas.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No hay ventas registradas</div>
        ) : (
          <div className="space-y-4">
            {ventas.map(venta => (
              <div key={venta.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-medium text-gray-900">{venta.usuario.nombre_completo}</p>
                    <p className="text-sm text-gray-500">
                      {formatearFechaHora(venta.created_at)}
                    </p>
                  </div>
                  <p className="text-xl font-bold text-emerald-600">${venta.total.toFixed(2)}</p>
                </div>
                <div className="border-t border-gray-100 pt-3">
                  <p className="text-sm font-medium text-gray-700 mb-2">Productos:</p>
                  <ul className="space-y-1">
                    {venta.detalles.map((detalle, index) => (
                      <li key={index} className="text-sm text-gray-600 flex justify-between">
                        <span>{detalle.medicamento.nombre_comercial} x {detalle.cantidad}</span>
                        <span className="font-medium">${detalle.subtotal.toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
