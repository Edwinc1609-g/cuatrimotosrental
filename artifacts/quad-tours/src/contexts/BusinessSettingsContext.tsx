import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export interface BusinessSettings {
  id: number;
  name: string;
  legalName: string | null;
  nit: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logoUrl: string | null;
  updatedAt: string;
}

const defaultSettings: BusinessSettings = {
  id: 1,
  name: "QuadTours",
  legalName: null,
  nit: null,
  address: null,
  city: null,
  phone: null,
  email: null,
  website: null,
  logoUrl: null,
  updatedAt: new Date().toISOString(),
};

interface BusinessSettingsContextValue {
  settings: BusinessSettings;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

const BusinessSettingsContext = createContext<BusinessSettingsContextValue>({
  settings: defaultSettings,
  isLoading: true,
  refresh: async () => {},
});

export function BusinessSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<BusinessSettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch("/api/business-settings");
      setSettings(data);
    } catch (e) {
      console.warn("Could not load business settings:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <BusinessSettingsContext.Provider value={{ settings, isLoading, refresh }}>
      {children}
    </BusinessSettingsContext.Provider>
  );
}

export function useBusinessSettings() {
  return useContext(BusinessSettingsContext);
}
