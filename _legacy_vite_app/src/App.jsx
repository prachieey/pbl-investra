/**
 * Main Application Router (`src/App.jsx`)
 *
 * Purpose:
 *   Defines all client-side routes using React Router v7:
 *   - Standalone auth pages (`/login`, `/signup`, `/register`, `/verify-email`)
 *   - Public market intelligence pages inside `AppShell` (`/`, `/discover`, `/discover/:symbol`, `/compare`, `/insights`, `/finfluencers`)
 *   - Protected user pages wrapped in `<ProtectedRoute>` (`/trading`, `/portfolio`, `/watchlist`, `/profile`)
 *   Wraps the whole app in `<AuthProvider>` (session state) and `<ErrorBoundary>` (crash fallback).
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';
import GuestRoute from './components/auth/GuestRoute.jsx';
import AppShell from './components/layout/AppShell.jsx';
import AuthPage from './pages/AuthPage.jsx';
import VerifyEmailPage from './pages/VerifyEmailPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Discover from './pages/Discover.jsx';
import StockDetail from './pages/StockDetail.jsx';
import Compare from './pages/Compare.jsx';
import Insights from './pages/Insights.jsx';
import Trading from './pages/Trading.jsx';
import WatchlistPage from './pages/WatchlistPage.jsx';
import Finfluencers from './pages/Finfluencers.jsx';
import ProfileDetail from './pages/ProfileDetail.jsx';
import FinfluencerDetail from './pages/FinfluencerDetail.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import NotFound from './pages/NotFound.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary>
          <Routes>
            {/* Standalone Auth & Email Verification Pages */}
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <AuthPage />
                </GuestRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <GuestRoute>
                  <AuthPage />
                </GuestRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestRoute>
                  <AuthPage />
                </GuestRoute>
              }
            />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Main Application Shell */}
            <Route path="/" element={<AppShell />}>
              {/* Public Market Intelligence Pages */}
              <Route index element={<Dashboard />} />
              <Route path="discover" element={<Discover />} />
              <Route path="discover/:symbol" element={<StockDetail />} />
              <Route path="compare" element={<Compare />} />
              <Route path="insights" element={<Insights />} />
              <Route path="finfluencers" element={<Finfluencers />} />
              <Route path="finfluencers/profile/:id" element={<ProfileDetail />} />
              <Route path="finfluencers/:id" element={<FinfluencerDetail />} />

              {/* Protected User Features (Paper Trading, Portfolio, Watchlist, Trade Journal, Profile) */}
              <Route
                path="trading"
                element={
                  <ProtectedRoute featureName="Paper Trading & Virtual Portfolio">
                    <Trading />
                  </ProtectedRoute>
                }
              />
              <Route
                path="portfolio"
                element={
                  <ProtectedRoute featureName="Virtual Portfolio">
                    <Navigate to="/trading" replace />
                  </ProtectedRoute>
                }
              />
              <Route
                path="watchlist"
                element={
                  <ProtectedRoute featureName="Personal Watchlist">
                    <WatchlistPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="profile"
                element={
                  <ProtectedRoute featureName="Profile & Account Settings">
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
