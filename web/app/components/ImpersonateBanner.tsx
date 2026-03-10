'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';

export function ImpersonateBanner() {
  const [impersonatedUser, setImpersonatedUser] = useState<{ email: string } | null>(null);

  useEffect(() => {
    const originalToken = localStorage.getItem('impersonate_original_token');
    if (originalToken) {
      try {
        const userData = localStorage.getItem('user_data');
        if (userData) {
          setImpersonatedUser(JSON.parse(userData));
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const handleStopImpersonating = () => {
    const originalToken = localStorage.getItem('impersonate_original_token');
    const originalRefresh = localStorage.getItem('impersonate_original_refresh');
    const originalUser = localStorage.getItem('impersonate_original_user');

    if (originalToken) localStorage.setItem('token', originalToken);
    if (originalRefresh) localStorage.setItem('refresh_token', originalRefresh);
    if (originalUser) localStorage.setItem('user_data', originalUser);

    localStorage.removeItem('impersonate_original_token');
    localStorage.removeItem('impersonate_original_refresh');
    localStorage.removeItem('impersonate_original_user');

    window.location.href = '/admin/users';
  };

  if (!impersonatedUser) return null;

  return (
    <div className="bg-amber-500 text-white px-4 py-2 text-sm flex items-center justify-center gap-3 z-[9999] relative">
      <Eye className="w-4 h-4" />
      <span>
        Voce esta logado como <strong>{impersonatedUser.email}</strong>
      </span>
      <button
        onClick={handleStopImpersonating}
        className="px-3 py-1 bg-white text-amber-600 rounded font-medium hover:bg-amber-50 transition-colors"
      >
        Voltar ao Admin
      </button>
    </div>
  );
}
