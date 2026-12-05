import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import TopBar from './TopBar';
import NotificationsDrawer from '../notifications/NotificationsDrawer';

export default function AppShell() {
  const location = useLocation();
  const section = location.pathname.split('/')[1] || 'discover';

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-cream">
      <Sidebar />
      <div className="min-w-0 lg:pl-[268px]">
        <TopBar />
        <main className="mx-auto w-full max-w-[1300px] px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
      <MobileNav />
      <NotificationsDrawer />
    </div>
  );
}
