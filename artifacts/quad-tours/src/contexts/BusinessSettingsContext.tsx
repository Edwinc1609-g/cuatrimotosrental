import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/auth-fetch";

export interface BusinessSettings {
  companyId?: number;
  name: string;
  legalName: string | null;
  nit: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logoUrl: string | null;
  colorNoPago: string;
  colorAnticipo: string;
  colorPagado: string;
  updatedAt: string;
}

const defaultSettings: BusinessSettings = {
  name: "QuadTours",
  legalName: null, nit: null, address: null, city: null,
  phone: null, email: null, website: null, logoUrl: null,
  colorNoPago: "#ef4444",
  colorAnticipo: "#f59e0b",
  colorPagado: "#22c55e",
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
      const data = await authFetch("/api/business-settings");
      setSettings(data);
    } catch (e) {
      console.warn("Could not load business settings:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <BusinessSettingsContext.Provider value={{ settings, isLoading, refresh }}>
      {children}
    </BusinessSettingsContext.Provider>
  );
}

export function useBusinessSettings() {
  return useContext(BusinessSettingsContext);
}
