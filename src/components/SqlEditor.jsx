import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Play,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Code2,
  Trash2,
  RefreshCw,
  Maximize2,
  Minimize2,
  ChevronDown,
  Wand2
} from 'lucide-react';

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'CROSS',
  'ON', 'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'AND', 'OR', 'NOT',
  'IN', 'IS', 'NULL', 'LIKE', 'AS', 'DISTINCT', 'BETWEEN', 'CASE', 'WHEN', 'THEN',
  'ELSE', 'END', 'UNION', 'ALL', 'ASC', 'DESC', 'WITH', 'EXPLAIN', 'EXISTS',
  'CREATE', 'TABLE', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'TRUNCATE'
]);

const SQL_FUNCTIONS = new Set([
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'STRFTIME', 'COALESCE',
  'LOWER', 'UPPER', 'SUBSTR', 'LENGTH', 'DATE', 'DATETIME', 'TOTAL', 'CAST',
  'IFNULL', 'NULLIF', 'ABS'
]);

function renderHighlightedSql(sql) {
  if (!sql) return '\n';

  const lines = sql.split('\n');
  return lines.map((line, lineIdx) => {
    const commentMatch = line.match(/^(\s*)(--.*)$/);
    if (commentMatch) {
      return (
        <React.Fragment key={lineIdx}>
          <span>{commentMatch[1]}</span>
          <span className="token-comment">{commentMatch[2]}</span>
          {lineIdx < lines.length - 1 ? '\n' : ''}
        </React.Fragment>
      );
    }

    const inlineCommentIdx = line.indexOf('--');
    const codePart = inlineCommentIdx >= 0 ? line.slice(0, inlineCommentIdx) : line;
    const commentPart = inlineCommentIdx >= 0 ? line.slice(inlineCommentIdx) : '';

    const tokens = codePart.split(/('(?:''|[^'])*'|\b\w+\b|[^\w\s']+|\s+)/g).filter(Boolean);

    return (
      <React.Fragment key={lineIdx}>
        {tokens.map((token, tIdx) => {
          const upper = token.toUpperCase();
          if (token.startsWith("'") && token.endsWith("'")) {
            return <span key={tIdx} className="token-string">{token}</span>;
          }
          if (SQL_KEYWORDS.has(upper)) {
            return <span key={tIdx} className="token-keyword">{token}</span>;
          }
          if (SQL_FUNCTIONS.has(upper)) {
            return <span key={tIdx} className="token-function">{token}</span>;
          }
          if (/^\d+(\.\d+)?$/.test(token)) {
            return <span key={tIdx} className="token-number">{token}</span>;
          }
          return <span key={tIdx}>{token}</span>;
        })}
        {commentPart && <span className="token-comment">{commentPart}</span>}
        {lineIdx < lines.length - 1 ? '\n' : ''}
      </React.Fragment>
    );
  });
}

