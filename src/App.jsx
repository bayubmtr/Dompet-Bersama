import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budget from './pages/Budget.jsx';
import SavingsGoals from './pages/SavingsGoals.jsx';
import DebtTracker from './pages/DebtTracker.jsx';
import Reports from './pages/Reports.jsx';
import Members from './pages/Members.jsx';
import Settings from './pages/Settings.jsx';
import JoinGroup from './pages/JoinGroup.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import { useApp } from './context/appContext.js';
import { SplashScreen } from '@capacitor/splash-screen';

export default function App() {
  const { state } = useApp();

  useEffect(() => {
    // Hide native splash screen as soon as app is ready
    SplashScreen.hide().catch(err => {
      console.warn('SplashScreen.hide() failed:', err);
    });
  }, []);
  
  // Auth & Onboarding Logic
  const isAuthenticated = !!state.currentUser;
  const hasGroup = state.groups && state.groups.length > 0;

  return (
    <>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/join/:code" element={<JoinGroup />} />
        
        <Route path="*" element={
          !isAuthenticated ? (
            <Navigate to="/auth" replace />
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
                <Route path="/members" element={<Members />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </Layout>
          )
        } />
      </Routes>

      {/* Toast ditangani oleh react-hot-toast di main.jsx */}
    </>
  );
}
