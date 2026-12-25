import { useMemo, useRef, useState } from 'react';
import type { CompilerError, SourceSpan } from '../types/compiler';

interface PgnEditorProps {
  value: string;
  onChange: (next: string) => void;
  onCompileShortcut: () => void;
  highlightSpan: SourceSpan | null;
  error: CompilerError | null;
  filename: string;
  isDirty: boolean;
}

interface HighlightSegment {
  text: string;
  className: string;
  isSelected: boolean;
  isError: boolean;
}

const TOKEN_REGEX =
  /([0-9]+\.)|(O-O-O|O-O)|(1-0|0-1|1\/2-1\/2|\*)|([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)|(\+|#)/g;

function classifyText(text: string): { text: string; cls: string }[] {
  const parts: { text: string; cls: string }[] = [];
  let lastIdx = 0;
  TOKEN_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = TOKEN_REGEX.exec(text)) !== null) {
    if (m.index > lastIdx) {
      parts.push({ text: text.slice(lastIdx, m.index), cls: 'text-slate-400' });
    }
    if (m[1]) {
      parts.push({ text: m[1], cls: 'text-slate-500 font-semibold' });
    } else if (m[2]) {
      parts.push({ text: m[2], cls: 'text-violet-300 font-semibold' });
    } else if (m[3]) {
      parts.push({ text: m[3], cls: 'text-emerald-300 font-semibold' });
    } else if (m[4]) {
      // Sub-highlight piece letter, capture x, and promotion =Q
      const mv = m[4];
      const subParts: { text: string; cls: string }[] = [];
      let i = 0;
      if (i < mv.length && 'KQRBN'.includes(mv[i])) {
        subParts.push({ text: mv[i], cls: 'text-sky-300 font-semibold' });
        i++;
      }
      const xIdx = mv.indexOf('x', i);
      const eqIdx = mv.indexOf('=', i);
      if (xIdx !== -1) {
        if (xIdx > i) {
          subParts.push({ text: mv.slice(i, xIdx), cls: 'text-slate-300' });
        }
        subParts.push({ text: 'x', cls: 'text-amber-400 font-semibold' });
        i = xIdx + 1;
      }
      if (eqIdx !== -1) {
        if (eqIdx > i) {
          subParts.push({ text: mv.slice(i, eqIdx), cls: 'text-slate-100' });
        }
        subParts.push({ text: mv.slice(eqIdx), cls: 'text-emerald-300 font-semibold' });
      } else if (i < mv.length) {
        subParts.push({ text: mv.slice(i), cls: 'text-slate-100' });
      }
      parts.push(...subParts);
    } else if (m[5]) {
      parts.push({ text: m[5], cls: 'text-rose-400 font-bold' });
    }
    lastIdx = m.index + m[0].length;
  }

  if (lastIdx < text.length) {
    parts.push({ text: text.slice(lastIdx), cls: 'text-slate-400' });
  }
  return parts;
}

