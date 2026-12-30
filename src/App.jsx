import { useState, useEffect, useCallback } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import ChatApp from "./Pages/ChatApp";
import LoginPage from "./Pages/LoginPage";
import SignupPage from "./Pages/SignupPage";
import NotFound from "./Pages/NotFound";
import UnderConstruction from "./Pages/UnderConstruction";
import api from "./utils/api";
import socket from "./socket";
import { AuthContext, clearAuthStorage } from "./context/AuthContext";

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return (
      localStorage.getItem("isAuthenticated") === "true" &&
      Boolean(localStorage.getItem("accessToken"))
    );
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("gupshup_theme") || "dark";
  });

  // Apply theme class to document root
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("gupshup_theme", theme);
  }, [theme]);

  // Sync auth across tabs
  useEffect(() => {
    const handleStorageChange = () => {
      const storedAuth =
        localStorage.getItem("isAuthenticated") === "true" &&
        Boolean(localStorage.getItem("accessToken"));
      setIsAuthenticated(storedAuth);
      if (!storedAuth) {
        setCurrentUser(null);
        socket.disconnect();
      }
    };

    const handleAuthExpired = () => {
      clearAuthStorage();
      setIsAuthenticated(false);
      setCurrentUser(null);
      socket.disconnect();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("auth-expired", handleAuthExpired);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("auth-expired", handleAuthExpired);
    };
  }, []);

  // Fetch logged-in user profile when authenticated
  const refreshCurrentUser = useCallback(async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;
    try {
      const res = await api.get("/users/me");
      if (res.data?.success && res.data.data) {
        const user = res.data.data;
        setCurrentUser(user);
        localStorage.setItem("userId", user._id);
        if (user.theme) setTheme(user.theme);
      }
    } catch (err) {
      console.error("Failed to fetch current user:", err);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      localStorage.setItem("isAuthenticated", "true");
      refreshCurrentUser();
    } else {
      localStorage.removeItem("isAuthenticated");
    }
  }, [isAuthenticated, refreshCurrentUser]);

  const logout = useCallback(async () => {
    try {
      const token = localStorage.getItem("accessToken");
      if (token) {
        await api.post("/users/logout", {});
      }
    } catch (err) {
      // Proceed with local logout even if token expired/network failed
      console.warn("Logout request failed:", err?.response?.data?.message || err.message);
    } finally {
      clearAuthStorage();
      socket.disconnect();
      setCurrentUser(null);
      setIsAuthenticated(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        setIsAuthenticated,
        currentUser,
        setCurrentUser,
        refreshCurrentUser,
        theme,
        setTheme,
        logout,
      }}
    >
      <Router>
        <Routes>
          <Route
            path="/login"
            element={!isAuthenticated ? <LoginPage /> : <Navigate to="/" />}
          />
          <Route
            path="/signup"
            element={!isAuthenticated ? <SignupPage /> : <Navigate to="/" />}
          />
          <Route
            path="/"
            element={isAuthenticated ? <ChatApp /> : <Navigate to="/login" />}
          />
          <Route
            path="/settings"
            element={
              isAuthenticated ? (
                <ChatApp showSettings={true} />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/profile"
            element={
              isAuthenticated ? (
                <ChatApp showUserProfile={true} />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route path="/under-construction" element={<UnderConstruction />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthContext.Provider>
  );
};

export default App;
