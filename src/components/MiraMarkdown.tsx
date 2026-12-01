import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Copy, Check } from 'lucide-react';

interface MiraMarkdownProps {
  content: string;
}

function CodeBlockWithCopy({ children, className }: { children: any; className?: string }) {
  const [copied, setCopied] = useState(false);
  const rawCode = String(children || '').replace(/\n$/, '');
  const langMatch = /language-(\w+)/.exec(className || '');
  const language = langMatch?.[1] || '';

  const handleCopy = () => {
    navigator.clipboard?.writeText(rawCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-sand-200 bg-forest-950 text-warm-50">
      <div className="flex items-center justify-between px-3 py-1.5 bg-forest-900/90 border-b border-forest-800 text-[11px] text-forest-200">
        <span className="font-mono uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-forest-800 text-forest-100 transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-forest-300" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono">
        <code className={className}>{rawCode}</code>
      </pre>
    </div>
  );
}

// Normalize LaTeX delimiters \(...\) -> $...$ and \[...\] -> $$...$$ so remark-math renders them reliably
function normalizeMathDelimiters(text: string): string {
  return text
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => `$$${inner}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => `$${inner}$`);
}

export default function MiraMarkdown({ content }: MiraMarkdownProps) {
  const normalized = normalizeMathDelimiters(content);

  return (
    <div className="mira-markdown text-[15px] leading-relaxed text-forest-900 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        skipHtml={true}
        components={{
          p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
          h1: ({ children }) => <h1 className="font-serif text-lg font-bold text-forest-900 mt-3 mb-1.5">{children}</h1>,
          h2: ({ children }) => <h2 className="font-serif text-base font-bold text-forest-900 mt-3 mb-1.5">{children}</h2>,
          h3: ({ children }) => <h3 className="font-semibold text-sm text-forest-900 mt-2.5 mb-1">{children}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-5 mb-2.5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-forest-400 bg-forest-50/60 pl-3 py-1.5 my-2.5 rounded-r-lg text-forest-800 italic">
              {children}
            </blockquote>
          ),
          strong: ({ children }) => <strong className="font-semibold text-forest-950">{children}</strong>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-forest-700 underline decoration-forest-300 hover:text-forest-900"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto rounded-xl border border-sand-200">
              <table className="w-full text-xs text-left border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-sand-100 text-forest-900 font-semibold">{children}</thead>,
          th: ({ children }) => <th className="px-3 py-2 border-b border-sand-200">{children}</th>,
          td: ({ children }) => <td className="px-3 py-2 border-b border-sand-100 text-forest-800">{children}</td>,
          hr: () => <hr className="my-3 border-sand-200" />,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className?.includes('language-')) || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlockWithCopy className={className}>{children}</CodeBlockWithCopy>;
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-sand-100 text-forest-900 font-mono text-[13px] border border-sand-200/80"
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
