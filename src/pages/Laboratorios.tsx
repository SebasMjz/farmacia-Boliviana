import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { Plus, Edit2, Building2, X, AlertCircle, Trash2, Power } from 'lucide-react';

type Laboratorio = Database['public']['Tables']['laboratorios']['Row'];
type LaboratorioInsert = Database['public']['Tables']['laboratorios']['Insert'];
type LaboratorioUpdate = Database['public']['Tables']['laboratorios']['Update'];

export default function Laboratorios() {
  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingLaboratorio, setEditingLaboratorio] = useState<Laboratorio | null>(null);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    nombre: '',
    color: '#3B82F6',
    activo: true,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const totalPages = Math.ceil(laboratorios.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedLaboratorios = laboratorios.slice(startIndex, endIndex);

  useEffect(() => {
    loadLaboratorios();
  }, []);

  const loadLaboratorios = async () => {
    try {
      const { data, error } = await supabase
        .from('laboratorios')
        .select('*')
        .order('nombre');

      if (error) throw error;
      setLaboratorios(data || []);
    } catch (error) {
      console.error('Error al cargar laboratorios:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (laboratorio: Laboratorio) => {
    setEditingLaboratorio(laboratorio);
    setFormData({
      nombre: laboratorio.nombre,
      color: (laboratorio as any).color || '#3B82F6',
      activo: laboratorio.activo,
    });
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingLaboratorio(null);
    setFormData({
      nombre: '',
      color: '#3B82F6',
      activo: true,
    });
    setError('');
    loadLaboratorios();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (editingLaboratorio) {
        const updateData: LaboratorioUpdate = {
          nombre: formData.nombre,
          // @ts-ignore
          color: formData.color,
          activo: formData.activo,
        };

        const { error } = await supabase
          .from('laboratorios')
          // @ts-ignore
          .update(updateData)
          .eq('id', editingLaboratorio.id);

        if (error) throw error;
      } else {
        const insertData: LaboratorioInsert = {
          nombre: formData.nombre,
          // @ts-ignore
          color: formData.color,
          activo: formData.activo,
        };

        const { error } = await supabase
          .from('laboratorios')
          // @ts-ignore
          .insert([insertData]);

        if (error) throw error;
      }

      handleCloseForm();
    } catch (err: any) {
      console.error('Error al guardar laboratorio:', err);
      setError(err.message || 'Error al guardar el laboratorio');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActivo = async (laboratorio: Laboratorio) => {
    try {
      const updateData: LaboratorioUpdate = { activo: !laboratorio.activo };
      const { error } = await supabase
        .from('laboratorios')
        // @ts-ignore
        .update(updateData)
        .eq('id', laboratorio.id);

      if (error) throw error;
      loadLaboratorios();
    } catch (error) {
      console.error('Error al cambiar estado del laboratorio:', error);
      alert('No se pudo actualizar el laboratorio');
    }
  };

  const handleDelete = async (laboratorio: Laboratorio) => {
    if (!confirm(`¿Seguro que deseas eliminar permanentemente este laboratorio?`)) return;
    try {
      const { error } = await supabase
        .from('laboratorios')
        .delete()
        .eq('id', laboratorio.id);

      if (error) throw error;
      loadLaboratorios();
    } catch (err: any) {
      console.error('Error al eliminar laboratorio:', err);
      if (err?.code === '23503' || err?.message?.includes('foreign key constraint')) {
        alert('No se puede eliminar porque algunos medicamentos ya están usando este laboratorio.');
      } else {
        alert('Error al eliminar el laboratorio.');
      }
    }
  };

  if (loading && laboratorios.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando laboratorios...</div>
      </div>
    );
  }

  if (showForm) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {editingLaboratorio ? 'Editar Laboratorio' : 'Nuevo Laboratorio'}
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
              Nombre *
            </label>
            <input
              type="text"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Color Identificador *
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={formData.color}
                onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
              />
              <div className="flex items-center gap-2 flex-1 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200">
                <div 
                  className="w-4 h-4 rounded-full shadow-sm"
                  style={{ backgroundColor: formData.color }}
                />
                <span className="text-sm text-gray-600 font-mono">{formData.color}</span>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1">Este color se mostrará junto al nombre del laboratorio en los medicamentos</p>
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
        <h1 className="text-2xl font-bold text-gray-900">Laboratorios</h1>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nuevo Laboratorio
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Laboratorio</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Color</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-700">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {laboratorios.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-500">
                    No hay laboratorios registrados
                  </td>
                </tr>
              ) : (
                paginatedLaboratorios.map(lab => (
                  <tr key={lab.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-gray-400" />
                        <span className="font-medium text-gray-900">{lab.nombre}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-6 h-6 rounded-full shadow-sm border-2 border-white ring-1 ring-gray-200"
                          style={{ backgroundColor: (lab as any).color || '#3B82F6' }}
                          title={(lab as any).color || '#3B82F6'}
                        />
                        <span className="text-xs text-gray-500 font-mono">{(lab as any).color || '#3B82F6'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        lab.activo
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {lab.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleEdit(lab)}
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Editar"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActivo(lab)}
                          className={`p-1 rounded transition-colors ${
                            lab.activo
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={lab.activo ? 'Desactivar' : 'Activar'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(lab)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Eliminar Permanente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
            <div className="text-sm text-gray-700">
              Mostrando {startIndex + 1} a {Math.min(endIndex, laboratorios.length)} de {laboratorios.length} laboratorios
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Anterior
              </button>
              <span className="text-sm text-gray-700">
                Página {currentPage} de {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

