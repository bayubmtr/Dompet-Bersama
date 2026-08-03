import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AppProvider } from './context/AppContext.jsx'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
        <Toaster
          position="bottom-center"
          containerStyle={{
            bottom: 'var(--toast-bottom-offset)',
            left: 'var(--safe-left)',
            right: 'var(--safe-right)',
          }}
          toastOptions={{
            duration: 2500,
            style: {
              background: '#1c1c28',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '12px',
              fontSize: '0.85rem',
              fontWeight: 600,
              padding: '12px 18px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            },
            success: {
              iconTheme: { primary: '#10b981', secondary: '#fff' },
              style: { borderLeft: '3px solid #10b981' },
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#fff' },
              style: { borderLeft: '3px solid #ef4444' },
            },
          }}
        />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
)
