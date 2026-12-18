import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import TopBar from './TopBar';
import NotificationsDrawer from '../notifications/NotificationsDrawer';
import GiftCelebration from '../gifts/GiftCelebration';

export default function AppShell() {
  const location = useLocation();
  const section = location.pathname.split('/')[1] || 'discover';
  const [chromeHidden, setChromeHidden] = useState(false);
  const lastScrollY = useRef(0);
  const scrollDelta = useRef(0);
  const scrollFrame = useRef(0);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    lastScrollY.current = 0;
    scrollDelta.current = 0;
    setChromeHidden(false);
  }, [location.pathname]);

  useEffect(() => {
    lastScrollY.current = Math.max(0, window.scrollY || 0);

    const update = () => {
      scrollFrame.current = 0;
      const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const diff = y - lastScrollY.current;
      lastScrollY.current = y;

      if (y <= 56) {
        scrollDelta.current = 0;
        setChromeHidden(false);
        return;
      }
      if (diff === 0) return;

      if ((diff > 0 && scrollDelta.current < 0) || (diff < 0 && scrollDelta.current > 0)) {
        scrollDelta.current = 0;
      }
      scrollDelta.current += diff;

      if (Math.abs(scrollDelta.current) < 10) return;
      setChromeHidden(scrollDelta.current > 0);
      scrollDelta.current = 0;
    };

    const onScroll = () => {
      if (scrollFrame.current) return;
      scrollFrame.current = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollFrame.current) window.cancelAnimationFrame(scrollFrame.current);
    };
  }, []);

  return (
    <div className="min-h-dvh bg-cream">
      <Sidebar />
      <div className="min-w-0 lg:pl-[268px]">
        <TopBar isHidden={chromeHidden} />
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
      <MobileNav isHidden={chromeHidden} />
      <NotificationsDrawer />
      <GiftCelebration />
    </div>
  );
}
