import React, { Component, Suspense, lazy, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ClientLayout } from '@/components/ClientLayout';
import { Loader2 } from 'lucide-react';
import { normalizePathname, routeLoaders } from '@/route-loaders';

const Home = lazy(routeLoaders.home);
const ForgotPassword = lazy(routeLoaders.forgotPassword);
const Guest = lazy(routeLoaders.guest);
const Helpers = lazy(routeLoaders.helpers);
const History = lazy(routeLoaders.history);
const InventoryReport = lazy(routeLoaders.inventoryReport);
const Login = lazy(routeLoaders.login);
const MagazineDisplay = lazy(routeLoaders.magazineDisplay);
const OrderForm = lazy(routeLoaders.orderForm);
const OrderSchedule = lazy(routeLoaders.orderSchedule);
const Posters = lazy(routeLoaders.posters);
const PublicPostersPage = lazy(routeLoaders.publicPosters);
const Profile = lazy(routeLoaders.profile);
const Register = lazy(routeLoaders.register);
const S60 = lazy(routeLoaders.s60);
const SpecialOrders = lazy(routeLoaders.specialOrders);
const Stats = lazy(routeLoaders.stats);
const NotFound = lazy(routeLoaders.notFound);

const EMPTY_PROMISE = Promise.resolve({});

function RouteFallback() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh] gap-3 p-4">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
        Carregando...
      </p>
    </div>
  );
}

class RouteErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; resetKey: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error('Erro ao carregar página:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] gap-4 p-6 text-center">
          <p className="text-sm font-black uppercase tracking-wider text-foreground">
            Não foi possível carregar esta tela
          </p>
          <p className="text-xs text-muted-foreground max-w-sm">
            Verifique sua conexão ou recarregue o aplicativo para tentar novamente.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase tracking-widest shadow-sm hover:opacity-90"
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Router({ pathname }: { pathname: string }) {
  const normalized = normalizePathname(pathname);

  if (normalized.startsWith('/guest/')) {
    const token = normalized.replace('/guest/', '');
    return <Guest token={token} />;
  }

  if (normalized.startsWith('/posters/public/') || normalized.startsWith('/cartazes/public/')) {
    const userId = normalized.replace(/^\/(posters|cartazes)\/public\//, '');
    return <PublicPostersPage userId={userId} />;
  }
  if (normalized.startsWith('/public-posters/')) {
    const userId = normalized.replace('/public-posters/', '');
    return <PublicPostersPage userId={userId} />;
  }

  switch (normalized) {
    case '/':
      return <Home />;
    case '/login':
      return <Login />;
    case '/register':
      return <Register />;
    case '/forgot-password':
      return <ForgotPassword />;
    case '/helpers':
      return <Helpers />;
    case '/history':
      return <History params={EMPTY_PROMISE} searchParams={EMPTY_PROMISE} />;
    case '/inventory-report':
      return <InventoryReport />;
    case '/magazine-display':
      return <MagazineDisplay />;
    case '/posters':
    case '/cartazes':
      return <Posters />;
    case '/order-form':
      return <OrderForm />;
    case '/order-schedule':
      return <OrderSchedule />;
    case '/profile':
      return <Profile />;
    case '/s60':
      return <S60 />;
    case '/special-orders':
      return <SpecialOrders />;
    case '/stats':
      return <Stats />;
    default:
      return <NotFound />;
  }
}

export default function App() {
  const pathname = usePathname();
  return (
    <ClientLayout>
      <div className="flex-1 flex flex-col">
        <RouteErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteFallback />}>
            <Router pathname={pathname} />
          </Suspense>
        </RouteErrorBoundary>
      </div>
    </ClientLayout>
  );
}
