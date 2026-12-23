import { createContext, useContext } from "react";
import { useShortlist } from "../hooks/useShortlist.js";
import { useAuth } from "./AuthContext.jsx";
import { useToast } from "./ToastContext.jsx";

const ShortlistContext = createContext(null);

export function ShortlistProvider({ children }) {
  const { user, checking } = useAuth();
  const toast = useToast();
  const value = useShortlist(user, checking, toast);
  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export const useShortlistContext = () => useContext(ShortlistContext);
