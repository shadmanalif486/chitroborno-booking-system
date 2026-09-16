import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './website/components/Navbar';
import Footer from './website/components/Footer';
import CustomCursor from './website/components/CustomCursor';
import { AuthProvider } from './lib/AuthContext';

const Home = lazy(() => import('./website/pages/Home'));
const Photos = lazy(() => import('./website/pages/Photos'));
const Films = lazy(() => import('./website/pages/Films'));
const Packages = lazy(() => import('./website/pages/Packages'));
const About = lazy(() => import('./website/pages/About'));
const Booking = lazy(() => import('./website/pages/Booking'));
const FindMyPhotos = lazy(() => import('./website/pages/FindMyPhotos'));
const Admin = lazy(() => import('./website/pages/Admin'));
const BookingApp = lazy(() => import('./BookingApp'));

function LoadingFallback() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div key={location.pathname}>
        <Suspense fallback={<LoadingFallback />}>
          <Routes location={location}>
            <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
            <Route path="/photos" element={<PageWrapper><Photos /></PageWrapper>} />
            <Route path="/films" element={<PageWrapper><Films /></PageWrapper>} />
            <Route path="/packages" element={<PageWrapper><Packages /></PageWrapper>} />
            <Route path="/packages/:packageId" element={<PageWrapper><Packages /></PageWrapper>} />
            <Route path="/about" element={<PageWrapper><About /></PageWrapper>} />
            <Route path="/booking" element={<BookingApp />} />
            <Route path="/find-my-photos" element={<PageWrapper><FindMyPhotos /></PageWrapper>} />
            <Route path="/admin" element={<PageWrapper><Admin /></PageWrapper>} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, filter: "blur(10px)", scale: 0.98 }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
      exit={{ opacity: 0, y: -20, filter: "blur(10px)", scale: 1.02 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function App() {
  const location = useLocation();
  const isBookingPage = location.pathname === '/booking';
  
  // Checking both legacy webview injection and Capacitor native detection
  const isNativeAndroid = typeof window !== 'undefined' && 
    (!!(window as any).Android || (window as any).Capacitor?.isNativePlatform());

  React.useEffect(() => {
    // Force redirect to booking page if running natively
    if (isNativeAndroid && location.pathname !== '/booking') {
      window.location.replace('/booking');
    }
  }, [isNativeAndroid, location]);

  React.useEffect(() => {
    if (isBookingPage) {
      document.body.classList.add('booking-page');
    } else {
      document.body.classList.remove('booking-page');
    }
  }, [isBookingPage]);

  // If native Android, don't show cursor, navbar, or footer. Render raw.
  if (isNativeAndroid) {
    return (
      <AuthProvider>
        <div className="min-h-screen bg-black text-white font-sans selection:bg-orange-500 selection:text-white flex flex-col overflow-x-hidden">
          <main className="flex-grow">
            <AnimatedRoutes />
          </main>
        </div>
      </AuthProvider>
    );
  }

  return (
    <AuthProvider>
      {!isBookingPage && <CustomCursor />}
      <div className="min-h-screen bg-black text-white font-sans selection:bg-orange-500 selection:text-white flex flex-col overflow-x-hidden">
        {!isBookingPage && <Navbar />}
        <main className="flex-grow">
          <AnimatedRoutes />
        </main>
        {!isBookingPage && <Footer />}
      </div>
    </AuthProvider>
  );
}

export default function AppWrapper() {
  return (
    <Router>
      <App />
    </Router>
  );
}
