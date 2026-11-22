export const routeLoaders = {
  home: () => import('@/app/page'),
  login: () => import('@/app/login/page'),
  register: () => import('@/app/register/page'),
  forgotPassword: () => import('@/app/forgot-password/page'),
  helpers: () => import('@/app/helpers/page'),
  history: () => import('@/app/history/page'),
  inventoryReport: () => import('@/app/inventory-report/page'),
  magazineDisplay: () => import('@/app/magazine-display/page'),
  posters: () => import('@/app/posters/page'),
  publicPosters: () => import('@/app/posters/public/[userId]/page'),
  guest: () => import('@/app/guest/[token]/page'),
  orderForm: () => import('@/app/order-form/page'),
  orderSchedule: () => import('@/app/order-schedule/page'),
  profile: () => import('@/app/profile/page'),
  s60: () => import('@/app/s60/page'),
  specialOrders: () => import('@/app/special-orders/page'),
  stats: () => import('@/app/stats/page'),
  notFound: () => import('@/app/not-found'),
};

const prefetchedRoutes = new Set<string>();

export function normalizePathname(rawPath: string): string {
  const pathOnly = rawPath.split('?')[0].split('#')[0] || '/';
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    return pathOnly.slice(0, -1);
  }
  return pathOnly;
}

export function prefetchRoute(href: string) {
  if (!href || typeof href !== 'string' || !href.startsWith('/')) return;
  const pathname = normalizePathname(href);
  if (prefetchedRoutes.has(pathname)) return;
  prefetchedRoutes.add(pathname);

  let loader: (() => Promise<unknown>) | undefined;
  if (pathname === '/') loader = routeLoaders.home;
  else if (pathname === '/login') loader = routeLoaders.login;
  else if (pathname === '/register') loader = routeLoaders.register;
  else if (pathname === '/forgot-password') loader = routeLoaders.forgotPassword;
  else if (pathname === '/helpers') loader = routeLoaders.helpers;
  else if (pathname === '/history') loader = routeLoaders.history;
  else if (pathname === '/inventory-report') loader = routeLoaders.inventoryReport;
  else if (pathname === '/magazine-display') loader = routeLoaders.magazineDisplay;
  else if (pathname === '/posters' || pathname === '/cartazes') loader = routeLoaders.posters;
  else if (pathname === '/order-form') loader = routeLoaders.orderForm;
  else if (pathname === '/order-schedule') loader = routeLoaders.orderSchedule;
  else if (pathname === '/profile') loader = routeLoaders.profile;
  else if (pathname === '/s60') loader = routeLoaders.s60;
  else if (pathname === '/special-orders') loader = routeLoaders.specialOrders;
  else if (pathname === '/stats') loader = routeLoaders.stats;
  else if (pathname.startsWith('/guest/')) loader = routeLoaders.guest;
  else if (
    pathname.startsWith('/posters/public/') ||
    pathname.startsWith('/cartazes/public/') ||
    pathname.startsWith('/public-posters/')
  ) {
    loader = routeLoaders.publicPosters;
  }

  if (loader) {
    loader().catch(() => {
      prefetchedRoutes.delete(pathname);
    });
  }
}