export default function SqlEditor({
  sql,
  onChange,
  onExecute,
  onFormat,
  onClear,
  isExecuting,
  validation,
  engine,
  onShowToast
}) {
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSnippets, setShowSnippets] = useState(false);
  const textareaRef = useRef(null);
  const highlightRef = useRef(null);
  const gutterRef = useRef(null);
  const snippetsRef = useRef(null);

  // Close snippets dropdown when clicking outside
  useEffect(() => {
    if (!showSnippets) return;
    const handleOutsideClick = (e) => {
      if (snippetsRef.current && !snippetsRef.current.contains(e.target)) {
        setShowSnippets(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showSnippets]);

  // Line numbers calculation
  const linesCount = useMemo(() => {
    return Math.max((sql || '').split('\n').length, 6);
  }, [sql]);

  const lineNumbers = useMemo(() => {
    return Array.from({ length: linesCount }, (_, i) => i + 1);
  }, [linesCount]);

  const highlightedContent = useMemo(() => renderHighlightedSql(sql || ''), [sql]);

  const handleScroll = (e) => {
    const { scrollTop, scrollLeft } = e.target;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const handleCopy = () => {
    if (!sql) return;
    navigator.clipboard.writeText(sql);
    setCopied(true);
    if (onShowToast) {
      onShowToast({ type: 'success', title: 'SQL Copied', message: 'Query copied to clipboard.' });
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const insertSnippet = (snippet) => {
    const current = sql || '';
    const updated = current ? `${current.trim()}\n${snippet}` : snippet;
    onChange(updated);
    setShowSnippets(false);
    if (onShowToast) {
      onShowToast({ type: 'info', title: 'Snippet Added', message: `Inserted ${snippet}` });
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onExecute();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault();
      onFormat();
    }
  };

  const warnings = validation?.warnings || [];

  return (
    <div className={`glass-panel sql-panel ${isFullscreen ? 'sql-panel-fullscreen' : ''}`}>
      {/* Editor Top Bar */}
      <div className="sql-panel-header">
        <div className="sql-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Code2 size={16} color="var(--primary-light)" />
            <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>SQL Editor</span>
          </div>

          {validation && (
            <div
              className={`safety-badge ${validation.is_safe ? 'safety-safe' : 'safety-unsafe'}`}
              title={validation.reason || ''}
            >
              {validation.is_safe ? (
                <>
                  <ShieldCheck size={13} />
                  <span>Read-Only Verified</span>
                </>
              ) : (
                <>
                  <ShieldAlert size={13} />
                  <span>Unsafe / Blocked</span>
                </>
              )}
            </div>
          )}

          {engine && (
            <span className="engine-badge" title="AI Generation & Execution Model">
              {engine}
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="sql-actions">
          <div ref={snippetsRef} style={{ position: 'relative' }}>
            <button
              className="btn-sql-action"
              onClick={() => setShowSnippets(prev => !prev)}
              title="Insert common SQL clause snippets"
              aria-expanded={showSnippets}
            >
              <Wand2 size={13} />
              <span>Snippets</span>
              <ChevronDown size={11} />
            </button>

            {showSnippets && (
              <div className="dropdown-menu animate-scale-up" style={{ width: '180px' }}>
                <button type="button" className="dropdown-item" onClick={() => insertSnippet('LIMIT 20;')}>
                  LIMIT 20
                </button>
                <button type="button" className="dropdown-item" onClick={() => insertSnippet('ORDER BY 1 DESC;')}>
                  ORDER BY 1 DESC
                </button>
                <button type="button" className="dropdown-item" onClick={() => insertSnippet('WHERE 1=1')}>
                  WHERE 1=1
                </button>
                <button type="button" className="dropdown-item" onClick={() => insertSnippet('GROUP BY 1, 2')}>
                  GROUP BY 1, 2
                </button>
                <button type="button" className="dropdown-item" onClick={() => insertSnippet('HAVING COUNT(*) > 1')}>
                  HAVING COUNT(*) &gt; 1
                </button>
              </div>
            )}
          </div>

          <button
            className="btn-sql-action"
            onClick={onFormat}
            disabled={!sql?.trim()}
            title="Format SQL (Ctrl+Shift+F)"
          >
            <Code2 size={13} />
            <span>Format</span>
          </button>

          <button
            className="btn-sql-action"
            onClick={handleCopy}
            disabled={!sql?.trim()}
            title="Copy SQL to Clipboard"
          >
            {copied ? <Check size={13} color="var(--accent-emerald)" /> : <Copy size={13} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            className="btn-sql-action"
            onClick={onClear}
            disabled={!sql?.trim()}
            title="Clear Editor"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>

          <button
            className="btn-sql-action"
            onClick={() => setIsFullscreen(prev => !prev)}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Editor'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Editor'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>

          <button
            className="btn-sql-action btn-execute"
            onClick={onExecute}
            disabled={isExecuting || !sql?.trim() || (validation && !validation.is_safe)}
            title="Execute SQL Query (Ctrl+Enter)"
            id="execute-query-button"
          >
            {isExecuting ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>Running...</span>
              </>
            ) : (
              <>
                <Play size={13} />
                <span>Execute (Ctrl+↵)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Safety Alert / Validation Warning Strip */}
      {validation && !validation.is_safe && (
        <div className="editor-safety-alert unsafe" role="alert">
          <ShieldAlert size={14} />
          <span>{validation.reason}</span>
        </div>
      )}
      {validation?.is_safe && warnings.length > 0 && (
        <div className="editor-safety-alert warning">
          <AlertTriangle size={14} />
          <span>{warnings[0]}</span>
        </div>
      )}

      {/* Editor Body with Synchronized Syntax Overlay */}
      <div className="editor-with-gutter">
        <div ref={gutterRef} className="editor-gutter" aria-hidden="true">
          {lineNumbers.map(num => (
            <div key={num}>{num}</div>
          ))}
        </div>

        <div className="editor-content-area">
          <pre
            ref={highlightRef}
            className="sql-highlight-layer"
            aria-hidden="true"
          >
            {highlightedContent}
          </pre>
          <textarea
            ref={textareaRef}
            className="sql-textarea sql-textarea-overlay"
            value={sql || ''}
            onChange={(e) => onChange(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            placeholder="-- Type, generate, or paste SQL query here..."
            spellCheck="false"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
          />
        </div>
      </div>

      {/* Editor Footer Bar */}
      <div className="editor-footer-status">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span>Lines: <strong>{linesCount}</strong></span>
          <span>Characters: <strong>{(sql || '').length}</strong></span>
          <span style={{ color: 'var(--text-subtle)' }}>•</span>
          <span style={{ color: 'var(--text-subtle)' }}>SQLite 3.x Dialect</span>
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)' }}>
          Shortcut: <kbd className="kbd-badge">Ctrl</kbd> + <kbd className="kbd-badge">Enter</kbd> to execute
        </div>
      </div>
    </div>
  );
}
