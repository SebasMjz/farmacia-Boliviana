import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Filter,
  Layers,
  Settings
} from 'lucide-react';
import MedicamentoForm from '../components/MedicamentoForm';
import GestorListas from '../components/GestorListas';

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type Categoria = Database['public']['Tables']['categorias']['Row'];

type MedicamentoExtendido = Medicamento & {
  categorias?: {
    categoria: Categoria | null;
  }[];
};

export default function Medicamentos() {
  const { usuario } = useAuth();
  const [medicamentos, setMedicamentos] = useState<MedicamentoExtendido[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingMedicamento, setEditingMedicamento] = useState<Medicamento | null>(null);
  const [showAdminCategorias, setShowAdminCategorias] = useState(false);
  const [showAdminPresentaciones, setShowAdminPresentaciones] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLaboratorio, setFilterLaboratorio] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const laboratorios = [...new Set(medicamentos.map(m => m.laboratorio))];
  const [categoriasDisponibles, setCategoriasDisponibles] = useState<Categoria[]>([]);
  const [laboratoriosMap, setLaboratoriosMap] = useState<Map<string, {nombre: string, color: string}>>(new Map());

  useEffect(() => {
    loadMedicamentos();
  }, []);

  const loadMedicamentos = async () => {
    try {
      const { data, error } = await supabase
        .from('medicamentos')
        .select(`
          *,
          categorias:medicamentos_categorias(
            categoria:categorias(*)
          )
        `)
        .order('nombre_comercial');

      if (error) throw error;
      setMedicamentos((data as MedicamentoExtendido[] | null) || []);

      const { data: categoriasData } = await supabase
        .from('categorias')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      setCategoriasDisponibles((categoriasData as Categoria[] | null) || []);

      // Cargar laboratorios con colores
      const { data: laboratoriosData } = await supabase
        .from('laboratorios')
        .select('nombre, color')
        .eq('activo', true);

      if (laboratoriosData) {
        const labMap = new Map<string, {nombre: string, color: string}>();
        laboratoriosData.forEach((lab: any) => {
          labMap.set(lab.nombre, { nombre: lab.nombre, color: lab.color || '#3B82F6' });
        });
        setLaboratoriosMap(labMap);
      }
    } catch (error) {
      console.error('Error al cargar medicamentos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Está seguro de desactivar este medicamento?')) return;

    try {
      const updateData: Database['public']['Tables']['medicamentos']['Update'] = {
        activo: false
      };
      
      const { error } = await supabase
        .from('medicamentos')
        // @ts-expect-error - Supabase type inference issue
        .update(updateData)
        .eq('id', id);

      if (error) throw error;
      loadMedicamentos();
    } catch (error) {
      console.error('Error al desactivar medicamento:', error);
      alert('Error al desactivar el medicamento');
    }
  };

  const handleEdit = (medicamento: Medicamento) => {
    setEditingMedicamento(medicamento);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingMedicamento(null);
    loadMedicamentos();
  };

  const filteredMedicamentos = medicamentos.filter(m => {
    const matchesSearch = m.nombre_comercial.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.nombre_generico?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.codigo_barra?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesLab = !filterLaboratorio || m.laboratorio === filterLaboratorio;
    const matchesCat =
      !filterCategoria ||
      (m.categorias || []).some(rel => rel.categoria?.id === filterCategoria);

    return matchesSearch && matchesLab && matchesCat;
  });

  const totalPages = Math.ceil(filteredMedicamentos.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedMedicamentos = filteredMedicamentos.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterLaboratorio, filterCategoria]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Cargando medicamentos...</div>
      </div>
    );
  }

  if (showForm) {
    return (
      <MedicamentoForm
        medicamento={editingMedicamento}
        onClose={handleCloseForm}
      />
    );
  }

  if (showAdminCategorias) {
    return <GestorListas tipo="categoria" onClose={() => { setShowAdminCategorias(false); loadMedicamentos(); }} />;
  }

  if (showAdminPresentaciones) {
    return <GestorListas tipo="presentacion" onClose={() => { setShowAdminPresentaciones(false); loadMedicamentos(); }} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Medicamentos</h1>
        {(usuario?.rol === 'admin' || usuario?.rol === 'empleado') && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowAdminCategorias(true)}
              className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Layers className="w-5 h-5" />
              <span className="hidden sm:inline">Administrar Categorías</span>
            </button>
            <button
              onClick={() => setShowAdminPresentaciones(true)}
              className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Settings className="w-5 h-5" />
              <span className="hidden sm:inline">Administrar Presentaciones</span>
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Nuevo Medicamento
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Productos</p>
              <p className="text-2xl font-bold text-gray-900">{filteredMedicamentos.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Laboratorios</p>
              <p className="text-2xl font-bold text-gray-900">{laboratorios.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nombre, genérico, síntomas o código..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Filter className="w-5 h-5" />
              Filtros
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Laboratorio
                </label>
                <select
                  value={filterLaboratorio}
                  onChange={(e) => setFilterLaboratorio(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="">Todos</option>
                  {laboratorios.map(lab => (
                    <option key={lab} value={lab}>{lab}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categoría
                </label>
                <select
                  value={filterCategoria}
                  onChange={(e) => setFilterCategoria(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="">Todas</option>
                  {categoriasDisponibles.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Nombre</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Laboratorio</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Categoría</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Presentación</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Ubicación</th>
                {usuario?.rol === 'admin' && (
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-700">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody>
              {filteredMedicamentos.length === 0 ? (
                <tr>
                  <td colSpan={usuario?.rol === 'admin' ? 5 : 4} className="text-center py-8 text-gray-500">
                    No se encontraron medicamentos
                  </td>
                </tr>
              ) : (
                paginatedMedicamentos.map(medicamento => (
                  <tr key={medicamento.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-4 h-4 rounded-full shadow-sm flex-shrink-0 ring-2 ring-white"
                          style={{ backgroundColor: laboratoriosMap.get(medicamento.laboratorio)?.color || '#3B82F6' }}
                          title={`${medicamento.laboratorio} - ${laboratoriosMap.get(medicamento.laboratorio)?.color || '#3B82F6'}`}
                        />
                        <div>
                          <p className="font-medium text-gray-900">{medicamento.nombre_comercial}</p>
                          {medicamento.nombre_generico && (
                            <p className="text-sm text-gray-500">{medicamento.nombre_generico}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">{medicamento.laboratorio}</td>
                    <td className="py-3 px-4">
                      {medicamento.categorias && medicamento.categorias.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {medicamento.categorias.map(rel => (
                            <span
                              key={`${medicamento.id}-${rel.categoria?.id || 'cat'}`}
                              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                            >
                              {rel.categoria?.nombre || 'Sin nombre'}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Sin categorías</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-700">{medicamento.presentacion}</td>
                    <td className="py-3 px-4 text-gray-700">
                      {medicamento.ubicacion ? (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                          {medicamento.ubicacion}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Sin ubicar</span>
                      )}
                    </td>
                    {usuario?.rol === 'admin' && (
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleEdit(medicamento)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(medicamento.id)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Desactivar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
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
              Mostrando {startIndex + 1} a {Math.min(endIndex, filteredMedicamentos.length)} de {filteredMedicamentos.length} medicamentos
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
