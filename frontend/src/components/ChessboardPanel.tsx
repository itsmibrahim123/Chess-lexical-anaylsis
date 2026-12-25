import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from 'lucide-react';
import type { BoardState, CompilerMove } from '../types/compiler';

interface ChessboardPanelProps {
  board: BoardState;
  moves: CompilerMove[];
  activeMoveIndex: number; // -1 = initial board
  onSelectMoveIndex: (idx: number) => void;
  activeMove: CompilerMove | null;
  errorBoardMode: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function PieceSvg({ code }: { code: string }) {
  const isWhite = code === code.toUpperCase();
  const type = code.toUpperCase();
  const fill = isWhite ? '#f8fafc' : '#111827';
  const stroke = isWhite ? '#0f172a' : '#cbd5e1';
  const accent = isWhite ? '#334155' : '#94a3b8';

  switch (type) {
    case 'P':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'R':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <g fill={fill} stroke={stroke} strokeWidth="1.65" strokeLinejoin="round">
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
            <path d="M34 14l-3 3H14l-3-3" />
            <path d="M31 17v12.5H14V17" />
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          </g>
        </svg>
      );
    case 'N':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <g fill={fill} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
            <circle cx="15" cy="15.5" r="1.2" fill={accent} stroke="none" />
          </g>
        </svg>
      );
    case 'B':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <g fill={fill} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z" />
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <circle cx="22.5" cy="8" r="2.3" />
            <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke={accent} strokeWidth="1.4" />
          </g>
        </svg>
      );
    case 'Q':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6" cy="12" r="2.2" />
            <circle cx="14" cy="9" r="2.2" />
            <circle cx="22.5" cy="8" r="2.2" />
            <circle cx="31" cy="9" r="2.2" />
            <circle cx="39" cy="12" r="2.2" />
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          </g>
        </svg>
      );
    case 'K':
      return (
        <svg viewBox="0 0 45 45" className="h-[82%] w-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={stroke} strokeWidth="2" />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
            <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0" fill="none" stroke={accent} />
          </g>
        </svg>
      );
    default:
      return null;
  }
}

