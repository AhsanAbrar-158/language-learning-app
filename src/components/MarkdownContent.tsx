import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownContentProps {
  content: string;
  dir?: 'ltr' | 'rtl';
  className?: string;
}

export function MarkdownContent({ content, dir = 'ltr', className = '' }: MarkdownContentProps) {
  return (
    <div
      dir={dir}
      className={`text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 space-y-3 break-words ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 pt-2">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100 pt-2">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-100 pt-1.5">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc ps-5 space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal ps-5 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          code: ({ className: codeClass, children }) => {
            const isBlock = Boolean(codeClass && codeClass.includes('language-'));
            if (isBlock) {
              return (
                <code
                  dir="ltr"
                  className="block overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100 dark:border-slate-800"
                >
                  {children}
                </code>
              );
            }
            return (
              <code
                dir="ltr"
                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-900 dark:bg-slate-800 dark:text-slate-100"
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-2 overflow-x-auto">{children}</pre>,
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-start text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-start font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-100 px-3 py-2 text-slate-700 dark:border-slate-800/60 dark:text-slate-300">
              {children}
            </td>
          ),
          hr: () => <hr className="border-slate-200 dark:border-slate-800 my-3" />,
          a: ({ href, children }) => {
            const safe = href && (href.startsWith('https://') || href.startsWith('http://'));
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline underline-offset-2 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
