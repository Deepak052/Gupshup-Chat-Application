import { createContext } from "react";

export const AuthContext = createContext();

export const clearAuthStorage = () => {
  const keysToRemove = [
    "accessToken",
    "refreshToken",
    "userId",
    "isAuthenticated",
    "userAbout",
    "userName",
    "clientName",
    "clientAbout",
    "clientIsMuted",
    "clientDisappearingMessages",
    "clientAdvancedPrivacy",
    "chat_null_disappearing",
    "chat_null_favourite",
    "chat_null_muted",
  ];
  keysToRemove.forEach((key) => localStorage.removeItem(key));
};
