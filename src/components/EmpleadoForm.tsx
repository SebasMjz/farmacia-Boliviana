import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';
import { X, AlertCircle } from 'lucide-react';

type Usuario = Database['public']['Tables']['usuarios']['Row'];

interface EmpleadoFormProps {
  usuario: Usuario | null;
  onClose: () => void;
}

export default function EmpleadoForm({ usuario, onClose }: EmpleadoFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: usuario?.email || '',
    nombre_completo: usuario?.nombre_completo || '',
    rol: usuario?.rol || 'empleado',
    password: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (usuario) {
        // Usar la función RPC actualizar_usuario que maneja el hash y bypass RLS
        const updateParams: any = {
          p_user_id: usuario.id,
          p_email: formData.email,
          p_nombre_completo: formData.nombre_completo,
          p_rol: formData.rol,
        };

        // Solo incluir password si se proporcionó
        if (formData.password && formData.password.length >= 6) {
          updateParams.p_password = formData.password;
        }

        // @ts-ignore - Supabase RPC type inference
        const { data: success, error } = await supabase.rpc('actualizar_usuario', updateParams);

        if (error) throw error;
        if (!success) throw new Error('No se pudo actualizar el usuario');
      } else {
        if (!formData.password || formData.password.length < 6) {
          setError('La contraseña debe tener al menos 6 caracteres');
          setLoading(false);
          return;
        }

        // Usar la función RPC crear_usuario que maneja el hash y bypass RLS
        // @ts-ignore - Supabase RPC type inference
        const { data: userId, error: createError } = await supabase.rpc('crear_usuario', {
          p_email: formData.email,
          p_nombre_completo: formData.nombre_completo,
          p_rol: formData.rol,
          p_password: formData.password,
          p_sucursal_id: null
        });

        if (createError) throw createError;
        if (!userId) throw new Error('No se pudo crear el usuario');
      }

      onClose();
    } catch (err: any) {
      console.error('Error al guardar empleado:', err);
      setError(err.message || 'Error al guardar el empleado. Por favor, intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">
          {usuario ? 'Editar Empleado' : 'Nuevo Empleado'}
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
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nombre Completo *
          </label>
          <input
            type="text"
            name="nombre_completo"
            value={formData.nombre_completo}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email *
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            required
            disabled={!!usuario}
          />
          {usuario && (
            <p className="mt-1 text-xs text-gray-500">
              El email no puede ser modificado
            </p>
          )}
        </div>

        {!usuario && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Contraseña *
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              required={!usuario}
              minLength={6}
              placeholder="Mínimo 6 caracteres"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Rol *
          </label>
          <select
            name="rol"
            value={formData.rol}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            required
          >
            <option value="empleado">Empleado</option>
            <option value="admin">Administrador</option>
          </select>
        </div>

        <div className="flex gap-3 justify-end pt-4">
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
