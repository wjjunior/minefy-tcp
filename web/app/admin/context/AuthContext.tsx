'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { JwtPayload, Permission, AuthContextType, hasPermission as checkPermission } from '../types/rbac';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_DATA_KEY = 'user_data';
const IMPERSONATE_ORIGINAL_TOKEN_KEY = 'impersonate_original_token';
const IMPERSONATE_ORIGINAL_REFRESH_KEY = 'impersonate_original_refresh';
const IMPERSONATE_ORIGINAL_USER_KEY = 'impersonate_original_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<JwtPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const router = useRouter();

  // Load user from localStorage on mount
  useEffect(() => {
    const loadUser = () => {
      try {
        const userData = localStorage.getItem(USER_DATA_KEY);
        if (userData) {
          setUser(JSON.parse(userData));
        }
        setIsImpersonating(!!localStorage.getItem(IMPERSONATE_ORIGINAL_TOKEN_KEY));
      } catch (error) {
        console.error('Error loading user data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const graphqlUrl = process.env.NEXT_PUBLIC_GRAPHQL_URL || '/graphql';
      const response = await fetch(graphqlUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: `
            mutation Login($input: LoginInput!) {
              login(input: $input) {
                accessToken
                refreshToken
                user {
                  id
                  name
                  email
                  role
                  tenantId
                }
              }
            }
          `,
          variables: { input: { email, password } },
        }),
      });

      const data = await response.json();

      if (data.errors) {
        throw new Error(data.errors[0].message);
      }

      const { accessToken, refreshToken, user: userData } = data.data.login;

      // Store tokens
      localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);

      // Create JWT payload
      // GraphQL returns enum keys (SUPER_ADMIN), normalize to lowercase (super_admin)
      const payload: JwtPayload = {
        sub: userData.id,
        email: userData.email,
        role: (userData.role as string).toLowerCase() as JwtPayload['role'],
        tenantId: userData.tenantId,
        type: 'access',
      };

      // Store user data
      localStorage.setItem(USER_DATA_KEY, JSON.stringify(payload));
      setUser(payload);

      // Redirect based on role
      if (userData.role === 'super_admin') {
        router.push('/admin/tenants');
      } else {
        router.push('/admin/operations');
      }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
    localStorage.removeItem(IMPERSONATE_ORIGINAL_TOKEN_KEY);
    localStorage.removeItem(IMPERSONATE_ORIGINAL_REFRESH_KEY);
    localStorage.removeItem(IMPERSONATE_ORIGINAL_USER_KEY);
    setUser(null);
    setIsImpersonating(false);
    router.push('/admin/login');
  }, [router]);

  const impersonate = useCallback((accessToken: string, refreshTokenValue: string, userData: { id: string | number; name: string; email: string; role: string; tenantId: number | null }) => {
    // Save original super admin tokens
    const currentToken = localStorage.getItem(AUTH_TOKEN_KEY);
    const currentRefresh = localStorage.getItem(REFRESH_TOKEN_KEY);
    const currentUser = localStorage.getItem(USER_DATA_KEY);
    if (currentToken) localStorage.setItem(IMPERSONATE_ORIGINAL_TOKEN_KEY, currentToken);
    if (currentRefresh) localStorage.setItem(IMPERSONATE_ORIGINAL_REFRESH_KEY, currentRefresh);
    if (currentUser) localStorage.setItem(IMPERSONATE_ORIGINAL_USER_KEY, currentUser);

    // Apply impersonated user tokens
    localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshTokenValue);

    const payload: JwtPayload = {
      sub: typeof userData.id === 'string' ? parseInt(userData.id, 10) : userData.id,
      email: userData.email,
      role: (userData.role as string).toLowerCase() as JwtPayload['role'],
      tenantId: userData.tenantId,
      type: 'access',
    };
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(payload));
    setUser(payload);
    setIsImpersonating(true);

    // Redirect to dashboard as the impersonated user
    window.location.href = '/dashboard';
  }, []);

  const stopImpersonating = useCallback(() => {
    // Restore original super admin tokens
    const originalToken = localStorage.getItem(IMPERSONATE_ORIGINAL_TOKEN_KEY);
    const originalRefresh = localStorage.getItem(IMPERSONATE_ORIGINAL_REFRESH_KEY);
    const originalUser = localStorage.getItem(IMPERSONATE_ORIGINAL_USER_KEY);

    if (originalToken) localStorage.setItem(AUTH_TOKEN_KEY, originalToken);
    if (originalRefresh) localStorage.setItem(REFRESH_TOKEN_KEY, originalRefresh);
    if (originalUser) {
      localStorage.setItem(USER_DATA_KEY, originalUser);
      setUser(JSON.parse(originalUser));
    }

    localStorage.removeItem(IMPERSONATE_ORIGINAL_TOKEN_KEY);
    localStorage.removeItem(IMPERSONATE_ORIGINAL_REFRESH_KEY);
    localStorage.removeItem(IMPERSONATE_ORIGINAL_USER_KEY);
    setIsImpersonating(false);

    // Redirect back to admin users
    window.location.href = '/admin/users';
  }, []);

  const refreshToken = useCallback(async (): Promise<boolean> => {
    const storedRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!storedRefreshToken) {
      logout();
      return false;
    }

    try {
      const graphqlUrl = process.env.NEXT_PUBLIC_GRAPHQL_URL || '/graphql';
      const response = await fetch(graphqlUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `
            mutation RefreshToken($input: RefreshTokenInput!) {
              refreshToken(input: $input) {
                accessToken
                refreshToken
                user {
                  id
                  name
                  email
                  role
                  tenantId
                }
              }
            }
          `,
          variables: { input: { token: storedRefreshToken } },
        }),
      });

      const data = await response.json();

      if (data.errors || !data.data?.refreshToken) {
        logout();
        return false;
      }

      const { accessToken, refreshToken: newRefreshToken, user: userData } = data.data.refreshToken;

      localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, newRefreshToken);

      // Update user data if returned
      if (userData) {
        const payload: JwtPayload = {
          sub: userData.id,
          email: userData.email,
          role: (userData.role as string).toLowerCase() as JwtPayload['role'],
          tenantId: userData.tenantId,
          type: 'access',
        };
        localStorage.setItem(USER_DATA_KEY, JSON.stringify(payload));
        setUser(payload);
      }

      return true;
    } catch (error) {
      console.error('Token refresh error:', error);
      logout();
      return false;
    }
  }, [logout]);

  const hasPermissionCheck = useCallback((permission: Permission): boolean => {
    if (!user) return false;
    return checkPermission(user.role, permission);
  }, [user]);

  const value: AuthContextType = {
    user,
    isLoading,
    isImpersonating,
    login,
    logout,
    refreshToken,
    hasPermission: hasPermissionCheck,
    impersonate,
    stopImpersonating,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
