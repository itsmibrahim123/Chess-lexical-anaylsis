import { useMemo, useState } from 'react';
import type {
  CompilerError,
  GrammarProduction,
  GrammarRuleRef,
} from '../types/compiler';

interface SyntaxInspectorProps {
  productions: GrammarProduction[];
  grammarRef: GrammarRuleRef[];
  selectedNodeId: number | null;
  selectedTokenId: number | null;
  visibleUpToSeq: number | null;
  error: CompilerError | null;
  onSelectProduction: (prod: GrammarProduction) => void;
}

type SyntaxView = 'reductions' | 'tree' | 'grammar';

export function SyntaxInspector({
  productions,
  grammarRef,
  selectedNodeId,
  selectedTokenId,
  visibleUpToSeq,
  error,
  onSelectProduction,
}: SyntaxInspectorProps) {
  const [view, setView] = useState<SyntaxView>('reductions');

  const visibleProductions = useMemo(() => {
    if (visibleUpToSeq === null) return productions;
    return productions.filter((p) => p.seq <= visibleUpToSeq);
  }, [productions, visibleUpToSeq]);

  const prodById = useMemo(() => {
    const map = new Map<number, GrammarProduction>();
    for (const p of visibleProductions) {
      map.set(p.node_id, p);
    }
    return map;
  }, [visibleProductions]);

  // Roots are reductions not referenced as a child of any other visible reduction
  const treeRoots = useMemo(() => {
    const childSet = new Set<number>();
    for (const p of visibleProductions) {
      for (const cid of p.child_node_ids) {
        if (cid >= 0) childSet.add(cid);
      }
    }
    return visibleProductions.filter((p) => !childSet.has(p.node_id));
  }, [visibleProductions]);

  const hitCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of visibleProductions) {
      counts[p.production_id] = (counts[p.production_id] ?? 0) + 1;
    }
    return counts;
  }, [visibleProductions]);

  const renderTreeNode = (node: GrammarProduction, depth: number) => {
    const isSelected = node.node_id === selectedNodeId;
    const rhsText = node.rhs.length === 0 ? 'ε' : node.rhs.join(' ');
    const children = node.child_node_ids
      .map((cid) => prodById.get(cid))
      .filter((c): c is GrammarProduction => Boolean(c));

    return (
      <div key={node.node_id} className="select-none">
        <button
          type="button"
          onClick={() => onSelectProduction(node)}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          className={`flex w-full items-center gap-2 py-1 pr-3 text-left text-[11px] transition-colors ${
            isSelected ? 'bg-sky-500/20 text-sky-100' : 'hover:bg-[#141922] text-slate-300'
          }`}
        >
          <span className="text-slate-600">{depth > 0 ? '└─' : '●'}</span>
          <span className="border border-sky-500/35 bg-sky-500/10 px-1 text-[10px] text-sky-300">
            {node.production_id}
          </span>
          <span className="font-semibold text-slate-100">{node.lhs}</span>
          <span className="text-slate-500">→</span>
          <span className="text-slate-300">{rhsText}</span>
          {node.lexeme && (
            <span className="ml-auto truncate text-[10px] text-emerald-300/90">
              [{node.lexeme}]
            </span>
          )}
        </button>
        {children.map((child) => renderTreeNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0d1015] text-xs">
      {/* Sub-tabs */}
      <div className="flex items-center justify-between border-b border-[#1e2530] bg-[#0b0e13] px-3 py-1.5">
        <div className="flex items-center gap-1">
          {(['reductions', 'tree', 'grammar'] as SyntaxView[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              className={`border px-2 py-0.5 text-[10px] uppercase tracking-wider transition-colors ${
                view === tab
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                  : 'border-transparent text-slate-400 hover:border-[#242c38] hover:text-slate-200'
              }`}
            >
              {tab === 'reductions'
                ? `Reductions (${visibleProductions.length})`
                : tab === 'tree'
                  ? 'Derivation Tree'
                  : `Grammar (${grammarRef.length})`}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-slate-500">BISON LALR(1) · 0 CONFLICTS</span>
      </div>

      {/* Syntax error context if applicable */}
      {error && error.stage === 'YACC' && (
        <div className="border-b border-red-500/35 bg-red-950/25 px-3 py-1.5 text-[11px] text-red-200">
          <span className="font-semibold text-red-300">SYNTAX ERROR (Ln {error.line}:{error.col}):</span>{' '}
          {error.message}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-auto">
        {view === 'reductions' && (
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="sticky top-0 z-10 bg-[#11151b] text-[10px] text-slate-400">
              <tr className="border-b border-[#1e2530]">
                <th className="px-2.5 py-1.5 font-medium">NODE</th>
                <th className="px-2.5 py-1.5 font-medium">RULE</th>
                <th className="px-2.5 py-1.5 font-medium">PRODUCTION</th>
                <th className="px-2.5 py-1.5 font-medium">TOKENS</th>
                <th className="px-2.5 py-1.5 font-medium">MATCHED TEXT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171c24]">
              {visibleProductions.map((prod) => {
                const isSelected = prod.node_id === selectedNodeId;
                const matchesToken =
                  selectedTokenId !== null &&
                  prod.start_token_id !== -1 &&
                  selectedTokenId >= prod.start_token_id &&
                  selectedTokenId <= prod.end_token_id;
                const rhsText = prod.rhs.length === 0 ? 'ε' : prod.rhs.join(' ');
                return (
                  <tr
                    key={prod.node_id}
                    onClick={() => onSelectProduction(prod)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-sky-500/20'
                        : matchesToken
                          ? 'bg-amber-500/10'
                          : 'hover:bg-[#141922]'
                    }`}
                  >
                    <td className="px-2.5 py-1 text-slate-500">N{prod.node_id}</td>
                    <td className="px-2.5 py-1">
                      <span className="border border-sky-500/35 bg-sky-500/10 px-1.5 py-0.2 text-[10px] text-sky-300">
                        {prod.production_id}
                      </span>
                    </td>
                    <td className="px-2.5 py-1">
                      <span className="font-semibold text-slate-100">{prod.lhs}</span>
                      <span className="mx-1.5 text-slate-500">→</span>
                      <span className="text-slate-300">{rhsText}</span>
                    </td>
                    <td className="px-2.5 py-1 text-[10px] text-slate-400">
                      {prod.start_token_id >= 0
                        ? prod.start_token_id === prod.end_token_id
                          ? `#${prod.start_token_id}`
                          : `#${prod.start_token_id}..#${prod.end_token_id}`
                        : 'ε'}
                    </td>
                    <td className="px-2.5 py-1 text-emerald-300/90">
                      {prod.lexeme || <span className="text-slate-600">ε</span>}
                    </td>
                  </tr>
                );
              })}
              {visibleProductions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                    No Bison reductions captured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {view === 'tree' && (
          <div className="py-2">
            {treeRoots.length === 0 ? (
              <div className="px-3 py-4 text-center text-slate-500">
                No derivation nodes captured yet.
              </div>
            ) : (
              <>
                <div className="mb-1 px-3 text-[10px] text-slate-500">
                  Bottom-up derivation hierarchy reconstructed directly from Bison reduction actions.
                </div>
                {treeRoots.map((root) => renderTreeNode(root, 0))}
              </>
            )}
          </div>
        )}

        {view === 'grammar' && (
          <div className="divide-y divide-[#171c24]">
            {grammarRef.map((rule) => {
              const hits = hitCounts[rule.production_id] ?? 0;
              return (
                <div
                  key={rule.production_id}
                  className="flex items-center justify-between px-3 py-1.5 text-[11px]"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-8 text-sky-400">{rule.production_id}</span>
                    <span className="font-semibold text-slate-100">{rule.lhs}</span>
                    <span className="text-slate-500">→</span>
                    <span className="text-slate-300">
                      {rule.rhs.length === 0 ? 'ε' : rule.rhs.join(' ')}
                    </span>
                  </div>
                  <span
                    className={`border px-1.5 py-0.2 text-[10px] ${
                      hits > 0
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-600'
                    }`}
                  >
                    {hits}×
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
