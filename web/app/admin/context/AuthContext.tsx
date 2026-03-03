'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { JwtPayload, Permission, AuthContextType, hasPermission as checkPermission } from '../types/rbac';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_TOKEN_KEY = 'token';
const USER_DATA_KEY = 'user_data';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<JwtPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Load user from localStorage on mount
  useEffect(() => {
    const loadUser = () => {
      try {
        const userData = localStorage.getItem(USER_DATA_KEY);
        if (userData) {
          setUser(JSON.parse(userData));
        }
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
      const response = await fetch(process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:3000/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: `
            mutation Login($email: String!, $password: String!) {
              login(email: $email, password: $password) {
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
          variables: { email, password },
        }),
      });

      const data = await response.json();

      if (data.errors) {
        throw new Error(data.errors[0].message);
      }

      const { accessToken, refreshToken, user: userData } = data.data.login;

      // Store tokens
      localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      localStorage.setItem('refresh_token', refreshToken);

      // Create JWT payload
      const payload: JwtPayload = {
        sub: userData.id,
        email: userData.email,
        role: userData.role,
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
    localStorage.removeItem('refresh_token');
    localStorage.removeItem(USER_DATA_KEY);
    setUser(null);
    router.push('/admin/login');
  }, [router]);

  const hasPermissionCheck = useCallback((permission: Permission): boolean => {
    if (!user) return false;
    return checkPermission(user.role, permission);
  }, [user]);

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    logout,
    hasPermission: hasPermissionCheck,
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
