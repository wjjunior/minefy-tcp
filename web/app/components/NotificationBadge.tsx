'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface NotificationBadgeProps {
  count: number;
  hasNewAlert: boolean;
  onClick?: () => void;
}

export function NotificationBadge({ count, hasNewAlert, onClick }: NotificationBadgeProps) {
  const [isPulsing, setIsPulsing] = useState(false);

  // Trigger pulse animation when new alert arrives
  useEffect(() => {
    if (hasNewAlert) {
      setIsPulsing(true);
      const timer = setTimeout(() => setIsPulsing(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasNewAlert, count]);

  return (
    <Link
      href="/alerts"
      onClick={onClick}
      className="relative inline-flex items-center p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
      aria-label="Ver alertas"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-6 w-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>

      {count > 0 && (
        <span
          className={`
            absolute -top-1 -right-1 inline-flex items-center justify-center
            min-w-[20px] h-5 px-1.5 text-xs font-bold text-white
            bg-red-500 rounded-full
            ${isPulsing ? 'animate-pulse scale-110' : ''}
            transition-transform duration-200
          `}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}

      {/* Pulse ring animation for new alerts */}
      {isPulsing && (
        <span className="absolute inline-flex h-full w-full rounded-lg bg-red-400 opacity-20 animate-ping" />
      )}
    </Link>
  );
}
