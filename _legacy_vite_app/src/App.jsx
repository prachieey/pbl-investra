import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import { DemoProfileProvider } from './context/DemoProfileContext.jsx';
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
import ProfilePage from './pages/ProfilePage.jsx';
import NotFound from './pages/NotFound.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';

export function App() {
  return (
    <BrowserRouter>
      <DemoProfileProvider>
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
              {/* Optional Local Demo Profile Route (no route guards) */}
              <Route path="profile" element={<ProfilePage />} />
              {/* Styled 404 Route */}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </DemoProfileProvider>
    </BrowserRouter>
  );
}

export default App;