export function PgnEditor({
  value,
  onChange,
  onCompileShortcut,
  highlightSpan,
  error,
  filename,
  isDirty,
}: PgnEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const overlayRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const lines = useMemo(() => {
    const arr = value.split('\n');
    return arr.length > 0 ? arr : [''];
  }, [value]);

  const byteSize = useMemo(() => new TextEncoder().encode(value).length, [value]);

  const updateCursor = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const before = value.slice(0, pos);
    const parts = before.split('\n');
    setCursor({
      line: parts.length,
      col: parts[parts.length - 1].length + 1,
    });
  };

  const handleScroll = () => {
    const el = textareaRef.current;
    if (!el) return;
    if (overlayRef.current) {
      overlayRef.current.scrollTop = el.scrollTop;
      overlayRef.current.scrollLeft = el.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = el.scrollTop;
    }
  };

  // Build character-accurate highlighted segments combining syntax + active selection + error span
  const renderedSegments = useMemo<HighlightSegment[]>(() => {
    const selStart = highlightSpan && highlightSpan.length > 0 ? highlightSpan.offset : -1;
    const selEnd = selStart >= 0 && highlightSpan ? selStart + highlightSpan.length : -1;
    const errStart = !isDirty && error && error.length > 0 ? error.offset : -1;
    const errEnd = errStart >= 0 && error ? errStart + error.length : -1;

    const rawParts = classifyText(value);
    const result: HighlightSegment[] = [];
    let cursorOffset = 0;

    for (const part of rawParts) {
      const pStart = cursorOffset;
      const pEnd = cursorOffset + part.text.length;
      cursorOffset = pEnd;

      // Collect boundary points inside [pStart, pEnd]
      const cuts = new Set<number>([pStart, pEnd]);
      if (selStart > pStart && selStart < pEnd) cuts.add(selStart);
      if (selEnd > pStart && selEnd < pEnd) cuts.add(selEnd);
      if (errStart > pStart && errStart < pEnd) cuts.add(errStart);
      if (errEnd > pStart && errEnd < pEnd) cuts.add(errEnd);

      const sorted = Array.from(cuts).sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) {
        const s = sorted[i];
        const e = sorted[i + 1];
        if (s === e) continue;
        const isSelected = selStart >= 0 && s >= selStart && e <= selEnd;
        const isError = errStart >= 0 && s >= errStart && e <= errEnd;
        result.push({
          text: part.text.slice(s - pStart, e - pStart),
          className: part.cls,
          isSelected,
          isError,
        });
      }
    }

    return result;
  }, [value, highlightSpan, error, isDirty]);

  const errorLine = !isDirty && error ? error.line : -1;
  const activeLine = highlightSpan ? highlightSpan.line : -1;

  return (
    <section className="flex h-full min-h-[210px] flex-col border-b border-[#1e2530] bg-[#0d1015]">
      {/* Panel header */}
      <div className="flex items-center justify-between border-b border-[#1e2530] bg-[#11151b] px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-wider text-slate-200">SOURCE // PGN</span>
          <span className="text-slate-500">{filename}</span>
          {isDirty && (
            <span className="border border-amber-500/40 bg-amber-500/10 px-1 py-0.2 text-[9px] text-amber-300">
              MODIFIED
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span>
            Ln {cursor.line}, Col {cursor.col}
          </span>
          <span>{byteSize} B</span>
          <span className="hidden text-slate-500 sm:inline">Ctrl+Enter to compile</span>
        </div>
      </div>

      {/* Editor body */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Line numbers */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-10 shrink-0 select-none overflow-hidden border-r border-[#1e2530] bg-[#0b0e13] py-2 pr-2 text-right font-mono text-[12px] leading-[22px] text-slate-600"
        >
          {lines.map((_, idx) => {
            const ln = idx + 1;
            const isErr = ln === errorLine;
            const isAct = ln === activeLine;
            return (
              <div
                key={ln}
                className={
                  isErr
                    ? 'bg-red-500/15 font-bold text-red-400'
                    : isAct
                      ? 'bg-amber-500/10 text-amber-300'
                      : ''
                }
              >
                {ln}
              </div>
            );
          })}
        </div>

        {/* Highlighted overlay + transparent textarea */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={overlayRef}
            aria-hidden="true"
            className="pgn-editor-layer pointer-events-none absolute inset-0 m-0 overflow-hidden px-3 py-2"
          >
            {renderedSegments.map((seg, i) => {
              let bg = '';
              if (seg.isError) {
                bg = 'bg-red-500/30 underline decoration-red-400 decoration-wavy';
              } else if (seg.isSelected) {
                bg = 'bg-amber-400/25 outline outline-1 outline-amber-400/70';
              }
              return (
                <span key={i} className={`${seg.className} ${bg}`}>
                  {seg.text}
                </span>
              );
            })}
            {value.endsWith('\n') ? ' ' : ''}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyUp={updateCursor}
            onClick={updateCursor}
            onScroll={handleScroll}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                onCompileShortcut();
              }
            }}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="PGN source code editor"
            placeholder="1. e4 e5&#10;2. Nf3 Nc6&#10;3. Bb5 a6"
            className="pgn-editor-layer absolute inset-0 h-full w-full resize-none bg-transparent px-3 py-2 text-transparent caret-emerald-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Syntax legend footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1e2530] bg-[#0e1116] px-3 py-1 text-[10px] text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            <span className="text-slate-400">1.</span> move_num
          </span>
          <span>
            <span className="text-sky-300">N</span> piece
          </span>
          <span>
            <span className="text-amber-400">x</span> capture
          </span>
          <span>
            <span className="text-violet-300">O-O</span> castle
          </span>
          <span>
            <span className="text-emerald-300">=Q</span> promo
          </span>
          <span>
            <span className="text-rose-400">+#</span> check/mate
          </span>
        </div>
        {highlightSpan && highlightSpan.length > 0 && (
          <span className="text-amber-300">
            SPAN [{highlightSpan.offset}..{highlightSpan.offset + highlightSpan.length}] Ln{' '}
            {highlightSpan.line}:{highlightSpan.col}
          </span>
        )}
      </div>
    </section>
  );
}
