// keeps track of who is signed in so any page can use it
import { createContext, useContext, useEffect, useState } from "react";
import { getProfile, handleSignedOut, isSignedIn, setToken } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // user is the profile from /me, or null when signed out
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isSignedIn());

  const loadUser = () =>
    getProfile().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));

  useEffect(() => {
    handleSignedOut(() => setUser(null));
    if (isSignedIn()) loadUser();
  }, []);

  const signIn = (googleToken) => {
    setToken(googleToken);
    setLoading(true);
    loadUser();
  };

  const signOut = () => {
    setToken(null);
    setUser(null);
    window.google?.accounts.id.disableAutoSelect();
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, reloadUser: loadUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
