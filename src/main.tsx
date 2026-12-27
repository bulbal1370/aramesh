import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AdminAuthProvider} from './components/AdminAuthContext.tsx';
import {AuthProvider} from './components/AuthContext.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <AdminAuthProvider>
        <App />
      </AdminAuthProvider>
    </AuthProvider>
  </ErrorBoundary>,
);
