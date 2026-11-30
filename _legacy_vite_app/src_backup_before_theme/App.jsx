import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext.jsx';
import AppShell from './components/layout/AppShell.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Discover from './pages/Discover.jsx';
import StockDetail from './pages/StockDetail.jsx';
import Compare from './pages/Compare.jsx';
import Insights from './pages/Insights.jsx';
import Trading from './pages/Trading.jsx';
import Finfluencers from './pages/Finfluencers.jsx';
import ProfileDetail from './pages/ProfileDetail.jsx';
import FinfluencerDetail from './pages/FinfluencerDetail.jsx';
import AuthPage from './pages/AuthPage.jsx';
import NotFound from './pages/NotFound.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="discover" element={<Discover />} />
              <Route path="discover/:symbol" element={<StockDetail />} />
              <Route path="compare" element={<Compare />} />
              <Route path="insights" element={<Insights />} />
              <Route path="trading" element={<Trading />} />
              <Route path="finfluencers" element={<Finfluencers />} />
              <Route path="finfluencers/profile/:id" element={<ProfileDetail />} />
              <Route path="finfluencers/:id" element={<FinfluencerDetail />} />
              {/* Authentication & Profile Routes */}
              <Route path="login" element={<AuthPage />} />
              <Route path="signin" element={<AuthPage />} />
              <Route path="signup" element={<AuthPage />} />
              <Route path="register" element={<AuthPage />} />
              <Route path="auth" element={<AuthPage />} />
              <Route path="profile" element={<AuthPage />} />
              {/* Styled 404 Route */}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
