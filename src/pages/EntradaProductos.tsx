import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { Package, ArrowRight, AlertCircle, CheckCircle } from 'lucide-react';

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];
type Almacen = Database['public']['Tables']['almacenes']['Row'];

interface AlmacenConSucursal extends Almacen {
  sucursal?: Sucursal;
}

interface Distribucion {
  almacenId: string;
  cantidad: number;
}

export default function EntradaProductos() {
  const [paso, setPaso] = useState(1);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [almacenes, setAlmacenes] = useState<AlmacenConSucursal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [laboratoriosMap, setLaboratoriosMap] = useState<Map<string, string>>(new Map());
  const [searchMed, setSearchMed] = useState('');
  const [showMedSelect, setShowMedSelect] = useState(false);

  // Datos del lote
  const [loteData, setLoteData] = useState({
    medicamento_id: '',
    cantidad_total: 0,
    fecha_ingreso: new Date().toISOString().split('T')[0],
    fecha_vencimiento: '',
    precio_compra: 0,
    precio_venta: 0,
    notas: '',
  });

  // Distribución a almacenes
  const [distribuciones, setDistribuciones] = useState<Distribucion[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Cargar medicamentos
      const { data: medicamentosData, error: medError } = await supabase
        .from('medicamentos')
        .select('*')
        .eq('activo', true)
        .order('nombre_comercial');

      if (medError) throw medError;
      setMedicamentos(medicamentosData || []);

      // Cargar almacenes con sucursales
      const { data: almacenesData, error: almError } = await supabase
        .from('almacenes')
        .select(`
          *,
          sucursal:sucursales(*)
        `)
        .eq('activo', true)
        .order('created_at');

      if (almError) throw almError;
      setAlmacenes((almacenesData || []) as AlmacenConSucursal[]);

      // Cargar laboratorios
      const { data: laboratoriosData } = await supabase
        .from('laboratorios')
        .select('nombre, color')
        .eq('activo', true);

      if (laboratoriosData) {
        const labMap = new Map<string, string>();
        laboratoriosData.forEach((lab: any) => {
          labMap.set(lab.nombre, lab.color || '#3B82F6');
        });
        setLaboratoriosMap(labMap);
      }
    } catch (err) {
      console.error('Error al cargar datos:', err);
    }
  };

  const generarCodigoLote = async () => {
    try {
      const year = new Date().getFullYear();
      const { data: ultimosLotes, error } = await supabase
        .from('lotes_medicamentos')
        .select('codigo_lote')
        .like('codigo_lote', `LOTE-${year}-%`)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) throw error;

      let numeroConsecutivo = 1;
      if (ultimosLotes && ultimosLotes.length > 0) {
        // @ts-ignore - Supabase type inference issue
        const ultimoCodigo = ultimosLotes[0].codigo_lote;
        const match = ultimoCodigo.match(/LOTE-(\d{4})-(\d+)/);
        if (match) {
          numeroConsecutivo = parseInt(match[2], 10) + 1;
        }
      }

      const numeroFormateado = numeroConsecutivo.toString().padStart(3, '0');
      return `LOTE-${year}-${numeroFormateado}`;
    } catch (error) {
      console.error('Error al generar código:', error);
      return `LOTE-${new Date().getFullYear()}-001`;
    }
  };

  const handlePaso1Next = () => {
    if (!loteData.medicamento_id || loteData.cantidad_total <= 0) {
      setError('Completa todos los campos obligatorios');
      return;
    }
    setError('');
    setPaso(2);
  };

  const agregarDistribucion = () => {
    setDistribuciones([...distribuciones, { almacenId: '', cantidad: 0 }]);
  };

  const actualizarDistribucion = (index: number, campo: 'almacenId' | 'cantidad', valor: string | number) => {
    const nuevas = [...distribuciones];
    nuevas[index] = { ...nuevas[index], [campo]: valor };
    setDistribuciones(nuevas);
  };

  const eliminarDistribucion = (index: number) => {
    setDistribuciones(distribuciones.filter((_, i) => i !== index));
  };

  const getTotalDistribuido = () => {
    return distribuciones.reduce((sum, d) => sum + Number(d.cantidad), 0);
  };

  const handleSubmit = async () => {
    setError('');
    setLoading(true);

    try {
      // Validar distribución
      const totalDistribuido = getTotalDistribuido();
      if (totalDistribuido !== loteData.cantidad_total) {
        setError(`El total distribuido (${totalDistribuido}) debe ser igual a la cantidad total (${loteData.cantidad_total})`);
        setLoading(false);
        return;
      }

      // Validar que no haya almacenes duplicados
      const almacenesIds = distribuciones.map(d => d.almacenId);
      if (new Set(almacenesIds).size !== almacenesIds.length) {
        setError('No puedes distribuir al mismo almacén más de una vez');
        setLoading(false);
        return;
      }

      // Generar código de lote
      const codigoLote = await generarCodigoLote();

      // Crear el lote
      // @ts-ignore - Supabase type inference issue
      const { data: nuevoLote, error: loteError } = await supabase
        .from('lotes_medicamentos')
        // @ts-ignore - Supabase type inference issue
        .insert([{
          medicamento_id: loteData.medicamento_id,
          codigo_lote: codigoLote,
          fecha_ingreso: loteData.fecha_ingreso,
          fecha_vencimiento: loteData.fecha_vencimiento || null,
          precio_compra: loteData.precio_compra,
          precio_venta: loteData.precio_venta,
          notas: loteData.notas || null,
        }])
        .select()
        .single();

      if (loteError) throw loteError;

      // @ts-ignore - Supabase type inference issue
      const loteId = nuevoLote?.id;

      // Crear registros de inventario para cada distribución
      const inventarioPromises = distribuciones.map(async (dist) => {
        const almacen = almacenes.find(a => a.id === dist.almacenId);
        if (!almacen || !almacen.sucursal_id) {
          const errorMsg = `Almacén no encontrado o sin sucursal: ${dist.almacenId}`;
          console.error(errorMsg);
          throw new Error(errorMsg);
        }

        console.log(`Distribuyendo ${dist.cantidad} unidades al almacén ${almacen.nombre} (ID: ${dist.almacenId})`);

        // Verificar si ya existe inventario para este lote en este almacén
        const { data: inventarioExistente, error: checkError } = await supabase
          .from('inventario')
          .select('*')
          .eq('medicamento_id', loteData.medicamento_id)
          .eq('sucursal_id', almacen.sucursal_id)
          .eq('almacen_id', dist.almacenId)
          .eq('lote_id', loteId)
          .maybeSingle();

        if (checkError) {
          console.error('Error verificando inventario existente:', checkError);
          throw checkError;
        }

        if (inventarioExistente) {
          // Actualizar stock
          // @ts-ignore - Supabase type inference issue
          const nuevoStock = inventarioExistente.stock_actual + dist.cantidad;
          // @ts-ignore - Supabase type inference issue
          console.log(`Actualizando stock de ${inventarioExistente.stock_actual} a ${nuevoStock}`);
          
          // @ts-ignore - Supabase type inference issue
          const { error } = await supabase
            .from('inventario')
            // @ts-ignore - Supabase type inference issue
            .update({ stock_actual: nuevoStock })
            // @ts-ignore - Supabase type inference issue
            .eq('id', inventarioExistente.id);
          
          if (error) {
            console.error('Error actualizando inventario:', error);
            throw error;
          }
          
          console.log(`✓ Stock actualizado exitosamente para ${almacen.nombre}`);
        } else {
          // Crear nuevo registro
          console.log(`Creando nuevo registro de inventario con ${dist.cantidad} unidades`);
          
          // Obtener stock_minimo del medicamento
          const { data: medicamentoData } = await supabase
            .from('medicamentos')
            .select('stock_minimo')
            .eq('id', loteData.medicamento_id)
            .single();
          
          // @ts-ignore - Supabase type inference issue
          const stockMinimo = medicamentoData?.stock_minimo || 10;
          
          // @ts-ignore - Supabase type inference issue
          const { error } = await supabase.from('inventario').insert([{
            medicamento_id: loteData.medicamento_id,
            sucursal_id: almacen.sucursal_id,
            almacen_id: dist.almacenId,
            stock_actual: dist.cantidad,
            stock_minimo: stockMinimo,
            lote_id: loteId,
          }]);
          
          if (error) {
            console.error('Error creando inventario:', error);
            throw error;
          }
          
          console.log(`✓ Inventario creado exitosamente para ${almacen.nombre}`);
        }
      });

      console.log(`Esperando ${inventarioPromises.length} promesas de inventario...`);
      await Promise.all(inventarioPromises);
      console.log('✓ Todas las distribuciones completadas exitosamente');

      setSuccess(`¡Entrada registrada exitosamente! Código: ${codigoLote}`);
      
      // Resetear formulario
      setTimeout(() => {
        setLoteData({
          medicamento_id: '',
          cantidad_total: 0,
          fecha_ingreso: new Date().toISOString().split('T')[0],
          fecha_vencimiento: '',
          precio_compra: 0,
          precio_venta: 0,
          notas: '',
        });
        setDistribuciones([]);
        setPaso(1);
        setSuccess('');
      }, 3000);
    } catch (err: any) {
      console.error('Error al registrar entrada:', err);
      setError(err.message || 'Error al registrar la entrada');
    } finally {
      setLoading(false);
    }
  };

  const medicamentoSeleccionado = medicamentos.find(m => m.id === loteData.medicamento_id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Entrada de Productos</h1>
          <p className="text-gray-600 mt-1">Registra nueva mercadería y distribúyela a los almacenes</p>
        </div>
      </div>

      {/* Indicador de pasos */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-center gap-4">
          <div className={`flex items-center gap-2 ${paso === 1 ? 'text-emerald-600 font-semibold' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${paso === 1 ? 'bg-emerald-600 text-white' : 'bg-gray-200'}`}>
              1
            </div>
            <span>Datos del Producto</span>
          </div>
          <ArrowRight className="w-5 h-5 text-gray-400" />
          <div className={`flex items-center gap-2 ${paso === 2 ? 'text-emerald-600 font-semibold' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${paso === 2 ? 'bg-emerald-600 text-white' : 'bg-gray-200'}`}>
              2
            </div>
            <span>Distribución a Almacenes</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-green-800">{success}</p>
        </div>
      )}

      {/* PASO 1: Datos del Producto */}
      {paso === 1 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <Package className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-gray-900">Información de la Entrada</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">Medicamento *</label>
              <div 
                className="w-full px-3 py-2 border border-gray-300 rounded-lg cursor-pointer flex justify-between items-center bg-white focus:ring-2 focus:ring-emerald-500"
                onClick={() => setShowMedSelect(!showMedSelect)}
              >
                <span>
                  {medicamentoSeleccionado ? medicamentoSeleccionado.nombre_comercial : 'Seleccione...'}
                </span>
                <span className="text-gray-400 text-xs text-center w-4">▼</span>
              </div>
              
              {showMedSelect && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  <div className="p-2 sticky top-0 bg-white border-b border-gray-100 z-20">
                    <input 
                      type="text" 
                      placeholder="Buscar medicamento..."
                      value={searchMed}
                      onChange={(e) => setSearchMed(e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-emerald-500"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  {medicamentos
                    .filter(m => m.nombre_comercial.toLowerCase().includes(searchMed.toLowerCase()) || m.laboratorio.toLowerCase().includes(searchMed.toLowerCase()))
                    .map(m => (
                    <div 
                      key={m.id}
                      className="px-3 py-2 hover:bg-emerald-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-50 last:border-0"
                      onClick={() => {
                        setLoteData({...loteData, medicamento_id: m.id});
                        setShowMedSelect(false);
                        setSearchMed('');
                      }}
                    >
                      <span className="font-medium text-gray-900">{m.nombre_comercial}</span>
                      <div className="flex items-center gap-1.5 mt-1 sm:mt-0 opacity-75">
                        <div 
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0" 
                          style={{ backgroundColor: laboratoriosMap.get(m.laboratorio) || '#3B82F6' }}
                        />
                        <span className="text-xs text-gray-500">{m.laboratorio}</span>
                      </div>
                    </div>
                  ))}
                  {medicamentos.filter(m => m.nombre_comercial.toLowerCase().includes(searchMed.toLowerCase()) || m.laboratorio.toLowerCase().includes(searchMed.toLowerCase())).length === 0 && (
                    <div className="px-3 py-4 text-center text-sm text-gray-500">
                      No se encontraron coincidencias
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad Total *</label>
              <input
                type="number"
                min="1"
                value={loteData.cantidad_total || ''}
                onChange={(e) => setLoteData({ ...loteData, cantidad_total: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="Ej: 1000"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Ingreso *</label>
              <input
                type="date"
                value={loteData.fecha_ingreso}
                onChange={(e) => setLoteData({ ...loteData, fecha_ingreso: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Vencimiento</label>
              <input
                type="date"
                value={loteData.fecha_vencimiento}
                onChange={(e) => setLoteData({ ...loteData, fecha_vencimiento: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio de Compra (Bs) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={loteData.precio_compra || ''}
                onChange={(e) => setLoteData({ ...loteData, precio_compra: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="Ej: 5.50"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio de Venta (Bs) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={loteData.precio_venta || ''}
                onChange={(e) => setLoteData({ ...loteData, precio_venta: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="Ej: 8.00"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Notas</label>
              <textarea
                value={loteData.notas}
                onChange={(e) => setLoteData({ ...loteData, notas: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="Información adicional..."
              />
            </div>
          </div>

          <div className="flex justify-end mt-6">
            <button
              onClick={handlePaso1Next}
              className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              Siguiente: Distribuir
            </button>
          </div>
        </div>
      )}

      {/* PASO 2: Distribución */}
      {paso === 2 && (
        <div className="space-y-6">
          {/* Resumen del producto */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
            <h3 className="font-semibold text-emerald-900 mb-2">Producto a distribuir:</h3>
            <p className="text-emerald-800">
              <strong>{medicamentoSeleccionado?.nombre_comercial}</strong> - {loteData.cantidad_total} unidades
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Distribuir a Almacenes</h2>
              <button
                onClick={agregarDistribucion}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                + Agregar Almacén
              </button>
            </div>

            <div className="space-y-3">
              {distribuciones.map((dist, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end p-3 bg-gray-50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Almacén</label>
                    <select
                      value={dist.almacenId}
                      onChange={(e) => actualizarDistribucion(index, 'almacenId', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    >
                      <option value="">Seleccione...</option>
                      {almacenes.map(alm => (
                        <option key={alm.id} value={alm.id}>
                          {alm.sucursal?.nombre} - {alm.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad</label>
                    <input
                      type="number"
                      min="0"
                      value={dist.cantidad || ''}
                      onChange={(e) => actualizarDistribucion(index, 'cantidad', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <button
                      onClick={() => eliminarDistribucion(index)}
                      className="w-full px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}

              {distribuciones.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No hay distribuciones. Haz clic en "Agregar Almacén" para empezar.
                </div>
              )}
            </div>

            {/* Resumen de distribución */}
            {distribuciones.length > 0 && (
              <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-blue-900">Total distribuido:</span>
                  <span className={`text-lg font-bold ${getTotalDistribuido() === loteData.cantidad_total ? 'text-green-600' : 'text-red-600'}`}>
                    {getTotalDistribuido()} / {loteData.cantidad_total} unidades
                  </span>
                </div>
                {getTotalDistribuido() !== loteData.cantidad_total && (
                  <p className="text-sm text-red-600 mt-2">
                    {getTotalDistribuido() < loteData.cantidad_total
                      ? `Faltan ${loteData.cantidad_total - getTotalDistribuido()} unidades por distribuir`
                      : `Hay ${getTotalDistribuido() - loteData.cantidad_total} unidades de más`
                    }
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 justify-end mt-6">
              <button
                onClick={() => setPaso(1)}
                className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Volver
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || getTotalDistribuido() !== loteData.cantidad_total}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Registrando...' : 'Registrar Entrada'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
