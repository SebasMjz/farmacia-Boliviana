import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { X, AlertCircle } from 'lucide-react';

type Medicamento = Database['public']['Tables']['medicamentos']['Row'];
type MedicamentoInsert = Database['public']['Tables']['medicamentos']['Insert'];

type Categoria = {
  id: string;
  nombre: string;
  tipo: string;
  activo: boolean;
  created_at: string;
};

type MedicamentoCategoria = {
  categoria_id: string;
};

interface MedicamentoFormProps {
  medicamento: Medicamento | null;
  onClose: () => void;
}

export default function MedicamentoForm({ medicamento, onClose }: MedicamentoFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<Partial<MedicamentoInsert>>({
    nombre_comercial: medicamento?.nombre_comercial || '',
    nombre_generico: medicamento?.nombre_generico || '',
    laboratorio: medicamento?.laboratorio || '',
    categoria: medicamento?.categoria || '',
    presentacion: medicamento?.presentacion || '',
    ubicacion: medicamento?.ubicacion || '',
    stock_minimo: medicamento?.stock_minimo || 10,
  });
  const [categoriasDisponibles, setCategoriasDisponibles] = useState<Categoria[]>([]);
  const [presentacionesDisponibles, setPresentacionesDisponibles] = useState<Categoria[]>([]);
  const [selectedCategorias, setSelectedCategorias] = useState<string[]>([]);
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [laboratoriosDisponibles, setLaboratoriosDisponibles] = useState<{id: string, nombre: string}[]>([]);
  const listaCategorias = categoriasDisponibles.filter(cat => cat.nombre.toLowerCase().includes(filtroCategoria.toLowerCase())) as Categoria[];

  useEffect(() => {
    loadCategorias();
    loadLaboratorios();
  }, []);

  useEffect(() => {
    if (!categoriasDisponibles.length) return;
    if (medicamento) {
      cargarCategoriasMedicamento(medicamento.id);
    } else if (formData.categoria) {
      const match = categoriasDisponibles.find(
        cat => cat.nombre.toLowerCase() === formData.categoria?.toLowerCase()
      );
      setSelectedCategorias(match ? [match.id] : []);
    } else {
      setSelectedCategorias([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicamento, categoriasDisponibles]);

  const loadCategorias = async () => {
    try {
      // @ts-ignore - Supabase type inference issue
      const { data, error } = await supabase
        .from('categorias')
        .select('*')
        .eq('activo', true)
        .order('nombre');

      if (error) throw error;
      const allCategorias = (data as Categoria[] | null) ?? [];
      setCategoriasDisponibles(allCategorias.filter(c => c.tipo !== 'presentacion'));
      setPresentacionesDisponibles(allCategorias.filter(c => c.tipo === 'presentacion'));
    } catch (err) {
      console.error('Error al cargar categorías:', err);
    }
  };

  const loadLaboratorios = async () => {
    try {
      const { data, error } = await supabase
        .from('laboratorios')
        .select('id, nombre')
        .eq('activo', true)
        .order('nombre');

      if (error) throw error;
      setLaboratoriosDisponibles(data || []);
    } catch (err) {
      console.error('Error al cargar laboratorios:', err);
    }
  };

  const cargarCategoriasMedicamento = async (medicamentoId: string) => {
    try {
      // @ts-ignore - Supabase type inference issue
      const { data, error } = await supabase
        .from('medicamentos_categorias')
        .select('categoria_id')
        .eq('medicamento_id', medicamentoId);

      if (error) throw error;
      const rows = (data as Pick<MedicamentoCategoria, 'categoria_id'>[] | null) ?? [];
      setSelectedCategorias(rows.map(item => item.categoria_id));
    } catch (err) {
      console.error('Error al cargar categorías del medicamento:', err);
    }
  };

  const guardarCategoriasRelacionadas = async (medicamentoId: string) => {
    await supabase
      .from('medicamentos_categorias')
      .delete()
      .eq('medicamento_id', medicamentoId);

    if (!selectedCategorias.length) return;
    const payload = selectedCategorias.map(categoria_id => ({
      medicamento_id: medicamentoId,
      categoria_id,
    }));
    const { error } = await (supabase as any)
      .from('medicamentos_categorias')
      .insert(payload);
    if (error) throw error;
  };

  const toggleCategoria = (categoriaId: string) => {
    setSelectedCategorias(prev =>
      prev.includes(categoriaId) ? prev.filter(id => id !== categoriaId) : [...prev, categoriaId]
    );
  };

  const handleAgregarCategoria = async () => {
    const nombre = nuevaCategoria.trim();
    if (!nombre) return;
    try {
      const insertPayload = {
        nombre,
        tipo: 'personalizada',
        activo: true,
      };
      const { data, error } = await (supabase as any)
        .from('categorias')
        .insert([insertPayload])
        .select()
        .single();

      if (error) throw error;
      if (data) {
        const nueva = data as Categoria;
        setCategoriasDisponibles(prev => [...prev, nueva]);
        setSelectedCategorias(prev => [...prev, nueva.id]);
      }
      setNuevaCategoria('');
    } catch (err) {
      console.error('Error al crear categoría:', err);
      alert('No se pudo crear la categoría');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const categoriaPrincipal =
        listaCategorias.find(cat => cat.id === selectedCategorias[0])?.nombre ||
        formData.categoria ||
        '';

      if (medicamento) {
        const updateData: Database['public']['Tables']['medicamentos']['Update'] = formData;
        updateData.categoria = categoriaPrincipal;
        
        const { error } = await supabase
          .from('medicamentos')
          // @ts-ignore - Supabase type inference issue
          .update(updateData)
          .eq('id', medicamento.id);

        if (error) throw error;

        await guardarCategoriasRelacionadas(medicamento.id);
      } else {
        const { data: inserted, error } = await supabase
          .from('medicamentos')
          // @ts-expect-error - Supabase type inference issue
          .insert([{ ...(formData as MedicamentoInsert), categoria: categoriaPrincipal }])
          .select()
          .single();

        if (error) throw error;
        const nuevoMedicamento = inserted as Medicamento | null;
        if (nuevoMedicamento?.id) {
          await guardarCategoriasRelacionadas(nuevoMedicamento.id);
        }
      }

      onClose();
    } catch (err) {
      console.error('Error al guardar medicamento:', err);
      setError('Error al guardar el medicamento. Por favor, intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const presentacionesList = Array.from(new Set([
    ...(presentacionesDisponibles.length > 0 
      ? presentacionesDisponibles.map(p => p.nombre)
      : [
          'Tabletas', 'Cápsulas', 'Jarabe', 'Suspensión', 'Crema', 
          'Gel', 'Pomada', 'Inyectable', 'Gotas', 'Spray', 'Otro'
        ]
    ),
    ...(formData.presentacion ? [formData.presentacion] : [])
  ]));

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">
          {medicamento ? 'Editar Medicamento' : 'Nuevo Medicamento'}
        </h2>
        <button
          onClick={onClose}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nombre Comercial *
            </label>
            <input
              type="text"
              name="nombre_comercial"
              value={formData.nombre_comercial}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nombre Genérico
            </label>
            <input
              type="text"
              name="nombre_generico"
              value={formData.nombre_generico || ''}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Laboratorio * (Escriba para buscar)
            </label>
            <input
              type="text"
              name="laboratorio"
              value={formData.laboratorio}
              onChange={handleChange}
              list="laboratorios-list"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              placeholder="Seleccione o escriba un laboratorio..."
              required
              autoComplete="off"
            />
            <datalist id="laboratorios-list">
              {laboratoriosDisponibles.map(lab => (
                <option key={lab.id} value={lab.nombre} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Categorías (puedes seleccionar varias)
              </label>
              <input
                type="text"
                placeholder="Buscar categoría..."
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 border border-gray-200 rounded-lg p-3 max-h-48 overflow-y-auto">
              {listaCategorias.map(cat => {
                const checked = selectedCategorias.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`flex items-center gap-2 text-sm px-2 py-1 rounded border cursor-pointer ${
                      checked ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategoria(cat.id)}
                      className="text-emerald-600 rounded focus:ring-emerald-500"
                    />
                    <span>{cat.nombre}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <input
                type="text"
                value={nuevaCategoria}
                onChange={(e) => setNuevaCategoria(e.target.value)}
                placeholder="Nueva categoría"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={handleAgregarCategoria}
                className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Agregar
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Presentación *
            </label>
            <select
              name="presentacion"
              value={formData.presentacion}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              required
            >
              <option value="">Seleccione...</option>
              {presentacionesList.map(pres => (
                <option key={pres} value={pres}>{pres}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Ubicación
            </label>
            <input
              type="text"
              name="ubicacion"
              value={formData.ubicacion || ''}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              placeholder="Ej: Estante A-2, Cajón 4"
            />
            <p className="text-xs text-gray-500 mt-1">Ubicación física en la farmacia</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Stock Mínimo *
            </label>
            <input
              type="number"
              name="stock_minimo"
              min="0"
              value={formData.stock_minimo}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              placeholder="Ej: 10"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Cantidad mínima antes de alertar stock bajo</p>
          </div>

        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <strong>Nota:</strong> El stock y las fechas de vencimiento se gestionan desde la sección de Inventario por sucursal y lote. 
            Las etiquetas (síntomas/usos) se pueden agregar después de crear el medicamento.
          </p>
        </div>

        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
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
