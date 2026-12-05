import { useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Dialog } from '@capacitor/dialog';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budget from './pages/Budget.jsx';
import SavingsGoals from './pages/SavingsGoals.jsx';
import DebtTracker from './pages/DebtTracker.jsx';
import Reports from './pages/Reports.jsx';
import Wallets from './pages/Wallets.jsx';
import Recurring from './pages/Recurring.jsx';
import SplitBills from './pages/SplitBills.jsx';
import Members from './pages/Members.jsx';
import Settings from './pages/Settings.jsx';
import JoinGroup from './pages/JoinGroup.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import { useApp } from './context/appContext.js';
import { SplashScreen } from '@capacitor/splash-screen';
import { dismissTopOverlay } from './services/backNavigation.js';
import AppUpdateGate from './components/AppUpdateGate.jsx';

export default function App() {
  const { state } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const exitConfirmationOpen = useRef(false);

  useEffect(() => {
    // Hide native splash screen as soon as app is ready
    SplashScreen.hide().catch(err => {
      console.warn('SplashScreen.hide() failed:', err);
    });
  }, []);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return undefined;

    let listenerHandle;
    let disposed = false;

    CapacitorApp.addListener('backButton', async ({ canGoBack }) => {
      if (dismissTopOverlay()) return;

      const isRootPage = location.pathname === '/' || location.pathname === '/auth';
      if (!isRootPage) {
        if (canGoBack) navigate(-1);
        else navigate('/', { replace: true });
        return;
      }

      if (exitConfirmationOpen.current) return;
      exitConfirmationOpen.current = true;
      try {
        const { value } = await Dialog.confirm({
          title: 'Keluar dari Dompet Bersama?',
          message: 'Anda yakin ingin menutup aplikasi?',
          okButtonTitle: 'Keluar',
          cancelButtonTitle: 'Batal',
        });
        if (value) await CapacitorApp.exitApp();
      } catch (error) {
        console.error('Exit confirmation failed:', error);
      } finally {
        exitConfirmationOpen.current = false;
      }
    }).then((handle) => {
      if (disposed) handle.remove();
      else listenerHandle = handle;
    }).catch((error) => {
      console.error('Android back button listener failed:', error);
    });

    return () => {
      disposed = true;
      listenerHandle?.remove();
    };
  }, [location.pathname, navigate]);
  
  // Auth & Onboarding Logic
  const isAuthenticated = !!state.currentUser;
  const hasGroup = state.groups && state.groups.length > 0;

  return (
    <>
      <Routes>
        <Route path="/landing" element={<Landing />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/join/:code" element={<JoinGroup />} />
        
        <Route path="*" element={
          !isAuthenticated ? (
            location.pathname === '/' ? <Landing /> : <Navigate to="/" replace />
          ) : !hasGroup ? (
            <Onboarding />
          ) : (
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/budget" element={<Budget />} />
                <Route path="/goals" element={<SavingsGoals />} />
                <Route path="/debts" element={<DebtTracker />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/wallets" element={<Wallets />} />
                <Route path="/recurring" element={<Recurring />} />
                <Route path="/split-bills" element={<SplitBills />} />
                <Route path="/members" element={<Members />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </Layout>
          )
        } />
      </Routes>

      <AppUpdateGate />

      {/* Toast ditangani oleh react-hot-toast di main.jsx */}
    </>
  );
}
