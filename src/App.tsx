import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Medicamentos from './pages/Medicamentos';
import EntradaProductos from './pages/EntradaProductos';
import Ventas from './pages/Ventas';
import Empleados from './pages/Empleados';
import Laboratorios from './pages/Laboratorios';
import Sucursales from './pages/Sucursales';
import Almacenes from './pages/Almacenes';
import Caja from './pages/Caja';

function AppContent() {
  const { usuario, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-gray-500">Cargando...</div>
      </div>
    );
  }

  if (!usuario) {
    return <Login />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'medicamentos':
        return <Medicamentos />;
      case 'entradas':
        return <EntradaProductos />;
      case 'ventas':
        return <Ventas />;
      case 'caja':
        return <Caja />;
      case 'laboratorios':
        return usuario.rol === 'admin' ? <Laboratorios /> : <Dashboard />;
      case 'sucursales':
        return usuario.rol === 'admin' ? <Sucursales /> : <Dashboard />;
      case 'almacenes':
        return usuario.rol === 'admin' ? <Almacenes /> : <Dashboard />;
      case 'empleados':
        return usuario.rol === 'admin' ? <Empleados /> : <Dashboard />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
      {renderPage()}
    </Layout>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
