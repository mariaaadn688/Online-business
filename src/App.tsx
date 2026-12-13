import { useCallback, useEffect, useState } from 'react';
import { AdminPage } from './components/AdminPage';
import { CatalogPage } from './components/CatalogPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { AppView, Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { OrderModal } from './components/OrderModal';
import { AuthProvider } from './context/AuthContext';
import { SERVICE_PACKAGES } from './data/services';
import { fetchServices } from './services/catalogService';
import { ServicePackage } from './types/order';

function AppShell() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [services, setServices] = useState<ServicePackage[]>(SERVICE_PACKAGES);
  const [modalService, setModalService] = useState<ServicePackage | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');

  const refreshServices = useCallback(async () => {
    const list = await fetchServices();
    setServices(list);
  }, []);

  useEffect(() => {
    void refreshServices();
  }, [refreshServices]);

  const handleSelectService = (serviceId: string) => {
    const pkg = services.find((s) => s.id === serviceId) ?? services[0] ?? null;
    setModalService(pkg);
  };

  const handleSearchCatalog = (query: string) => {
    setCatalogSearch(query);
    setActiveView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <Header activeView={activeView} onNavigate={setActiveView} />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomePage
            services={services}
            onSelectService={handleSelectService}
            onSearchCatalog={handleSearchCatalog}
            onNavigate={setActiveView}
          />
        )}

        {activeView === 'catalog' && (
          <CatalogPage
            services={services}
            initialSearch={catalogSearch}
            onSelectService={handleSelectService}
          />
        )}

        {activeView === 'admin' && (
          <AdminPage
            services={services}
            onRefreshServices={refreshServices}
          />
        )}
      </main>

      <OrderModal
        service={modalService}
        services={services}
        onClose={() => setModalService(null)}
      />

      <Footer onNavigate={setActiveView} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
