import { createContext, useContext } from "react";
import { useShortlist } from "../hooks/useShortlist.js";

const ShortlistContext = createContext(null);

export function ShortlistProvider({ children }) {
  const value = useShortlist();
  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export const useShortlistContext = () => useContext(ShortlistContext);
