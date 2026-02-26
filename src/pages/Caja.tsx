import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import { DollarSign, Plus, X, AlertCircle, CheckCircle } from 'lucide-react';

// Función helper para formatear fechas a dd/mm/yyyy
const formatearFecha = (fecha: string | null) => {
  if (!fecha) return 'N/A';
  const date = new Date(fecha);
  const dia = date.getDate().toString().padStart(2, '0');
  const mes = (date.getMonth() + 1).toString().padStart(2, '0');
  const año = date.getFullYear();
  return `${dia}/${mes}/${año}`;
};

type Caja = Database['public']['Tables']['apertura_cierre_caja']['Row'];
type CajaInsert = Database['public']['Tables']['apertura_cierre_caja']['Insert'];
type CajaUpdate = Database['public']['Tables']['apertura_cierre_caja']['Update'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];

interface CajaCompleta extends Caja {
  sucursal: Sucursal;
}

export default function Caja() {
  const { usuario } = useAuth();
  const [cajas, setCajas] = useState<CajaCompleta[]>([]);
  const [cajasAbiertas, setCajasAbiertas] = useState<CajaCompleta[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [sucursalFiltro, setSucursalFiltro] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [showAperturaForm, setShowAperturaForm] = useState(false);
  const [showCierreForm, setShowCierreForm] = useState(false);
  const [cajaActual, setCajaActual] = useState<CajaCompleta | null>(null);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    sucursal_id: '',
    monto_apertura: '',
    monto_cierre: '',
    observaciones: '',
  });

  useEffect(() => {
    loadSucursales();
    loadCajas();
  }, []);

  const loadSucursales = async () => {
    try {
      const { data, error } = await supabase
        .from('sucursales')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      if (error) throw error;
      setSucursales(data || []);
      if (data && data.length > 0 && usuario?.sucursal_id) {
        setFormData(prev => ({ ...prev, sucursal_id: usuario.sucursal_id || (data[0] as Sucursal).id }));
      } else if (data && data.length > 0) {
        setFormData(prev => ({ ...prev, sucursal_id: (data[0] as Sucursal).id }));
      }
    } catch (error) {
      console.error('Error al cargar sucursales:', error);
    }
  };

  const loadCajas = async () => {
    try {
      // Cargar todas las cajas (admin) o solo las del usuario (empleado)
      const query = supabase
        .from('apertura_cierre_caja')
        .select(`
          *,
          sucursal:sucursales(*),
          usuario:usuarios(nombre_completo)
        `)
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);

      // Si es empleado, filtrar por su sucursal
      if (usuario?.rol === 'empleado' && usuario.sucursal_id) {
        query.eq('sucursal_id', usuario.sucursal_id);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Recalcular diferencia para cajas cerradas que no la tengan
      const cajasConDiferencia = await Promise.all(
        (data || []).map(async (caja: any) => {
          if (caja.estado === 'cerrada' && (caja.diferencia === null || caja.monto_esperado === null)) {
            const hoy = caja.fecha;
            const { data: ventasData } = await supabase
              .from('ventas')
              .select('total')
              .eq('sucursal_id', caja.sucursal_id)
              .gte('created_at', `${hoy}T00:00:00`)
              .lt('created_at', `${hoy}T23:59:59`);

            const totalVentas = (ventasData || []).reduce((sum: number, v: any) => sum + (v.total || 0), 0);
            const montoEsperado = caja.monto_apertura + totalVentas;
            const diferencia = caja.monto_cierre ? caja.monto_cierre - montoEsperado : null;

            // Actualizar en la base de datos si falta
            if (caja.monto_esperado === null || caja.diferencia === null) {
              await supabase
                .from('apertura_cierre_caja')
                // @ts-ignore - Supabase type inference issue
                .update({ 
                  monto_esperado: montoEsperado,
                  diferencia: diferencia 
                })
                .eq('id', caja.id);
            }

            return { ...caja, monto_esperado: montoEsperado, diferencia };
          }
          return caja;
        })
      );

      setCajas(cajasConDiferencia as CajaCompleta[]);

      // Cargar todas las cajas abiertas
      const hoy = new Date().toISOString().split('T')[0];
      const abiertas = cajasConDiferencia.filter((c: any) => 
        c.fecha === hoy && c.estado === 'abierta'
      );
      setCajasAbiertas(abiertas as CajaCompleta[]);

      // Si es empleado, buscar su caja abierta
      if (usuario?.rol === 'empleado' && usuario.sucursal_id) {
        const cajaAbierta = abiertas.find((c: any) => 
          c.sucursal_id === usuario.sucursal_id && c.usuario_id === usuario.id
        );
        setCajaActual(cajaAbierta as CajaCompleta || null);
      } else if (usuario?.rol === 'admin' && abiertas.length > 0) {
        // Admin: mostrar la primera caja abierta o la seleccionada
        setCajaActual(abiertas[0] as CajaCompleta || null);
      }
    } catch (error) {
      console.error('Error al cargar cajas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAbrirCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const monto = parseFloat(formData.monto_apertura);
      if (isNaN(monto) || monto < 0) {
        setError('El monto de apertura debe ser un número válido');
        setLoading(false);
        return;
      }

      const insertData: CajaInsert = {
        usuario_id: usuario!.id,
        sucursal_id: formData.sucursal_id,
        fecha: new Date().toISOString().split('T')[0],
        monto_apertura: monto,
        estado: 'abierta',
      };

      const { error: insertError } = await supabase
        .from('apertura_cierre_caja')
        // @ts-ignore - Supabase type inference issue
        .insert([insertData]);

      if (insertError) throw insertError;

      setShowAperturaForm(false);
      setFormData({ ...formData, monto_apertura: '' });
      loadCajas();
    } catch (err: any) {
      console.error('Error al abrir caja:', err);
      setError(err.message || 'Error al abrir la caja');
    } finally {
      setLoading(false);
    }
  };

  const handleCerrarCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!cajaActual) {
        setError('No hay caja abierta');
        setLoading(false);
        return;
      }

      const montoCierre = parseFloat(formData.monto_cierre);
      if (isNaN(montoCierre) || montoCierre < 0) {
        setError('El monto de cierre debe ser un número válido');
        setLoading(false);
        return;
      }

      // Calcular monto esperado (apertura + ventas del día)
      const hoy = new Date().toISOString().split('T')[0];
      const { data: ventasData } = await supabase
        .from('ventas')
        .select('total')
        .eq('sucursal_id', cajaActual.sucursal_id)
        .gte('created_at', `${hoy}T00:00:00`)
        .lt('created_at', `${hoy}T23:59:59`);

      const totalVentas = ((ventasData || []) as Array<{ total: number }>).reduce((sum, v) => sum + (v.total || 0), 0);
      const montoEsperado = cajaActual.monto_apertura + totalVentas;
      const diferencia = montoCierre - montoEsperado;

      const updateData: CajaUpdate = {
        monto_cierre: montoCierre,
        monto_esperado: montoEsperado,
        diferencia: diferencia,
        estado: 'cerrada',
        observaciones: formData.observaciones || null,
      };

      const { error: updateError } = await supabase
        .from('apertura_cierre_caja')
        // @ts-ignore - Supabase type inference issue
        .update(updateData)
        .eq('id', cajaActual.id);

      if (updateError) throw updateError;

      setShowCierreForm(false);
      setFormData({ ...formData, monto_cierre: '', observaciones: '' });
      loadCajas();
    } catch (err: any) {
      console.error('Error al cerrar caja:', err);
      setError(err.message || 'Error al cerrar la caja');
    } finally {
      setLoading(false);
    }
  };

  if (loading && cajas.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando caja...</div>
      </div>
    );
  }

  // Verificar qué sucursales tienen caja abierta
  const sucursalesConCajaAbierta = new Set(
    cajasAbiertas.map(c => c.sucursal_id)
  );
  const sucursalesSinCaja = sucursales.filter(
    s => !sucursalesConCajaAbierta.has(s.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Control de Caja</h1>
      </div>

      {/* Sucursales sin caja abierta (solo para admin) */}
      {usuario?.rol === 'admin' && sucursalesSinCaja.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-md font-semibold text-blue-900">
              Sucursales sin caja abierta
            </h3>
            <button
              onClick={() => setShowAperturaForm(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Abrir Caja
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {sucursalesSinCaja.map(suc => (
              <span
                key={suc.id}
                className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
              >
                {suc.nombre}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Todas las cajas abiertas (solo para admin) */}
      {usuario?.rol === 'admin' && cajasAbiertas.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-gray-900">Cajas Abiertas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cajasAbiertas.map(caja => (
              <div key={caja.id} className="bg-emerald-50 border-2 border-emerald-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-emerald-900">{caja.sucursal?.nombre}</h3>
                    <p className="text-sm text-emerald-700">
                      {formatearFecha(caja.fecha)}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setCajaActual(caja);
                      setShowCierreForm(true);
                      setFormData({ ...formData, monto_cierre: '' });
                    }}
                    className="bg-red-600 text-white px-3 py-1 rounded-lg hover:bg-red-700 transition-colors text-sm"
                  >
                    Cerrar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-emerald-700">Apertura</p>
                    <p className="font-bold text-emerald-900">${caja.monto_apertura.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-emerald-700">Esperado</p>
                    <p className="font-bold text-emerald-900">
                      ${(caja.monto_esperado || caja.monto_apertura).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Caja actual abierta (para empleados o caja seleccionada) */}
      {cajaActual && usuario?.rol === 'empleado' && (
        <div className="bg-emerald-50 border-2 border-emerald-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-100 p-3 rounded-full">
                <DollarSign className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-emerald-900">Caja Abierta</h2>
                <p className="text-sm text-emerald-700">
                  {cajaActual.sucursal?.nombre} - {formatearFecha(cajaActual.fecha)}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowCierreForm(true);
                setFormData({ ...formData, monto_cierre: '' });
              }}
              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
            >
              Cerrar Caja
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-emerald-700">Monto Apertura</p>
              <p className="text-2xl font-bold text-emerald-900">
                ${cajaActual.monto_apertura.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-sm text-emerald-700">Ventas del Día</p>
              <p className="text-2xl font-bold text-emerald-900">
                ${((cajas.find(c => c.id === cajaActual.id)?.monto_esperado || 0) - cajaActual.monto_apertura).toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-sm text-emerald-700">Monto Esperado</p>
              <p className="text-2xl font-bold text-emerald-900">
                ${(cajaActual.monto_esperado || cajaActual.monto_apertura).toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Formulario de apertura */}
      {showAperturaForm && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-md mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Abrir Caja</h2>
            <button
              onClick={() => {
                setShowAperturaForm(false);
                setError('');
              }}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <form onSubmit={handleAbrirCaja} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sucursal *
              </label>
              <select
                value={formData.sucursal_id}
                onChange={(e) => setFormData({ ...formData, sucursal_id: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                required
              >
                <option value="">Seleccionar sucursal</option>
                {sucursales.map(suc => (
                  <option key={suc.id} value={suc.id}>{suc.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Monto de Apertura *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.monto_apertura}
                onChange={(e) => setFormData({ ...formData, monto_apertura: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="0.00"
                required
              />
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowAperturaForm(false);
                  setError('');
                }}
                className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Abriendo...' : 'Abrir Caja'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Formulario de cierre */}
      {showCierreForm && cajaActual && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-md mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Cerrar Caja</h2>
            <button
              onClick={() => {
                setShowCierreForm(false);
                setError('');
              }}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <div className="mb-6 space-y-2 bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between">
              <span className="text-gray-600">Monto Apertura:</span>
              <span className="font-bold">${cajaActual.monto_apertura.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Monto Esperado:</span>
              <span className="font-bold text-emerald-600">
                ${(cajaActual.monto_esperado || cajaActual.monto_apertura).toFixed(2)}
              </span>
            </div>
          </div>

          <form onSubmit={handleCerrarCaja} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Monto de Cierre *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.monto_cierre}
                onChange={(e) => setFormData({ ...formData, monto_cierre: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="0.00"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Observaciones
              </label>
              <textarea
                value={formData.observaciones}
                onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                rows={3}
                placeholder="Notas sobre el cierre de caja..."
              />
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowCierreForm(false);
                  setError('');
                }}
                className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Cerrando...' : 'Cerrar Caja'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Historial de cajas */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Historial de Cajas</h2>
          {usuario?.rol === 'admin' && (
            <select
              value={sucursalFiltro}
              onChange={(e) => setSucursalFiltro(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Todas las sucursales</option>
              {sucursales.map(suc => (
                <option key={suc.id} value={suc.id}>{suc.nombre}</option>
              ))}
            </select>
          )}
        </div>

        {/* Agrupar por sucursal */}
        {(() => {
          const cajasFiltradas = sucursalFiltro 
            ? cajas.filter(c => c.sucursal_id === sucursalFiltro)
            : cajas;
          
          const cajasPorSucursal = cajasFiltradas.reduce((acc, caja) => {
            const sucursalNombre = caja.sucursal?.nombre || 'Sin sucursal';
            if (!acc[sucursalNombre]) {
              acc[sucursalNombre] = [];
            }
            acc[sucursalNombre].push(caja);
            return acc;
          }, {} as Record<string, typeof cajas>);

          return Object.entries(cajasPorSucursal).map(([sucursalNombre, cajasSucursal]) => (
            <div key={sucursalNombre} className="mb-6 last:mb-0">
              <h3 className="text-md font-semibold text-gray-800 mb-3 pb-2 border-b border-gray-200">
                {sucursalNombre}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Fecha</th>
                      {usuario?.rol === 'admin' && (
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Usuario</th>
                      )}
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Apertura</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Cierre</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Esperado</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Diferencia</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cajasSucursal.map(caja => (
                      <tr key={caja.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4 text-gray-700">
                          {formatearFecha(caja.fecha)}
                        </td>
                        {usuario?.rol === 'admin' && (
                          <td className="py-3 px-4 text-gray-700 text-sm">
                            {(caja as any).usuario?.nombre_completo || 'N/A'}
                          </td>
                        )}
                        <td className="py-3 px-4 font-medium">
                          ${caja.monto_apertura.toFixed(2)}
                        </td>
                        <td className="py-3 px-4">
                          {caja.monto_cierre !== null ? `$${caja.monto_cierre.toFixed(2)}` : '-'}
                        </td>
                        <td className="py-3 px-4">
                          {caja.monto_esperado !== null ? `$${caja.monto_esperado.toFixed(2)}` : '-'}
                        </td>
                        <td className="py-3 px-4">
                          {caja.estado === 'cerrada' && caja.monto_cierre !== null ? (
                            <span className={`font-bold ${
                              caja.diferencia === 0 || (caja.diferencia === null && caja.monto_esperado !== null && caja.monto_cierre === caja.monto_esperado)
                                ? 'text-green-600' 
                                : (caja.diferencia !== null && caja.diferencia > 0)
                                ? 'text-blue-600' 
                                : 'text-red-600'
                            }`}>
                              {caja.diferencia !== null 
                                ? `${caja.diferencia > 0 ? '+' : ''}$${caja.diferencia.toFixed(2)}`
                                : caja.monto_esperado !== null
                                ? `${caja.monto_cierre >= caja.monto_esperado ? '+' : ''}$${(caja.monto_cierre - caja.monto_esperado).toFixed(2)}`
                                : '-'
                              }
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            caja.estado === 'abierta'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {caja.estado === 'abierta' ? (
                              <>
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Abierta
                              </>
                            ) : (
                              'Cerrada'
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ));
        })()}

        {cajas.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No hay registros de caja
          </div>
        )}
      </div>
    </div>
  );
}

