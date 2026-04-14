export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      usuarios: {
        Row: {
          id: string
          email: string
          nombre_completo: string
          rol: 'admin' | 'empleado'
          activo: boolean
          sucursal_id: string | null
          password_hash: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          nombre_completo: string
          rol: 'admin' | 'empleado'
          activo?: boolean
          sucursal_id?: string | null
          password_hash?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          nombre_completo?: string
          rol?: 'admin' | 'empleado'
          activo?: boolean
          sucursal_id?: string | null
          password_hash?: string | null
          created_at?: string
        }
      }
      medicamentos: {
        Row: {
          id: string
          nombre_comercial: string
          nombre_generico: string | null
          laboratorio: string
          laboratorio_id: string | null
          categoria: string
          presentacion: string
          precio_compra: number
          precio_venta: number
          ubicacion: string | null
          fecha_vencimiento: string | null
          activo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nombre_comercial: string
          nombre_generico?: string | null
          laboratorio: string
          laboratorio_id?: string | null
          categoria: string
          presentacion: string
          precio_compra?: number
          precio_venta: number
          ubicacion?: string | null
          fecha_vencimiento?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nombre_comercial?: string
          nombre_generico?: string | null
          laboratorio?: string
          laboratorio_id?: string | null
          categoria?: string
          presentacion?: string
          precio_compra?: number
          precio_venta?: number
          ubicacion?: string | null
          fecha_vencimiento?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      ventas: {
        Row: {
          id: string
          usuario_id: string
          sucursal_id: string | null
          total: number
          created_at: string
        }
        Insert: {
          id?: string
          usuario_id: string
          sucursal_id?: string | null
          total: number
          created_at?: string
        }
        Update: {
          id?: string
          usuario_id?: string
          sucursal_id?: string | null
          total?: number
          created_at?: string
        }
      }
      detalles_venta: {
        Row: {
          id: string
          venta_id: string
          medicamento_id: string
          cantidad: number
          precio_unitario: number
          subtotal: number
          lote_id: string | null
        }
        Insert: {
          id?: string
          venta_id: string
          medicamento_id: string
          cantidad: number
          precio_unitario: number
          subtotal: number
          lote_id?: string | null
        }
        Update: {
          id?: string
          venta_id?: string
          medicamento_id?: string
          cantidad?: number
          precio_unitario?: number
          subtotal?: number
          lote_id?: string | null
        }
      }
      laboratorios: {
        Row: {
          id: string
          nombre: string
          telefono: string | null
          activo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nombre: string
          telefono?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nombre?: string
          telefono?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      sucursales: {
        Row: {
          id: string
          nombre: string
          direccion: string
          telefono: string | null
          activo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nombre: string
          direccion: string
          telefono?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nombre?: string
          direccion?: string | null
          telefono?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      almacenes: {
        Row: {
          id: string
          sucursal_id: string
          nombre: string
          descripcion: string | null
          activo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          sucursal_id: string
          nombre: string
          descripcion?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          sucursal_id?: string
          nombre?: string
          descripcion?: string | null
          activo?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      inventario: {
        Row: {
          id: string
          medicamento_id: string
          sucursal_id: string
          almacen_id: string | null
          stock_actual: number
          stock_minimo: number
          precio_compra: number
          precio_venta: number
          lote_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          medicamento_id: string
          sucursal_id: string
          almacen_id?: string | null
          stock_actual?: number
          stock_minimo?: number
          precio_compra?: number
          precio_venta?: number
          lote_id?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          medicamento_id?: string
          sucursal_id?: string
          almacen_id?: string | null
          stock_actual?: number
          stock_minimo?: number
          precio_compra?: number
          precio_venta?: number
          lote_id?: string
          created_at?: string
          updated_at?: string
        }
      }
      etiquetas: {
        Row: {
          id: string
          nombre: string
          tipo: 'sintoma' | 'uso' | 'categoria'
          activo: boolean
          created_at: string
        }
        Insert: {
          id?: string
          nombre: string
          tipo?: 'sintoma' | 'uso' | 'categoria'
          activo?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          nombre?: string
          tipo?: 'sintoma' | 'uso' | 'categoria'
          activo?: boolean
          created_at?: string
        }
      }
      categorias: {
        Row: {
          id: string
          nombre: string
          tipo: string
          activo: boolean
          created_at: string
        }
        Insert: {
          id?: string
          nombre: string
          tipo?: string
          activo?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          nombre?: string
          tipo?: string
          activo?: boolean
          created_at?: string
        }
      }
      medicamentos_etiquetas: {
        Row: {
          id: string
          medicamento_id: string
          etiqueta_id: string
          created_at: string
        }
        Insert: {
          id?: string
          medicamento_id: string
          etiqueta_id: string
          created_at?: string
        }
        Update: {
          id?: string
          medicamento_id?: string
          etiqueta_id?: string
          created_at?: string
        }
      }
      medicamentos_categorias: {
        Row: {
          id: string
          medicamento_id: string
          categoria_id: string
          created_at: string
        }
        Insert: {
          id?: string
          medicamento_id: string
          categoria_id: string
          created_at?: string
        }
        Update: {
          id?: string
          medicamento_id?: string
          categoria_id?: string
          created_at?: string
        }
      }
      lotes_medicamentos: {
        Row: {
          id: string
          medicamento_id: string
          codigo_lote: string
          fecha_vencimiento: string | null
          notas: string | null
          created_at: string
        }
        Insert: {
          id?: string
          medicamento_id: string
          codigo_lote: string
          fecha_vencimiento?: string | null
          notas?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          medicamento_id?: string
          codigo_lote?: string
          fecha_vencimiento?: string | null
          notas?: string | null
          created_at?: string
        }
      }
      movimientos_inventario: {
        Row: {
          id: string
          medicamento_id: string
          tipo: 'entrada' | 'salida' | 'transferencia' | 'venta' | 'ajuste'
          cantidad: number
          origen_id: string | null
          destino_id: string | null
          precio_unitario: number
          observaciones: string | null
          usuario_id: string
          created_at: string
        }
        Insert: {
          id?: string
          medicamento_id: string
          tipo: 'entrada' | 'salida' | 'transferencia' | 'venta' | 'ajuste'
          cantidad: number
          origen_id?: string | null
          destino_id?: string | null
          precio_unitario?: number
          observaciones?: string | null
          usuario_id: string
          created_at?: string
        }
        Update: {
          id?: string
          medicamento_id?: string
          tipo?: 'entrada' | 'salida' | 'transferencia' | 'venta' | 'ajuste'
          cantidad?: number
          origen_id?: string | null
          destino_id?: string | null
          precio_unitario?: number
          observaciones?: string | null
          usuario_id?: string
          created_at?: string
        }
      }
      apertura_cierre_caja: {
        Row: {
          id: string
          usuario_id: string
          sucursal_id: string
          fecha: string
          monto_apertura: number
          monto_cierre: number | null
          monto_esperado: number | null
          diferencia: number | null
          estado: 'abierta' | 'cerrada'
          observaciones: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          usuario_id: string
          sucursal_id: string
          fecha?: string
          monto_apertura?: number
          monto_cierre?: number | null
          monto_esperado?: number | null
          diferencia?: number | null
          estado?: 'abierta' | 'cerrada'
          observaciones?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          usuario_id?: string
          sucursal_id?: string
          fecha?: string
          monto_apertura?: number
          monto_cierre?: number | null
          monto_esperado?: number | null
          diferencia?: number | null
          estado?: 'abierta' | 'cerrada'
          observaciones?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      authenticate_user: {
        Args: {
          p_email: string
          p_password: string
        }
        Returns: Array<{
          id: string
          email: string
          nombre_completo: string
          rol: string
          activo: boolean
          sucursal_id: string | null
          created_at: string
        }>
      }
      hash_password: {
        Args: {
          password: string
        }
        Returns: string
      }
      verify_password: {
        Args: {
          password: string
          hash: string
        }
        Returns: boolean
      }
      update_user_password: {
        Args: {
          p_user_id: string
          p_new_password: string
        }
        Returns: boolean
      }
      calcular_ganancia_bruta_periodo: {
        Args: {
          p_fecha_inicio: string
          p_fecha_fin: string
          p_sucursal_id?: string | null
        }
        Returns: Array<{
          fecha: string
          total_ventas: number
          total_ganancia_bruta: number
          cantidad_productos: number
        }>
      }
      obtener_ganancia_bruta_resumen: {
        Args: {
          p_dias?: number
          p_sucursal_id?: string | null
        }
        Returns: Array<{
          total_ventas: number
          total_ganancia_bruta: number
          margen_ganancia: number
        }>
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
