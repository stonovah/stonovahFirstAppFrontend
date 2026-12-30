// src/components/RequireRole.jsx (replaces the previous version)
import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROUTES, homeFor } from '../config/routes';
import { isInactiveAccount } from '../utils/publishingCustomer';
import NoAccess from './NoAccess';

export default function RequireRole({ role, permission, children }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <div className="min-h-screen bg-brand-black text-white flex items-center justify-center font-mono text-xs font-bold">LOADING…</div>;
  }
  if (!user) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname + location.search }} />;

  if (role === 'CUSTOMER' && isInactiveAccount(user)) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h2 className="text-2xl font-black">Account unavailable</h2>
        <p className="mt-3 text-sm text-white/60">Your reader account is not active. Contact the Publishing desk if you think this is a mistake.</p>
        <Link to={ROUTES.login} className="mt-5 inline-block text-xs font-bold text-red-400 underline">Back to sign in</Link>
      </div>
    );
  }

  // Team members (STAFF) share the organizer area
  const inArea = role === 'ORGANIZER' ? user.role === 'ORGANIZER' || user.role === 'STAFF' : user.role === role;
  if (!inArea) return <Navigate to={homeFor(user)} replace />;

  if (user.role === 'ORGANIZER') {
    // KYC never submitted, or rejected -> back to onboarding. PENDING/VERIFIED may use the dashboard.
    const p = user.organizerProfile;
    if (!p?.organizerType || p.kycStatus === 'REJECTED') return <Navigate to={ROUTES.organizerRegister} replace />;
  }

  if (permission && !(user.access?.permissions || []).includes(permission)) return <NoAccess />;
  return children;
}