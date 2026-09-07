import React from 'react';
import { usePathname } from 'next/navigation';
import { ClientLayout } from '@/components/ClientLayout';
import { motion, AnimatePresence } from 'motion/react';

import Home from '@/app/page';
import ForgotPassword from '@/app/forgot-password/page';
import Guest from '@/app/guest/[token]/page';
import Helpers from '@/app/helpers/page';
import History from '@/app/history/page';
import InventoryReport from '@/app/inventory-report/page';
import Login from '@/app/login/page';
import MagazineDisplay from '@/app/magazine-display/page';
import OrderForm from '@/app/order-form/page';
import OrderSchedule from '@/app/order-schedule/page';
import Posters from '@/app/posters/page';
import PublicPostersPage from '@/app/posters/public/[userId]/page';
import Profile from '@/app/profile/page';
import Register from '@/app/register/page';
import S60 from '@/app/s60/page';
import SpecialOrders from '@/app/special-orders/page';
import Stats from '@/app/stats/page';
import NotFound from '@/app/not-found';

function Router() {
  const pathname = usePathname();

  // Handle dynamic guest route: /guest/[token]
  if (pathname.startsWith('/guest/')) {
    const token = pathname.replace('/guest/', '');
    return <Guest token={token} />;
  }

  // Handle dynamic public posters route: /posters/public/[userId], /cartazes/public/[userId], /public-posters/[userId]
  if (pathname.startsWith('/posters/public/') || pathname.startsWith('/cartazes/public/')) {
    const userId = pathname.replace(/^\/(posters|cartazes)\/public\//, '').split('?')[0];
    return <PublicPostersPage userId={userId} />;
  }
  if (pathname.startsWith('/public-posters/')) {
    const userId = pathname.replace('/public-posters/', '').split('?')[0];
    return <PublicPostersPage userId={userId} />;
  }

  switch (pathname) {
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
      return <History params={Promise.resolve({})} searchParams={Promise.resolve({})} />;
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
      <AnimatePresence mode="wait">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="flex-1 flex flex-col"
        >
          <Router />
        </motion.div>
      </AnimatePresence>
    </ClientLayout>
  );
}
