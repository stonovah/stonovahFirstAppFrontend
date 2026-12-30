import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/organizer';

const AdminContext = createContext(null);

const initialSettings = {
  feeRate: 0,
  feeFloorGbp: 0,
  feeFloorNgn: 0,
  allowFeeChoice: true,
  advancePct: 0,
  advanceCapacityPct: 0,
  advanceDaysBefore: 0,
  clearingTime: '00:00',
  custodian: '',
  modifiedBy: 'system',
  modifiedAt: new Date().toISOString(),
  rails: [],
  integrations: [],
};

const notify = (message) => toast(message);
const noop = () => {};

const fallback = {
  session: null,
  settings: initialSettings,
  organizers: [],
  login: async () => null,
  saveSettings: noop,
  disburse: noop,
  notify,
};

export function AdminProvider({ children }) {
  const [session, setSession] = useState(null);
  const [settings, setSettings] = useState(initialSettings);

  const login = useCallback(async (email, password, options = {}) => {
    const result = await authApi.login(email, password);
    setSession(result?.user ?? { email, trust: Boolean(options.trust) });
    return result;
  }, []);

  const saveSettings = useCallback((next) => {
    setSettings((current) => ({ ...current, ...next, modifiedAt: new Date().toISOString() }));
  }, []);

  const value = useMemo(() => ({
    session,
    settings,
    organizers: [],
    login,
    saveSettings,
    disburse: noop,
    notify,
  }), [session, settings, login, saveSettings]);

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  return useContext(AdminContext) ?? fallback;
}
