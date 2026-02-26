import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { Plus, Edit2, Warehouse, X, AlertCircle, Trash2, MapPin, Package } from 'lucide-react';
import GestionInventario from './GestionInventario';

type Almacen = Database['public']['Tables']['almacenes']['Row'];
type AlmacenInsert = Database['public']['Tables']['almacenes']['Insert'];
type AlmacenUpdate = Database['public']['Tables']['almacenes']['Update'];
type Sucursal = Database['public']['Tables']['sucursales']['Row'];

interface AlmacenConSucursal extends Almacen {
  sucursal?: Sucursal;
}

export default function Almacenes() {
  const [almacenes, setAlmacenes] = useState<AlmacenConSucursal[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAlmacen, setEditingAlmacen] = useState<Almacen | null>(null);
  const [error, setError] = useState('');
  const [selectedAlmacen, setSelectedAlmacen] = useState<{ sucursalId: string; almacenId: string } | null>(null);
  const [formData, setFormData] = useState({
    sucursal_id: '',
    nombre: '',
    descripcion: '',
    activo: true,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Cargar almacenes con sucursales
      const { data: almacenesData, error: almacenesError } = await supabase
        .from('almacenes')
        .select(`
          *,
          sucursal:sucursales(*)
        `)
        .order('created_at', { ascending: false });

      if (almacenesError) throw almacenesError;
      setAlmacenes((almacenesData || []) as AlmacenConSucursal[]);

      // Cargar sucursales
      const { data: sucursalesData, error: sucursalesError } = await supabase
        .from('sucursales')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      if (sucursalesError) throw sucursalesError;
      setSucursales(sucursalesData || []);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (almacen: Almacen) => {
    setEditingAlmacen(almacen);
    setFormData({
      sucursal_id: almacen.sucursal_id,
      nombre: almacen.nombre,
      descripcion: almacen.descripcion || '',
      activo: almacen.activo,
    });
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingAlmacen(null);
    setFormData({
      sucursal_id: '',
      nombre: '',
      descripcion: '',
      activo: true,
    });
    setError('');
    loadData();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (editingAlmacen) {
        const updateData: AlmacenUpdate = {
          sucursal_id: formData.sucursal_id,
          nombre: formData.nombre,
          descripcion: formData.descripcion || null,
          activo: formData.activo,
        };

        console.log('Actualizando almacén:', editingAlmacen.id, updateData);
        const { error, data } = await supabase
          .from('almacenes')
          // @ts-ignore - Supabase type inference issue
          .update(updateData)
          .eq('id', editingAlmacen.id)
          .select();

        if (error) {
          console.error('Error al actualizar:', error);
          throw error;
        }
        console.log('Almacén actualizado:', data);
      } else {
        const insertData: AlmacenInsert = {
          sucursal_id: formData.sucursal_id,
          nombre: formData.nombre,
          descripcion: formData.descripcion || null,
          activo: formData.activo,
        };

        console.log('Insertando nuevo almacén:', insertData);
        const { error, data } = await supabase
          .from('almacenes')
          // @ts-ignore - Supabase type inference issue
          .insert([insertData])
          .select();

        if (error) {
          console.error('Error al insertar:', error);
          throw error;
        }
        console.log('Almacén creado:', data);
      }

      handleCloseForm();
    } catch (err: any) {
      console.error('Error al guardar almacén:', err);
      setError(err.message || 'Error al guardar el almacén');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (almacen: Almacen) => {
    const accion = almacen.activo ? 'desactivar' : 'activar';
    if (!confirm(`¿Seguro que deseas ${accion} este almacén?`)) return;
    
    try {
      const updateData: AlmacenUpdate = { activo: !almacen.activo };
      const { error } = await supabase
        .from('almacenes')
        // @ts-ignore - Supabase type inference issue
        .update(updateData)
        .eq('id', almacen.id);

      if (error) throw error;
      loadData();
    } catch (error) {
      console.error('Error al cambiar estado del almacén:', error);
      alert('No se pudo actualizar el almacén');
    }
  };

  // Agrupar almacenes por sucursal
  const almacenesPorSucursal = sucursales.map(sucursal => ({
    sucursal,
    almacenes: almacenes.filter(a => a.sucursal_id === sucursal.id),
  })).filter(grupo => grupo.almacenes.length > 0);

  // Si hay un almacén seleccionado, mostrar su inventario
  if (selectedAlmacen) {
    return (
      <GestionInventario
        sucursalId={selectedAlmacen.sucursalId}
        almacenId={selectedAlmacen.almacenId}
        onBack={() => setSelectedAlmacen(null)}
      />
    );
  }

  if (loading && almacenes.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando almacenes...</div>
      </div>
    );
  }

  if (showForm) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {editingAlmacen ? 'Editar Almacén' : 'Nuevo Almacén'}
          </h2>
          <button
            onClick={handleCloseForm}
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

        <form onSubmit={handleSubmit} className="space-y-6">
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
              <option value="">Seleccione una sucursal...</option>
              {sucursales.map(suc => (
                <option key={suc.id} value={suc.id}>{suc.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nombre del Almacén *
            </label>
            <input
              type="text"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              placeholder="Ej: Almacén Principal, Refrigerados, etc."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Descripción
            </label>
            <textarea
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              placeholder="Descripción opcional del almacén..."
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="activo"
              checked={formData.activo}
              onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
              className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
            />
            <label htmlFor="activo" className="text-sm font-medium text-gray-700">
              Activo
            </label>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button
              type="button"
              onClick={handleCloseForm}
              className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Almacenes</h1>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nuevo Almacén
        </button>
      </div>

      {almacenesPorSucursal.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="text-center py-8 text-gray-500">
            No hay almacenes registrados
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {almacenesPorSucursal.map(({ sucursal, almacenes: almacenesSucursal }) => (
            <div key={sucursal.id} className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 rounded-t-lg">
                <div className="flex items-center gap-3">
                  <MapPin className="w-6 h-6 text-white" />
                  <div>
                    <h2 className="text-xl font-bold text-white">{sucursal.nombre}</h2>
                    <p className="text-sm text-blue-100">{sucursal.direccion}</p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {almacenesSucursal.map(alm => (
                    <div
                      key={alm.id}
                      className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Warehouse className="w-5 h-5 text-blue-600" />
                          <h3 className="font-semibold text-gray-900">{alm.nombre}</h3>
                        </div>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          alm.activo
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {alm.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                      
                      {alm.descripcion && (
                        <p className="text-sm text-gray-600 mb-4">{alm.descripcion}</p>
                      )}

                      <div className="flex items-center gap-2 pt-3 border-t border-gray-200">
                        <button
                          onClick={() => setSelectedAlmacen({ sucursalId: sucursal.id, almacenId: alm.id })}
                          className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm text-emerald-600 hover:bg-emerald-50 rounded transition-colors font-medium"
                        >
                          <Package className="w-4 h-4" />
                          Ver Inventario
                        </button>
                        <button
                          onClick={() => handleEdit(alm)}
                          className="flex items-center justify-center gap-1 px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(alm)}
                          className={`flex items-center justify-center gap-1 px-3 py-2 text-sm rounded transition-colors ${
                            alm.activo
                              ? 'text-red-600 hover:bg-red-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
