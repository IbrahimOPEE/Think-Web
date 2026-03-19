import React from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  const components: Components = {
    // Code blocks
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      return !inline ? (
        <pre className="bg-zinc-900 rounded-lg p-4 overflow-x-auto my-4">
          <code className={`${className} text-sm text-gray-300`} {...props}>
            {children}
          </code>
        </pre>
      ) : (
        <code className="bg-zinc-800 px-2 py-1 rounded text-sm text-blue-400" {...props}>
          {children}
        </code>
      );
    },
    // Headings
    h1: ({ children }) => (
      <h1 className="text-2xl font-bold mt-6 mb-4 text-white">{children}</h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-xl font-bold mt-5 mb-3 text-white">{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-lg font-semibold mt-4 mb-2 text-white">{children}</h3>
    ),
    // Lists
    ul: ({ children }) => (
      <ul className="list-disc list-inside my-3 space-y-1 text-gray-300">{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className="list-decimal list-inside my-3 space-y-1 text-gray-300">{children}</ol>
    ),
    li: ({ children }) => (
      <li className="ml-4">{children}</li>
    ),
    // Links
    a: ({ href, children }) => (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-400 hover:text-blue-300 underline"
      >
        {children}
      </a>
    ),
    // Blockquotes
    blockquote: ({ children }) => (
      <blockquote className="border-l-4 border-blue-500 pl-4 py-2 my-4 italic text-gray-400">
        {children}
      </blockquote>
    ),
    // Tables
    table: ({ children }) => (
      <div className="overflow-x-auto my-4">
        <table className="min-w-full border border-zinc-700">{children}</table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-zinc-800">{children}</thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-zinc-700">{children}</tbody>
    ),
    tr: ({ children }) => (
      <tr className="border-b border-zinc-700">{children}</tr>
    ),
    th: ({ children }) => (
      <th className="px-4 py-2 text-left text-sm font-semibold text-white">{children}</th>
    ),
    td: ({ children }) => (
      <td className="px-4 py-2 text-sm text-gray-300">{children}</td>
    ),
    // Paragraphs
    p: ({ children }) => (
      <p className="my-2 leading-relaxed text-gray-300">{children}</p>
    ),
    // Horizontal rule
    hr: () => (
      <hr className="my-6 border-zinc-700" />
    ),
    // Strong/Bold
    strong: ({ children }) => (
      <strong className="font-bold text-white">{children}</strong>
    ),
    // Emphasis/Italic
    em: ({ children }) => (
      <em className="italic text-gray-300">{children}</em>
    ),
  };

  return (
    <div className={`markdown-content ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
        skipHtml={false}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
