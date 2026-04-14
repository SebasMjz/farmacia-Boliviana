import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { X, Plus, Edit2, Trash2, Search, Check, Power } from 'lucide-react';

type Categoria = Database['public']['Tables']['categorias']['Row'];

interface GestorListasProps {
  tipo: 'categoria' | 'presentacion';
  onClose: () => void;
}

export default function GestorListas({ tipo, onClose }: GestorListasProps) {
  const [items, setItems] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [nuevoNombre, setNuevoNombre] = useState('');

  const titulo = tipo === 'categoria' ? 'Categorías' : 'Presentaciones';

  useEffect(() => {
    loadItems();
  }, [tipo]);

  const loadItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('categorias')
        .select('*')
        .eq('tipo', tipo === 'categoria' ? 'personalizada' : 'presentacion')
        .order('nombre');

      if (error) throw error;
      // also load default categories if we are in categoria
      let allItems = (data as Categoria[]) || [];
      if (tipo === 'categoria') {
         const { data: catData } = await supabase.from('categorias').select('*').in('tipo', ['categoria', 'personalizada']).order('nombre');
         if (catData) allItems = catData as Categoria[];
      }
      setItems(allItems);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!nuevoNombre.trim()) return;
    try {
      const { error } = await (supabase as any).from('categorias').insert([{
        nombre: nuevoNombre.trim(),
        tipo: tipo === 'categoria' ? 'personalizada' : 'presentacion',
        activo: true
      }]);
      if (error) throw error;
      setNuevoNombre('');
      loadItems();
    } catch (err) {
      console.error('Error al crear:', err);
      alert('Error al crear el registro');
    }
  };

  const handleUpdate = async (id: string) => {
    if (!editNombre.trim()) return;
    try {
      const { error } = await (supabase as any)
        .from('categorias')
        .update({ nombre: editNombre.trim() })
        .eq('id', id);
      if (error) throw error;
      setEditingId(null);
      loadItems();
    } catch (err) {
      console.error('Error al actualizar:', err);
      alert('Error al actualizar');
    }
  };

  const handleToggleActivo = async (id: string, currentActivo: boolean) => {
    try {
      const { error } = await (supabase as any)
        .from('categorias')
        .update({ activo: !currentActivo })
        .eq('id', id);
      if (error) throw error;
      loadItems();
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      alert('Error al cambiar de estado');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente esta ${titulo.toLowerCase().slice(0, -1)}?`)) return;
    try {
      const { error } = await supabase
        .from('categorias')
        .delete()
        .eq('id', id);
      if (error) throw error;
      loadItems();
    } catch (err: any) {
      console.error('Error al eliminar:', err);
      // '23503' es el código de error de postgres para violación de llave foránea
      if (err?.code === '23503' || err?.message?.includes('foreign key constraint')) {
        alert('No se puede eliminar porque algunos medicamentos ya la están utilizando.');
      } else {
        alert('Error al eliminar el registro.');
      }
    }
  };

  const filteredItems = items.filter(i => i.nombre.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">Administrar {titulo}</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="space-y-6">
        {/* Nuevo */}
        <div className="flex gap-2">
          <input
            type="text"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder={`Nueva ${titulo.toLowerCase().slice(0, -1)}...`}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          />
          <button
            onClick={handleCreate}
            disabled={!nuevoNombre.trim()}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Buscador */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Lista */}
        <div className="border border-gray-200 rounded-lg overflow-hidden max-h-96 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-gray-500">Cargando...</div>
          ) : (
            <table className="w-full">
              <tbody className="divide-y divide-gray-100">
                {filteredItems.map(item => (
                  <tr key={item.id} className={`hover:bg-gray-50 ${!item.activo ? 'opacity-50' : ''}`}>
                    <td className="p-4 w-full">
                      {editingId === item.id ? (
                        <input
                          type="text"
                          value={editNombre}
                          onChange={e => setEditNombre(e.target.value)}
                          className="w-full px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-emerald-500"
                          onKeyDown={(e) => e.key === 'Enter' && handleUpdate(item.id)}
                          autoFocus
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className={`font-medium ${!item.activo ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                            {item.nombre}
                          </span>
                          {!item.activo && (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Inactivo</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        {editingId === item.id ? (
                          <>
                            <button onClick={() => handleUpdate(item.id)} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded">
                              <Check className="w-4 h-4" />
                            </button>
                            <button onClick={() => setEditingId(null)} className="p-1 text-gray-400 hover:bg-gray-50 rounded">
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setEditingId(item.id);
                                setEditNombre(item.nombre);
                              }}
                              className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                              title="Editar"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleToggleActivo(item.id, item.activo)}
                              className={`p-1 rounded transition-colors ${item.activo ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                              title={item.activo ? 'Desactivar' : 'Activar'}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                              title="Eliminar Permanente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={2} className="p-4 text-center text-gray-500">
                      No se encontraron resultados
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
