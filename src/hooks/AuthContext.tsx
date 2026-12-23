import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  dob?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const metadataString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

export const mapSupabaseUser = (user: SupabaseUser): AuthUser => {
  const metadata = user.user_metadata ?? {};
  const email = user.email ?? "";
  const name =
    metadataString(metadata.display_name) ??
    metadataString(metadata.full_name) ??
    metadataString(metadata.name) ??
    email.split("@")[0] ??
    "Traveler";

  return {
    id: user.id,
    name: name || "Traveler",
    email,
    dob: metadataString(metadata.dob),
  };
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let receivedAuthEvent = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      receivedAuthEvent = true;
      if (!active) return;
      setUser(session ? mapSupabaseUser(session.user) : null);
      setAuthError(null);
      setIsLoading(false);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || receivedAuthEvent) return;
        if (error) {
          setUser(null);
          setAuthError("Unable to restore your authentication session.");
        } else {
          setUser(data.session ? mapSupabaseUser(data.session.user) : null);
          setAuthError(null);
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!active || receivedAuthEvent) return;
        setUser(null);
        setAuthError("Unable to restore your authentication session.");
        setIsLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error("Unable to sign out. Please try again.");
    }
    setAuthError(null);
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, isLoading, authError, logout }),
    [user, isLoading, authError, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuthContext = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
};
