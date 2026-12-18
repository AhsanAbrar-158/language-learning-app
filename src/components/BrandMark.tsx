import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'text-lg' }: BrandMarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-bold tracking-tight whitespace-nowrap shrink-0 text-slate-900 dark:text-slate-100 ${className}`}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-blue-700 dark:text-blue-400"
      >
        <rect x="2.5" y="3.5" width="19" height="17" rx="4" stroke="currentColor" strokeWidth="1.9" />
        <path d="M12 4v16" stroke="currentColor" strokeWidth="1.6" />
        <path d="M6.5 9h2.8M6.5 12.5h2.2M14.7 9h2.8M14.7 12.5h2.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span>Polyglot AI</span>
    </span>
  );
}
