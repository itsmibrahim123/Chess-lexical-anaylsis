import { useState } from 'react';
import { Check, Info, X } from 'lucide-react';
import type { CompilerCapabilities, CompilerMove } from '../types/compiler';

interface SemanticInspectorProps {
  moves: CompilerMove[];
  selectedMoveIndex: number;
  capabilities: CompilerCapabilities | null;
  onSelectMoveIndex: (idx: number) => void;
}

export function SemanticInspector({
  moves,
  selectedMoveIndex,
  capabilities,
  onSelectMoveIndex,
}: SemanticInspectorProps) {
  const [showScope, setShowScope] = useState(false);
  const activeMove =
    selectedMoveIndex >= 0 && selectedMoveIndex < moves.length
      ? moves[selectedMoveIndex]
      : null;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0d1015] text-xs">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-[#1e2530] bg-[#0b0e13] px-3 py-1.5">
        <span className="text-[10px] font-semibold tracking-wider text-slate-400">
          SEMANTIC ENGINE (board.c · {moves.length} MOVES EVALUATED)
        </span>
        {capabilities && (
          <button
            type="button"
            onClick={() => setShowScope((v) => !v)}
            className={`flex items-center gap-1 border px-2 py-0.5 text-[10px] transition-colors ${
              showScope
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                : 'border-[#242c38] bg-[#141922] text-slate-300 hover:border-slate-500'
            }`}
          >
            <Info className="h-3 w-3" />
            {showScope ? 'HIDE SCOPE' : 'VALIDATOR SCOPE'}
          </button>
        )}
      </div>

      {showScope && capabilities && (
        <div className="grid gap-3 border-b border-[#1e2530] bg-[#11151b] p-3 text-[11px] md:grid-cols-2">
          <div>
            <div className="mb-1 text-[10px] font-semibold tracking-wider text-emerald-400">
              IMPLEMENTED IN C COMPILER
            </div>
            <ul className="space-y-1 text-slate-300">
              {capabilities.supported.map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-1 text-[10px] font-semibold tracking-wider text-amber-400">
              OUT OF SCOPE (NOT VALIDATED)
            </div>
            <ul className="space-y-1 text-slate-400">
              {capabilities.unsupported.map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <X className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Split: Move list on left, detailed semantic check trace on right */}
      <div className="grid flex-1 overflow-hidden md:grid-cols-[200px_1fr]">
        {/* Move selector list */}
        <div className="overflow-y-auto border-b border-[#1e2530] md:border-b-0 md:border-r">
          {moves.length === 0 ? (
            <div className="p-3 text-[11px] text-slate-500">
              No semantic move evaluations captured.
            </div>
          ) : (
            <div className="divide-y divide-[#171c24]">
              {moves.map((mv, idx) => {
                const selected = idx === selectedMoveIndex;
                return (
                  <button
                    key={mv.move_id}
                    type="button"
                    onClick={() => onSelectMoveIndex(idx)}
                    className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                      selected
                        ? 'bg-amber-500/15 text-amber-100'
                        : 'hover:bg-[#141922] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-6 text-[10px] text-slate-500">
                        {mv.turn}
                        {mv.side === 'White' ? 'W' : 'B'}
                      </span>
                      <span className="font-semibold">
                        {mv.notation}
                        {mv.suffix}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold ${
                        mv.accepted ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {mv.accepted ? 'PASS' : 'FAIL'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active move semantic breakdown */}
        <div className="overflow-y-auto p-3">
          {!activeMove ? (
            <div className="text-[11px] text-slate-500">
              Select a move from the list, chessboard history, or trace terminal to inspect its
              semantic validation checks.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Top metadata grid */}
              <div className="grid grid-cols-2 gap-2 border border-[#1e2530] bg-[#11151b] p-2.5 text-[11px] sm:grid-cols-4">
                <MetaCell label="MOVE" value={`${activeMove.notation}${activeMove.suffix}`} />
                <MetaCell label="SIDE / TURN" value={`${activeMove.side} · T${activeMove.turn}`} />
                <MetaCell
                  label="PIECE"
                  value={`${activeMove.piece} (${activeMove.piece_name})`}
                />
                <MetaCell
                  label="RESULT"
                  value={activeMove.accepted ? 'ACCEPTED' : 'REJECTED'}
                  valueClass={activeMove.accepted ? 'text-emerald-300' : 'text-red-400'}
                />
                <MetaCell
                  label="VECTOR"
                  value={
                    activeMove.from_square && activeMove.to_square
                      ? `${activeMove.from_square} → ${activeMove.to_square}`
                      : activeMove.to_square
                        ? `? → ${activeMove.to_square}`
                        : '—'
                  }
                />
                <MetaCell
                  label="CAPTURE"
                  value={
                    activeMove.is_capture
                      ? activeMove.captured_piece
                        ? `YES (${activeMove.captured_piece})`
                        : 'YES'
                      : 'NO'
                  }
                />
                <MetaCell
                  label="DISAMBIG"
                  value={
                    activeMove.disamb_file || activeMove.disamb_rank
                      ? `${activeMove.disamb_file ?? ''}${activeMove.disamb_rank ?? ''}`
                      : 'NONE'
                  }
                />
                <MetaCell
                  label="PROMOTION"
                  value={activeMove.promotion ? `=${activeMove.promotion}` : 'NONE'}
                />
              </div>

              {activeMove.is_castle && activeMove.rook_from && activeMove.rook_to && (
                <div className="border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-[11px] text-violet-200">
                  CASTLING ROOK TRANSFER: {activeMove.rook_from} → {activeMove.rook_to}
                </div>
              )}

              {activeMove.candidates.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border border-[#1e2530] bg-[#0b0e13] px-2.5 py-1.5 text-[11px]">
                  <span className="text-[10px] text-slate-500">CANDIDATE PIECES FOUND:</span>
                  {activeMove.candidates.map((sq) => (
                    <span
                      key={sq}
                      className={`border px-1.5 py-0.2 text-[10px] font-semibold ${
                        activeMove.candidates.length > 1
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {sq}
                    </span>
                  ))}
                  {activeMove.candidates.length > 1 && (
                    <span className="text-[10px] text-amber-300">
                      (ambiguous: requires file or rank disambiguation)
                    </span>
                  )}
                </div>
              )}

              {/* Ordered semantic checks */}
              <div>
                <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400">
                  SEMANTIC CHECK PIPELINE
                </div>
                <div className="space-y-1.5">
                  {activeMove.checks.map((chk, idx) => (
                    <div
                      key={`${chk.name}-${idx}`}
                      className={`flex items-start justify-between gap-3 border px-2.5 py-1.5 text-[11px] ${
                        chk.status === 'PASS'
                          ? 'border-[#1e2530] bg-[#11151b]'
                          : 'border-red-500/40 bg-red-950/25'
                      }`}
                    >
                      <div>
                        <span className="mr-2 font-semibold text-slate-200">{chk.name}</span>
                        <span className="text-slate-400">{chk.detail}</span>
                      </div>
                      <span
                        className={`shrink-0 border px-1.5 py-0.2 text-[10px] font-bold ${
                          chk.status === 'PASS'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-red-500/50 bg-red-500/20 text-red-300'
                        }`}
                      >
                        {chk.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {activeMove.suffix && (
                <div className="border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 text-[10px] text-amber-300/90">
                  Note: suffix &apos;{activeMove.suffix}&apos; is recognized by Flex/Bison grammar;
                  check/checkmate legality on the board is outside this compiler&apos;s scope.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetaCell({
  label,
  value,
  valueClass = 'text-slate-100',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div>
      <div className="text-[9px] text-slate-500">{label}</div>
      <div className={`font-semibold ${valueClass}`}>{value}</div>
    </div>
  );
}
