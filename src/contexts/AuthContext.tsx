import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { Database } from '../lib/database.types';

type Usuario = Database['public']['Tables']['usuarios']['Row'];

interface AuthContextType {
  usuario: Usuario | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'farmacia_user_id';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUsuario = async (userId: string) => {
    try {
      console.log('Cargando usuario con ID:', userId);
      setLoading(true);
      
      const { data, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error al cargar usuario:', error);
        setUsuario(null);
        setLoading(false);
        localStorage.removeItem(STORAGE_KEY);
        return;
      }

      if (!data) {
        console.warn('Usuario no encontrado');
        setUsuario(null);
        setLoading(false);
        localStorage.removeItem(STORAGE_KEY);
        return;
      }

      const usuarioData = data as Usuario;
      if (!usuarioData.activo) {
        console.warn('Usuario inactivo');
        setUsuario(null);
        setLoading(false);
        localStorage.removeItem(STORAGE_KEY);
        return;
      }

      console.log('Usuario cargado exitosamente:', usuarioData);
      setUsuario(usuarioData);
      setLoading(false);
    } catch (error: any) {
      console.error('Error inesperado al cargar usuario:', error);
      setUsuario(null);
      setLoading(false);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  useEffect(() => {
    // Cargar usuario desde localStorage al iniciar
    const savedUserId = localStorage.getItem(STORAGE_KEY);
    if (savedUserId) {
      loadUsuario(savedUserId);
    } else {
      setLoading(false);
    }
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      console.log('Iniciando sesión con email:', email);
      setLoading(true);

      // Llamar a la función de autenticación en PostgreSQL
      // @ts-ignore - Supabase RPC type inference
      const { data, error } = await supabase.rpc('authenticate_user', {
        p_email: email,
        p_password: password
      });

      if (error) {
        console.error('Error en autenticación:', error);
        setLoading(false);
        return { error: new Error(error.message || 'Error de autenticación') };
      }

      if (!data) {
        console.error('Credenciales incorrectas');
        setLoading(false);
        return { error: new Error('Email o contraseña incorrectos') };
      }

      const dataArray = Array.isArray(data) ? data : [data];
      if (dataArray.length === 0) {
        console.error('Credenciales incorrectas');
        setLoading(false);
        return { error: new Error('Email o contraseña incorrectos') };
      }

      const userData = dataArray[0] as Usuario;
      console.log('Autenticación exitosa:', userData);

      // Verificar que el usuario esté activo
      if (!userData.activo) {
        console.error('Usuario inactivo');
        setLoading(false);
        return { error: new Error('Tu cuenta está inactiva. Contacta al administrador.') };
      }

      // Guardar ID en localStorage
      localStorage.setItem(STORAGE_KEY, userData.id);
      
      // Usar directamente los datos retornados por authenticate_user
      setUsuario(userData);
      setLoading(false);

      return { error: null };
    } catch (error: any) {
      console.error('Error inesperado en signIn:', error);
      setLoading(false);
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    console.log('Cerrando sesión');
    localStorage.removeItem(STORAGE_KEY);
    setUsuario(null);
  };

  return (
    <AuthContext.Provider value={{ usuario, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
