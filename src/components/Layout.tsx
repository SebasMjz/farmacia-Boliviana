import { ReactNode, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard,
  Pill,
  Users,
  ShoppingCart,
  LogOut,
  Menu,
  X,
  Building2,
  MapPin,
  Package,
  DollarSign,
  Warehouse
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
}

export default function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  const { usuario, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'empleado'] },
    { id: 'medicamentos', label: 'Medicamentos', icon: Pill, roles: ['admin', 'empleado'] },
    { id: 'entradas', label: 'Entrada de Productos', icon: Package, roles: ['admin', 'empleado'] },
    { id: 'ventas', label: 'Ventas', icon: ShoppingCart, roles: ['admin', 'empleado'] },
    { id: 'caja', label: 'Caja', icon: DollarSign, roles: ['admin', 'empleado'] },
    { id: 'laboratorios', label: 'Laboratorios', icon: Building2, roles: ['admin'] },
    { id: 'sucursales', label: 'Sucursales', icon: MapPin, roles: ['admin'] },
    { id: 'almacenes', label: 'Almacenes', icon: Warehouse, roles: ['admin'] },
    { id: 'empleados', label: 'Empleados', icon: Users, roles: ['admin'] },
  ];

  const filteredMenuItems = menuItems.filter(item =>
    usuario && item.roles.includes(usuario.rol)
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <aside className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 fixed md:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transition-transform duration-300`}>
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <img src="/logo.svg" alt="Farmacia Boliviana" className="w-8 h-8" />
                <h1 className="text-xl font-bold text-emerald-600">Farmacia Boliviana</h1>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="md:hidden text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav className="flex-1 px-4 py-6 space-y-2">
              {filteredMenuItems.map(item => {
                const Icon = item.icon;
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 font-medium'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-gray-200 px-4 py-4">
              <div className="mb-3 px-4">
                <p className="text-sm font-medium text-gray-900">{usuario?.nombre_completo}</p>
                <p className="text-xs text-gray-500 capitalize">{usuario?.rol}</p>
              </div>
              <button
                onClick={signOut}
                className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-5 h-5" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSidebarOpen(true)}
                className="md:hidden text-gray-500 hover:text-gray-700"
              >
                <Menu className="w-6 h-6" />
              </button>
              <div className="md:block hidden" />
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  {new Date().toLocaleDateString('es-ES', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-6 overflow-auto">
            {children}
          </main>
        </div>
      </div>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="md:hidden fixed inset-0 bg-black bg-opacity-50 z-40"
        />
      )}
    </div>
  );
}
