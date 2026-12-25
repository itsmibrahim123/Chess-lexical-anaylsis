import { useMemo } from 'react';
import type {
  CompilerToken,
  GrammarProduction,
  LexerRuleRef,
} from '../types/compiler';

interface LexicalInspectorProps {
  source: string;
  tokens: CompilerToken[];
  productions: GrammarProduction[];
  lexerRules: LexerRuleRef[];
  selectedTokenId: number | null;
  highlightedTokenRange: { start: number; end: number } | null;
  visibleUpToSeq: number | null;
  onSelectToken: (token: CompilerToken) => void;
}

const TOKEN_BADGE: Record<string, string> = {
  MOVE_NUM: 'border-slate-600 bg-slate-800/70 text-slate-300',
  SAN_MOVE: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  CASTLE: 'border-violet-500/40 bg-violet-500/10 text-violet-300',
  CHECK: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  MATE: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  RESULT: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  LEX_ERROR: 'border-red-500/60 bg-red-500/20 text-red-300',
};

export function LexicalInspector({
  source,
  tokens,
  productions,
  lexerRules,
  selectedTokenId,
  highlightedTokenRange,
  visibleUpToSeq,
  onSelectToken,
}: LexicalInspectorProps) {
  const visibleTokens = useMemo(() => {
    if (visibleUpToSeq === null) return tokens;
    return tokens.filter((t) => t.seq <= visibleUpToSeq);
  }, [tokens, visibleUpToSeq]);

  const selectedToken = useMemo(
    () => tokens.find((t) => t.token_id === selectedTokenId) ?? null,
    [tokens, selectedTokenId]
  );

  const relatedProductions = useMemo(() => {
    if (!selectedToken) return [];
    return productions.filter(
      (p) =>
        p.start_token_id !== -1 &&
        selectedToken.token_id >= p.start_token_id &&
        selectedToken.token_id <= p.end_token_id
    );
  }, [productions, selectedToken]);

  const matchedRuleRef = useMemo(() => {
    if (!selectedToken) return null;
    return lexerRules.find((r) => r.rule_id === selectedToken.rule_id) ?? null;
  }, [lexerRules, selectedToken]);

  // Raw character tape segments around tokens
  const charSegments = useMemo(() => {
    const segs: {
      kind: 'ws' | 'token';
      text: string;
      offset: number;
      token?: CompilerToken;
    }[] = [];
    let cursor = 0;
    for (const tok of visibleTokens) {
      if (tok.offset > cursor) {
        segs.push({
          kind: 'ws',
          text: source.slice(cursor, tok.offset),
          offset: cursor,
        });
      }
      segs.push({
        kind: 'token',
        text: tok.lexeme,
        offset: tok.offset,
        token: tok,
      });
      cursor = tok.offset + tok.length;
    }
    return segs;
  }, [source, visibleTokens]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0d1015] text-xs">
      {/* Token Stream Tape: raw chars -> tokens */}
      <div className="border-b border-[#1e2530] bg-[#0b0e13] px-3 py-2">
        <div className="mb-1.5 flex items-center justify-between text-[10px] text-slate-500">
          <span className="font-semibold tracking-wider text-slate-400">
            FLEX TOKEN STREAM (RAW INPUT → TOKENS)
          </span>
          <span>{visibleTokens.length} tokens</span>
        </div>

        {visibleTokens.length === 0 ? (
          <div className="py-2 text-[11px] text-slate-500">
            No tokens emitted yet. Compile PGN input to inspect Flex output.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1 max-h-[82px] overflow-y-auto py-0.5">
            {charSegments.map((seg, idx) => {
              if (seg.kind === 'ws') {
                const label = seg.text.replace(/\n/g, '↵').replace(/ /g, '·').replace(/\t/g, '→');
                return (
                  <span
                    key={`ws-${idx}`}
                    title={`Whitespace skipped by RULE_1 at offset ${seg.offset}`}
                    className="select-none px-0.5 text-[10px] text-slate-700"
                  >
                    {label}
                  </span>
                );
              }
              const tok = seg.token!;
              const isSelected = tok.token_id === selectedTokenId;
              const inProdRange =
                highlightedTokenRange !== null &&
                tok.token_id >= highlightedTokenRange.start &&
                tok.token_id <= highlightedTokenRange.end;
              const badge = TOKEN_BADGE[tok.token_type] ?? TOKEN_BADGE.MOVE_NUM;

              return (
                <button
                  key={tok.token_id}
                  type="button"
                  onClick={() => onSelectToken(tok)}
                  title={`${tok.token_type} (${tok.rule_id}) @ ${tok.line}:${tok.col}`}
                  className={`flex items-center gap-1 border px-1.5 py-0.5 text-[11px] transition-colors ${badge} ${
                    isSelected
                      ? 'ring-1 ring-amber-400 brightness-125'
                      : inProdRange
                        ? 'ring-1 ring-sky-400/70'
                        : 'hover:brightness-115'
                  }`}
                >
                  <span className="text-[9px] opacity-60">#{tok.token_id}</span>
                  <span className="font-semibold">{tok.lexeme}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected token detail bar */}
      {selectedToken && (
        <div className="border-b border-[#1e2530] bg-[#11161f] px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500">SELECTED:</span>
              <span className="font-bold text-amber-300">&apos;{selectedToken.lexeme}&apos;</span>
              <span
                className={`border px-1.5 py-0.2 text-[10px] ${
                  TOKEN_BADGE[selectedToken.token_type] ?? ''
                }`}
              >
                {selectedToken.token_type}
              </span>
              <span className="text-slate-400">
                value=<span className="text-slate-200">{String(selectedToken.value)}</span>
              </span>
              <span className="text-slate-400">
                pos=<span className="text-slate-200">{selectedToken.line}:{selectedToken.col}</span>
              </span>
              <span className="text-slate-400">
                bytes=<span className="text-slate-200">[{selectedToken.offset}..{selectedToken.offset + selectedToken.length}]</span>
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              {selectedToken.rule_id}:{' '}
              <code className="bg-[#0b0e13] px-1.5 py-0.5 text-emerald-300">
                {selectedToken.pattern}
              </code>
            </div>
          </div>
          {(matchedRuleRef || relatedProductions.length > 0) && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
              <span>{matchedRuleRef?.description}</span>
              {relatedProductions.length > 0 && (
                <span>
                  Consumed by Bison:{' '}
                  <span className="text-sky-300">
                    {relatedProductions.map((p) => `${p.production_id}(${p.lhs})`).join(' → ')}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Structured token table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead className="sticky top-0 z-10 bg-[#11151b] text-[10px] text-slate-400">
            <tr className="border-b border-[#1e2530]">
              <th className="px-2.5 py-1.5 font-medium">#</th>
              <th className="px-2.5 py-1.5 font-medium">LEXEME</th>
              <th className="px-2.5 py-1.5 font-medium">TOKEN TYPE</th>
              <th className="px-2.5 py-1.5 font-medium">VALUE</th>
              <th className="px-2.5 py-1.5 font-medium">RULE / PATTERN</th>
              <th className="px-2.5 py-1.5 font-medium">POS</th>
              <th className="px-2.5 py-1.5 font-medium">OFFSET</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#171c24]">
            {visibleTokens.map((tok) => {
              const isSelected = tok.token_id === selectedTokenId;
              const inProdRange =
                highlightedTokenRange !== null &&
                tok.token_id >= highlightedTokenRange.start &&
                tok.token_id <= highlightedTokenRange.end;
              return (
                <tr
                  key={tok.token_id}
                  onClick={() => onSelectToken(tok)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-amber-500/15'
                      : inProdRange
                        ? 'bg-sky-500/10'
                        : 'hover:bg-[#141922]'
                  }`}
                >
                  <td className="px-2.5 py-1 text-slate-500">{tok.token_id}</td>
                  <td className="px-2.5 py-1 font-semibold text-slate-100">{tok.lexeme}</td>
                  <td className="px-2.5 py-1">
                    <span
                      className={`inline-block border px-1.5 py-0.2 text-[10px] ${
                        TOKEN_BADGE[tok.token_type] ?? ''
                      }`}
                    >
                      {tok.token_type}
                    </span>
                  </td>
                  <td className="px-2.5 py-1 text-slate-300">{String(tok.value)}</td>
                  <td className="px-2.5 py-1 text-[10px] text-slate-400">
                    <span className="mr-1.5 text-slate-500">{tok.rule_id}</span>
                    <code className="text-emerald-300/80">{tok.pattern}</code>
                  </td>
                  <td className="px-2.5 py-1 text-slate-400">
                    {tok.line}:{tok.col}
                  </td>
                  <td className="px-2.5 py-1 text-slate-500">
                    {tok.offset}+{tok.length}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
