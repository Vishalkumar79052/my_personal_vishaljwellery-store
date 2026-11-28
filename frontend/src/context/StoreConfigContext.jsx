import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../api/axios.js";

const DEFAULT_CONFIG = {
  storeName: "Vishal Jewellery Store",
  tagline: "Haute Joaillerie & Certified Solitaires",
  contactEmail: "contact@vishaljewellery.com",
  contactPhone: "+91 98765 43210",
  currency: "USD",
  currencySymbol: "$",
  freeShippingThreshold: 500,
  storeAddress: "104 Heritage Jewellers Boulevard, Zaveri Bazaar, Mumbai 400002, India",
  aboutStory:
    "Dedicated to handcrafted timeless bridal jewelry, solitaire diamonds, and precious gemstone heirlooms.",
  categories: [],
};

const StoreConfigContext = createContext({
  config: DEFAULT_CONFIG,
  refreshConfig: () => {},
});

export const StoreConfigProvider = ({ children }) => {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  const refreshConfig = useCallback(async () => {
    try {
      const { data } = await api.get("/store/config");
      if (data && typeof data === "object") {
        setConfig((prev) => ({ ...prev, ...data }));
      }
    } catch {
      // Keep defaults if offline
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  return (
    <StoreConfigContext.Provider value={{ config, refreshConfig }}>
      {children}
    </StoreConfigContext.Provider>
  );
};

export const useStoreConfig = () => useContext(StoreConfigContext);
