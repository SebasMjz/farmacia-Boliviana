import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import {
  TrendingUp,
  AlertTriangle,
  Calendar,
  Package,
  DollarSign,
  ShoppingCart,
  Building2,
  MapPin,
  BarChart3
} from 'lucide-react';

// Función helper para formatear fechas a dd/mm/yyyy
const formatearFecha = (fecha: string | null) => {
  if (!fecha) return 'N/A';
  const date = new Date(fecha);
  const dia = date.getDate().toString().padStart(2, '0');
  const mes = (date.getMonth() + 1).toString().padStart(2, '0');
  const año = date.getFullYear();
  return `${dia}/${mes}/${año}`;
};

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type InventarioResumen = {
  id: string;
  stock_actual: number;
  stock_minimo: number;
  medicamento: { nombre_comercial: string | null } | null;
  sucursal: { nombre: string | null } | null;
  almacen: { nombre: string | null } | null;
  lote: { fecha_vencimiento: string | null } | null;
};

interface TopMedicamento {
  nombre: string;
  cantidad: number;
}

import DashboardEmpleado from './DashboardEmpleado';

export default function Dashboard() {
  const { usuario } = useAuth();

  // Si es empleado, mostrar dashboard de ventas rápidas
  if (usuario?.rol === 'empleado') {
    return <DashboardEmpleado />;
  }
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [ventasHoy, setVentasHoy] = useState(0);
  const [ventasSemana, setVentasSemana] = useState(0);
  const [topMedicamentos, setTopMedicamentos] = useState<TopMedicamento[]>([]);
  const [laboratoriosCount, setLaboratoriosCount] = useState(0);
  const [sucursalesCount, setSucursalesCount] = useState(0);
  const [cajaAbierta, setCajaAbierta] = useState<any>(null);
  const [stockBajoList, setStockBajoList] = useState<InventarioResumen[]>([]);
  const [proximosVencerList, setProximosVencerList] = useState<InventarioResumen[]>([]);
  const [gananciaBrutaData, setGananciaBrutaData] = useState<Array<{
    fecha: string;
    total_ventas: number;
    total_ganancia_bruta: number;
    cantidad_productos: number;
  }>>([]);
  const [gananciaBrutaResumen, setGananciaBrutaResumen] = useState<{
    total_ventas: number;
    total_ganancia_bruta: number;
    margen_ganancia: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const { data: medicamentosData, error: medicamentosError } = await supabase
        .from('medicamentos')
        .select('*')
        .eq('activo', true);

      if (medicamentosError) throw medicamentosError;
      setMedicamentos(medicamentosData || []);

      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const { data: ventasHoyData, error: ventasHoyError } = await supabase
        .from('ventas')
        .select('total')
        .gte('created_at', hoy.toISOString());

      if (ventasHoyError) throw ventasHoyError;
      const totalHoy = ((ventasHoyData || []) as Array<{ total: number }>).reduce((sum, v) => sum + (v.total || 0), 0);
      setVentasHoy(totalHoy);

      const hace7Dias = new Date();
      hace7Dias.setDate(hace7Dias.getDate() - 7);
      hace7Dias.setHours(0, 0, 0, 0);
      const { data: ventasSemanaData, error: ventasSemanaError } = await supabase
        .from('ventas')
        .select('total')
        .gte('created_at', hace7Dias.toISOString());

      if (ventasSemanaError) throw ventasSemanaError;
      const totalSemana = ((ventasSemanaData || []) as Array<{ total: number }>).reduce((sum, v) => sum + (v.total || 0), 0);
      setVentasSemana(totalSemana);

      // Obtener ventas de los últimos 7 días primero
      const { data: ventasIds, error: ventasIdsError } = await supabase
        .from('ventas')
        .select('id')
        .gte('created_at', hace7Dias.toISOString());

      if (ventasIdsError) throw ventasIdsError;

      const ventaIds = (ventasIds || []).map((v: { id: string }) => v.id);

      // Si no hay ventas, no hay detalles
      if (ventaIds.length === 0) {
        setTopMedicamentos([]);
      } else {
        const { data: detallesData, error: detallesError } = await supabase
          .from('detalles_venta')
          .select(`
            cantidad,
            medicamento:medicamentos(nombre_comercial)
          `)
          .in('venta_id', ventaIds);

        if (detallesError) throw detallesError;

        const medicamentosMap = new Map<string, number>();
        (detallesData || []).forEach((detalle: any) => {
          const nombre = detalle.medicamento?.nombre_comercial;
          if (nombre) {
            medicamentosMap.set(
              nombre,
              (medicamentosMap.get(nombre) || 0) + detalle.cantidad
            );
          }
        });

        const topMeds = Array.from(medicamentosMap.entries())
          .map(([nombre, cantidad]) => ({ nombre, cantidad }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 5);

        setTopMedicamentos(topMeds);
      }

      // Cargar conteo de laboratorios
      const { count: labCount } = await supabase
        .from('laboratorios')
        .select('*', { count: 'exact', head: true })
        .eq('activo', true);
      setLaboratoriosCount(labCount || 0);

      // Cargar conteo de sucursales
      const { count: sucCount } = await supabase
        .from('sucursales')
        .select('*', { count: 'exact', head: true })
        .eq('activo', true);
      setSucursalesCount(sucCount || 0);

      const { data: inventarioData, error: inventarioError } = await supabase
        .from('inventario')
        .select(`
          id,
          stock_actual,
          stock_minimo,
          medicamento:medicamentos(nombre_comercial),
          sucursal:sucursales(nombre),
          almacen:almacenes(nombre),
          lote:lotes_medicamentos(fecha_vencimiento)
        `);

      if (inventarioError) throw inventarioError;
      const inventarioRows = (inventarioData || []) as InventarioResumen[];
      const stockBajo = inventarioRows.filter(item => item.stock_actual <= item.stock_minimo);
      setStockBajoList(stockBajo);

      const proximos = inventarioRows.filter(item => {
        const fecha = item.lote?.fecha_vencimiento;
        if (!fecha) return false;
        const dias = Math.floor(
          (new Date(fecha).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
        );
        return dias <= 30 && dias >= 0;
      });
      setProximosVencerList(proximos);

      // Cargar caja abierta del día actual
      if (usuario) {
        const hoy = new Date().toISOString().split('T')[0];
        const { data: cajaData } = await supabase
          .from('apertura_cierre_caja')
          .select('*')
          .eq('usuario_id', usuario.id)
          .eq('fecha', hoy)
          .eq('estado', 'abierta')
          .maybeSingle();
        setCajaAbierta(cajaData);
      }

      // Cargar datos de ganancia bruta (últimos 7 días)
      const fechaFin = new Date();
      const fechaInicio = new Date();
      fechaInicio.setDate(fechaInicio.getDate() - 7);
      
      const { data: gananciaData, error: gananciaError } = await (supabase as any)
        .rpc('calcular_ganancia_bruta_periodo', {
          p_fecha_inicio: fechaInicio.toISOString().split('T')[0],
          p_fecha_fin: fechaFin.toISOString().split('T')[0],
          p_sucursal_id: null
        });

      if (!gananciaError && gananciaData) {
        setGananciaBrutaData(gananciaData as any);
      }

      // Cargar resumen de ganancia bruta
      const { data: resumenData, error: resumenError } = await (supabase as any)
        .rpc('obtener_ganancia_bruta_resumen', {
          p_dias: 7,
          p_sucursal_id: null
        });

      if (!resumenError && resumenData && Array.isArray(resumenData) && resumenData.length > 0) {
        setGananciaBrutaResumen(resumenData[0] as any);
      }
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Resumen general de la farmacia</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Productos Activos</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{medicamentos.length}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-full">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Ventas Hoy</p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">${ventasHoy.toFixed(2)}</p>
            </div>
            <div className="bg-emerald-100 p-3 rounded-full">
              <DollarSign className="w-6 h-6 text-emerald-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Ventas 7 Días</p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">${ventasSemana.toFixed(2)}</p>
            </div>
            <div className="bg-emerald-100 p-3 rounded-full">
              <ShoppingCart className="w-6 h-6 text-emerald-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Stock Bajo</p>
              <p className="text-3xl font-bold text-orange-600 mt-2">{stockBajoList.length}</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-full">
              <AlertTriangle className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Caja abierta - visible para todos */}
      {cajaAbierta && (
        <div className="bg-emerald-50 rounded-lg shadow-sm border-2 border-emerald-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-emerald-700">Caja Abierta</p>
              <p className="text-2xl font-bold text-emerald-900 mt-2">
                ${cajaAbierta.monto_apertura.toFixed(2)}
              </p>
            </div>
            <div className="bg-emerald-100 p-3 rounded-full">
              <DollarSign className="w-6 h-6 text-emerald-600" />
            </div>
          </div>
        </div>
      )}

      {/* Gráficos solo para admins */}
      {usuario?.rol === 'admin' && (
        <>
          {/* Resumen de Ganancia Bruta */}
          {gananciaBrutaResumen && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Ganancia Bruta (7 días)</p>
                    <p className="text-3xl font-bold text-blue-600 mt-2">
                      ${gananciaBrutaResumen.total_ganancia_bruta.toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-full">
                    <BarChart3 className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Ventas Totales (7 días)</p>
                    <p className="text-3xl font-bold text-emerald-600 mt-2">
                      ${gananciaBrutaResumen.total_ventas.toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-emerald-100 p-3 rounded-full">
                    <DollarSign className="w-6 h-6 text-emerald-600" />
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Margen de Ganancia</p>
                    <p className="text-3xl font-bold text-purple-600 mt-2">
                      {gananciaBrutaResumen.margen_ganancia.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-full">
                    <TrendingUp className="w-6 h-6 text-purple-600" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Gráfica de Ganancia Bruta */}
          {gananciaBrutaData.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-6">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-bold text-gray-900">Ganancia Bruta (Últimos 7 días)</h2>
              </div>
              <div className="space-y-4">
                {gananciaBrutaData.map((item, index) => {
                  const maxGanancia = Math.max(...gananciaBrutaData.map(d => d.total_ganancia_bruta), 1);
                  const porcentaje = (item.total_ganancia_bruta / maxGanancia) * 100;
                  const fecha = new Date(item.fecha);
                  return (
                    <div key={index} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-700 font-medium">
                          {fecha.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </span>
                        <div className="flex items-center gap-4">
                          <span className="text-gray-600">
                            Ventas: <span className="font-bold text-emerald-600">${item.total_ventas.toFixed(2)}</span>
                          </span>
                          <span className="text-gray-600">
                            Ganancia: <span className="font-bold text-blue-600">${item.total_ganancia_bruta.toFixed(2)}</span>
                          </span>
                        </div>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-6 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-blue-600 h-6 rounded-full flex items-center justify-end pr-2 transition-all duration-300"
                          style={{ width: `${porcentaje}%` }}
                        >
                          {porcentaje > 15 && (
                            <span className="text-xs font-bold text-white">
                              ${item.total_ganancia_bruta.toFixed(0)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Stock Bajo - Más grande */}
            <div className="lg:col-span-1 bg-white rounded-lg shadow-sm border-2 border-orange-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-6 h-6 text-orange-600" />
                <h2 className="text-xl font-bold text-gray-900">Stock Bajo</h2>
                <span className="ml-auto bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-sm font-bold">
                  {stockBajoList.length}
                </span>
              </div>

              {stockBajoList.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Package className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>No hay alertas de stock bajo</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {stockBajoList.map(item => (
                    <div key={item.id} className="p-4 bg-orange-50 rounded-lg border border-orange-200 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-bold text-gray-900 text-lg">
                            {item.medicamento?.nombre_comercial || 'Sin nombre'}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <MapPin className="w-4 h-4 text-gray-500" />
                            <p className="text-sm text-gray-600">
                              {item.sucursal?.nombre || 'N/A'} - {item.almacen?.nombre || 'N/A'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-orange-600">{item.stock_actual}</p>
                          <p className="text-xs text-gray-500">Mín: {item.stock_minimo}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Próximos a Vencer - Más grande */}
            <div className="lg:col-span-1 bg-white rounded-lg shadow-sm border-2 border-red-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-6 h-6 text-red-600" />
                <h2 className="text-xl font-bold text-gray-900">Próximos a Vencer</h2>
                <span className="ml-auto bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-bold">
                  {proximosVencerList.length}
                </span>
              </div>

              {proximosVencerList.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Calendar className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>No hay medicamentos próximos a vencer</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {proximosVencerList.map(item => (
                    <div key={item.id} className="p-4 bg-red-50 rounded-lg border border-red-200 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-bold text-gray-900 text-lg">
                            {item.medicamento?.nombre_comercial || 'Sin nombre'}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <MapPin className="w-4 h-4 text-gray-500" />
                            <p className="text-sm text-gray-600">
                              {item.sucursal?.nombre || 'N/A'} - {item.almacen?.nombre || 'N/A'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-red-600">
                            {item.lote?.fecha_vencimiento &&
                              formatearFecha(item.lote.fecha_vencimiento)}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.lote?.fecha_vencimiento &&
                              `${Math.floor(
                                (new Date(item.lote.fecha_vencimiento).getTime() - new Date().getTime()) /
                                  (1000 * 60 * 60 * 24)
                              )} días`}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Productos Más Vendidos */}
            <div className="lg:col-span-1 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-gray-900">Más Vendidos (7 días)</h2>
              </div>

            {topMedicamentos.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <ShoppingCart className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>No hay datos de ventas</p>
              </div>
            ) : (
              <div className="space-y-3">
                {topMedicamentos.map((med, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg border border-emerald-100">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center justify-center w-8 h-8 bg-emerald-100 text-emerald-700 font-bold rounded-full text-sm">
                        {index + 1}
                      </span>
                      <span className="font-medium text-gray-900">{med.nombre}</span>
                    </div>
                    <span className="text-emerald-600 font-bold">{med.cantidad} u</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </>
      )}

      {/* Tarjetas adicionales solo para admins */}
      {usuario?.rol === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Laboratorios</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{laboratoriosCount}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
                <Building2 className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Sucursales</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{sucursalesCount}</p>
              </div>
              <div className="bg-indigo-100 p-3 rounded-full">
                <MapPin className="w-6 h-6 text-indigo-600" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