export function ChessboardPanel({
  board,
  moves,
  activeMoveIndex,
  onSelectMoveIndex,
  activeMove,
  errorBoardMode,
}: ChessboardPanelProps) {
  const fromSq = activeMove?.from_square ?? null;
  const toSq = activeMove?.to_square ?? null;
  const rookFrom = activeMove?.rook_from ?? null;
  const rookTo = activeMove?.rook_to ?? null;
  const candidates = activeMove && !activeMove.accepted ? activeMove.candidates : [];

  const canPrev = activeMoveIndex > -1;
  const canNext = activeMoveIndex < moves.length - 1;

  const wK = !board.castling.white_king_moved && !board.castling.white_rook_h_moved;
  const wQ = !board.castling.white_king_moved && !board.castling.white_rook_a_moved;
  const bK = !board.castling.black_king_moved && !board.castling.black_rook_h_moved;
  const bQ = !board.castling.black_king_moved && !board.castling.black_rook_a_moved;

  return (
    <section className="flex flex-col bg-[#0d1015]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1e2530] bg-[#11151b] px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-wider text-slate-200">BOARD // 8x8 STATE</span>
          {errorBoardMode && (
            <span className="border border-red-500/40 bg-red-500/15 px-1.5 py-0.2 text-[9px] text-red-300">
              PRE-ERROR STATE
            </span>
          )}
        </div>
        <div className="text-[10px] text-slate-400">
          {activeMove ? (
            <span>
              T{activeMove.turn} {activeMove.side}{' '}
              <span className={activeMove.accepted ? 'text-emerald-300' : 'text-red-400'}>
                {activeMove.notation}
                {activeMove.suffix}
              </span>
            </span>
          ) : (
            <span>INITIAL POSITION</span>
          )}
        </div>
      </div>

      {/* Board grid */}
      <div className="flex flex-col items-center px-3 py-3">
        <div className="w-full max-w-[332px] border border-[#283240] bg-[#0b0d10] p-1">
          <div className="grid aspect-square grid-cols-8 grid-rows-8">
            {RANKS.map((rank, rIdx) =>
              FILES.map((file, cIdx) => {
                const sq = `${file}${rank}`;
                const isLight = (rIdx + cIdx) % 2 === 0;
                const piece = board.grid[rIdx]?.[cIdx] ?? '.';
                const isFrom = sq === fromSq || sq === rookFrom;
                const isTo = sq === toSq || sq === rookTo;
                const isCandidate = candidates.includes(sq);
                const isRejectedTarget = Boolean(activeMove && !activeMove.accepted && sq === toSq);

                let bgClass = isLight ? 'bg-[#333d4b]' : 'bg-[#1b222c]';
                if (isRejectedTarget) {
                  bgClass = 'bg-red-500/40 ring-1 ring-inset ring-red-400';
                } else if (isCandidate) {
                  bgClass = 'bg-amber-500/35 ring-1 ring-inset ring-amber-400';
                } else if (isTo) {
                  bgClass = 'bg-emerald-500/35 ring-1 ring-inset ring-emerald-400/80';
                } else if (isFrom) {
                  bgClass = 'bg-sky-500/25 ring-1 ring-inset ring-sky-400/70';
                }

                return (
                  <div
                    key={sq}
                    title={`${sq}${piece !== '.' ? ` (${piece})` : ''}`}
                    className={`relative flex items-center justify-center select-none ${bgClass}`}
                  >
                    {cIdx === 0 && (
                      <span className="pointer-events-none absolute left-0.5 top-0 text-[9px] font-semibold text-slate-400/80">
                        {rank}
                      </span>
                    )}
                    {rIdx === 7 && (
                      <span className="pointer-events-none absolute bottom-0 right-0.5 text-[9px] font-semibold text-slate-400/80">
                        {file}
                      </span>
                    )}
                    {piece !== '.' && <PieceSvg code={piece} />}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Navigation controls & castling flags */}
        <div className="mt-2.5 flex w-full max-w-[332px] items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => onSelectMoveIndex(-1)}
              title="Initial board"
              className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
            >
              <ChevronFirst className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => onSelectMoveIndex(activeMoveIndex - 1)}
              title="Previous move"
              className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[54px] text-center text-slate-300">
              {activeMoveIndex + 1} / {moves.length}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => onSelectMoveIndex(activeMoveIndex + 1)}
              title="Next move"
              className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => onSelectMoveIndex(moves.length - 1)}
              title="Final board"
              className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
            >
              <ChevronLast className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            className="flex items-center gap-1.5 border border-[#1e2530] bg-[#11151b] px-2 py-0.5 text-[10px] text-slate-400"
            title="Castling rights tracked by board.c (king/rook movement flags)"
          >
            <span className="text-slate-500">CASTLE:</span>
            <span className={wK ? 'text-emerald-400' : 'text-slate-600 line-through'}>K</span>
            <span className={wQ ? 'text-emerald-400' : 'text-slate-600 line-through'}>Q</span>
            <span className={bK ? 'text-sky-400' : 'text-slate-600 line-through'}>k</span>
            <span className={bQ ? 'text-sky-400' : 'text-slate-600 line-through'}>q</span>
          </div>
        </div>

        {/* Compact move history strip */}
        {moves.length > 0 && (
          <div className="mt-2 flex max-h-[78px] w-full max-w-[332px] flex-wrap gap-1 overflow-y-auto border border-[#1e2530] bg-[#0b0e13] p-1.5 text-[11px]">
            {moves.map((mv, idx) => {
              const selected = idx === activeMoveIndex;
              return (
                <button
                  key={mv.move_id}
                  type="button"
                  onClick={() => onSelectMoveIndex(idx)}
                  className={`px-1.5 py-0.5 text-left transition-colors ${
                    selected
                      ? mv.accepted
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/60'
                        : 'bg-red-500/25 text-red-200 ring-1 ring-red-500/60'
                      : mv.accepted
                        ? 'bg-[#141922] text-slate-300 hover:bg-[#1c2330]'
                        : 'bg-red-950/50 text-red-300 hover:bg-red-950/80'
                  }`}
                >
                  {mv.side === 'White' && (
                    <span className="mr-1 text-slate-500">{mv.turn}.</span>
                  )}
                  {mv.notation}
                  {mv.suffix}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
