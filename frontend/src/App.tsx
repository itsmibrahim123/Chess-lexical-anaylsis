import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  compilePgn,
  fetchGrammar,
  fetchHealth,
  fetchSamples,
} from './api/client';
import { ChessboardPanel } from './components/ChessboardPanel';
import { CompilationSummaryBar } from './components/CompilationSummaryBar';
import { HeaderBar } from './components/HeaderBar';
import { LexicalInspector } from './components/LexicalInspector';
import { PgnEditor } from './components/PgnEditor';
import { SemanticInspector } from './components/SemanticInspector';
import { SyntaxInspector } from './components/SyntaxInspector';
import { TraceTerminal } from './components/TraceTerminal';
import type {
  BoardState,
  CompilerEvent,
  CompilerToken,
  CompileResponse,
  GrammarProduction,
  GrammarResponse,
  HealthResponse,
  SampleInput,
  SourceSpan,
} from './types/compiler';

const INITIAL_BOARD: BoardState = {
  grid: [
    'rnbqkbnr',
    'pppppppp',
    '........',
    '........',
    '........',
    '........',
    'PPPPPPPP',
    'RNBQKBNR',
  ],
  castling: {
    white_king_moved: false,
    white_rook_a_moved: false,
    white_rook_h_moved: false,
    black_king_moved: false,
    black_rook_a_moved: false,
    black_rook_h_moved: false,
  },
};

const DEFAULT_PGN = `1. e4 e5
2. Qh5 Nc6
3. Bc4 Nf6
4. Qxf7# 1-0
`;

type InspectorTab = 'lex' | 'syntax' | 'semantic';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [samples, setSamples] = useState<SampleInput[]>([]);
  const [grammar, setGrammar] = useState<GrammarResponse>({
    lexer_rules: [],
    productions: [],
  });

  const [selectedSampleId, setSelectedSampleId] = useState<string>('valid_scholars_mate');
  const [filename, setFilename] = useState<string>('valid_scholars_mate.pgn');
  const [pgn, setPgn] = useState<string>(DEFAULT_PGN);

  const [compiling, setCompiling] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<CompileResponse | null>(null);

  const [activeTab, setActiveTab] = useState<InspectorTab>('lex');
  const [selectedTokenId, setSelectedTokenId] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [selectedMoveIndex, setSelectedMoveIndex] = useState<number>(-1);
  const [highlightSpan, setHighlightSpan] = useState<SourceSpan | null>(null);
  const [highlightedTokenRange, setHighlightedTokenRange] = useState<{
    start: number;
    end: number;
  } | null>(null);

  // Playback state (replays captured compiler events)
  const [activeSeq, setActiveSeq] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [errorBoardMode, setErrorBoardMode] = useState<boolean>(false);

  const isDirty = Boolean(result && result.source !== pgn.replace(/\r\n/g, '\n'));

  const runCompile = useCallback(async (sourceText: string, file: string) => {
    setCompiling(true);
    setApiError(null);
    setIsPlaying(false);
    setActiveSeq(null);
    setErrorBoardMode(false);
    setHighlightSpan(null);
    setHighlightedTokenRange(null);
    setSelectedTokenId(null);
    setSelectedNodeId(null);

    try {
      const res = await compilePgn(sourceText, file);
      setResult(res);

      if (res.moves.length > 0) {
        setSelectedMoveIndex(res.moves.length - 1);
      } else {
        setSelectedMoveIndex(-1);
      }

      if (res.error) {
        setErrorBoardMode(true);
        setHighlightSpan({
          offset: res.error.offset,
          length: res.error.length,
          line: res.error.line,
          col: res.error.col,
          kind: 'error',
        });
        if (res.error.stage === 'LEX') {
          setActiveTab('lex');
          if (res.error.token_id >= 0) setSelectedTokenId(res.error.token_id);
        } else if (res.error.stage === 'YACC') {
          setActiveTab('syntax');
        } else {
          setActiveTab('semantic');
          if (res.error.move_id >= 0) {
            setSelectedMoveIndex(res.error.move_id);
          }
        }
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unknown compilation error');
    } finally {
      setCompiling(false);
    }
  }, []);

  // Initial load: health, samples, grammar, and compile default sample
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [h, s, g] = await Promise.all([
          fetchHealth(),
          fetchSamples(),
          fetchGrammar(),
        ]);
        if (cancelled) return;
        setHealth(h);
        setHealthError(null);
        setSamples(s.samples);
        setGrammar(g);
        const first = s.samples[0];
        if (first) {
          setSelectedSampleId(first.id);
          setFilename(first.filename);
          setPgn(first.pgn);
          await runCompile(first.pgn, first.filename);
        }
      } catch (err) {
        if (cancelled) return;
        setHealthError(err instanceof Error ? err.message : 'Backend unavailable');
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [runCompile]);

  // Synchronize all panels to a specific compiler event (used by click & playback)
  const syncToEvent = useCallback(
    (ev: CompilerEvent, res: CompileResponse) => {
      setActiveSeq(ev.seq);
      setErrorBoardMode(false);

      if (ev.length > 0) {
        setHighlightSpan({
          offset: ev.offset,
          length: ev.length,
          line: ev.line,
          col: ev.col,
          kind: ev.status === 'ERROR' ? 'error' : 'selected',
        });
      }

      if (ev.token_id >= 0) {
        setSelectedTokenId(ev.token_id);
        setHighlightedTokenRange({ start: ev.token_id, end: ev.token_id });
      }

      if (ev.node_id >= 0) {
        setSelectedNodeId(ev.node_id);
        const prod = res.productions.find((p) => p.node_id === ev.node_id);
        if (prod && prod.start_token_id >= 0) {
          setHighlightedTokenRange({
            start: prod.start_token_id,
            end: prod.end_token_id,
          });
        }
      }

      if (ev.move_id >= 0) {
        setSelectedMoveIndex(ev.move_id);
      } else {
        // Find latest board update at or before this event sequence
        let latestMove = -1;
        for (const e of res.events) {
          if (e.seq > ev.seq) break;
          if (e.stage === 'BOARD' && e.move_id >= 0) {
            latestMove = e.move_id;
          }
        }
        setSelectedMoveIndex(latestMove);
      }
    },
    []
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying || !result || result.events.length === 0) {
      return;
    }

    const intervalMs = Math.max(80, Math.round(450 / playbackSpeed));
    const timer = window.setInterval(() => {
      setActiveSeq((prev) => {
        const next = prev === null ? 0 : prev + 1;
        if (next >= result.events.length) {
          setIsPlaying(false);
          return result.events.length - 1;
        }
        syncToEvent(result.events[next], result);
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, result, syncToEvent]);

  const handleSelectToken = (tok: CompilerToken) => {
    setIsPlaying(false);
    setActiveSeq(null);
    setErrorBoardMode(false);
    setSelectedTokenId(tok.token_id);
    setHighlightedTokenRange({ start: tok.token_id, end: tok.token_id });
    setHighlightSpan({
      offset: tok.offset,
      length: tok.length,
      line: tok.line,
      col: tok.col,
      kind: tok.token_type === 'LEX_ERROR' ? 'error' : 'selected',
    });

    if (result) {
      const prod = result.productions.find(
        (p) =>
          p.start_token_id !== -1 &&
          tok.token_id >= p.start_token_id &&
          tok.token_id <= p.end_token_id
      );
      setSelectedNodeId(prod ? prod.node_id : null);

      const moveIdx = result.moves.findIndex((m) => m.token_id === tok.token_id);
      if (moveIdx >= 0) {
        setSelectedMoveIndex(moveIdx);
      }
    }
  };

  const handleSelectProduction = (prod: GrammarProduction) => {
    setIsPlaying(false);
    setActiveSeq(null);
    setErrorBoardMode(false);
    setSelectedNodeId(prod.node_id);

    if (prod.start_token_id >= 0) {
      setSelectedTokenId(prod.start_token_id);
      setHighlightedTokenRange({
        start: prod.start_token_id,
        end: prod.end_token_id,
      });
    } else {
      setHighlightedTokenRange(null);
    }

    if (prod.length > 0) {
      setHighlightSpan({
        offset: prod.offset,
        length: prod.length,
        line: prod.line,
        col: prod.col,
        kind: 'selected',
      });
    }
  };

  const handleSelectMoveIndex = (idx: number) => {
    setIsPlaying(false);
    setActiveSeq(null);
    setErrorBoardMode(false);
    setSelectedMoveIndex(idx);

    if (result && idx >= 0 && idx < result.moves.length) {
      const mv = result.moves[idx];
      setSelectedTokenId(mv.token_id >= 0 ? mv.token_id : null);
      if (mv.token_id >= 0) {
        setHighlightedTokenRange({ start: mv.token_id, end: mv.token_id });
      }
      if (mv.length > 0) {
        setHighlightSpan({
          offset: mv.offset,
          length: mv.length,
          line: mv.line,
          col: mv.col,
          kind: mv.accepted ? 'selected' : 'error',
        });
      }
    } else {
      setHighlightSpan(null);
      setHighlightedTokenRange(null);
    }
  };

  const handleJumpToError = () => {
    if (!result?.error) return;
    const err = result.error;
    setIsPlaying(false);
    setActiveSeq(null);
    setErrorBoardMode(true);
    setHighlightSpan({
      offset: err.offset,
      length: err.length,
      line: err.line,
      col: err.col,
      kind: 'error',
    });
    if (err.stage === 'LEX') {
      setActiveTab('lex');
      if (err.token_id >= 0) setSelectedTokenId(err.token_id);
    } else if (err.stage === 'YACC') {
      setActiveTab('syntax');
    } else {
      setActiveTab('semantic');
      if (err.move_id >= 0) setSelectedMoveIndex(err.move_id);
    }
  };

  // Determine which board position to render
  const displayedBoard: BoardState = useMemo(() => {
    if (!result) return INITIAL_BOARD;
    if (errorBoardMode && result.error?.board_before) {
      return result.error.board_before;
    }
    if (selectedMoveIndex >= 0 && selectedMoveIndex < result.moves.length) {
      const mv = result.moves[selectedMoveIndex];
      return mv.accepted ? mv.board_after : mv.board_before;
    }
    return result.initial_board;
  }, [result, selectedMoveIndex, errorBoardMode]);

  const activeMove = useMemo(() => {
    if (!result || selectedMoveIndex < 0 || selectedMoveIndex >= result.moves.length) {
      return null;
    }
    return result.moves[selectedMoveIndex];
  }, [result, selectedMoveIndex]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0b0d10] text-slate-100">
      <HeaderBar
        health={health}
        healthError={healthError}
        result={result}
        compiling={compiling}
        filename={filename}
        samples={samples}
        selectedSampleId={selectedSampleId}
        onSelectSample={(sample) => {
          setSelectedSampleId(sample.id);
          setFilename(sample.filename);
          setPgn(sample.pgn);
          void runCompile(sample.pgn, sample.filename);
        }}
        onCompile={() => void runCompile(pgn, filename)}
        onClear={() => {
          setPgn('');
          setFilename('untitled.pgn');
          setSelectedSampleId('');
          setResult(null);
          setHighlightSpan(null);
          setSelectedMoveIndex(-1);
          setActiveSeq(null);
          setIsPlaying(false);
        }}
        onReset={() => {
          const found = samples.find((s) => s.id === selectedSampleId);
          if (found) {
            setPgn(found.pgn);
            setFilename(found.filename);
            void runCompile(found.pgn, found.filename);
          } else {
            setPgn(DEFAULT_PGN);
            setFilename('valid_scholars_mate.pgn');
            void runCompile(DEFAULT_PGN, 'valid_scholars_mate.pgn');
          }
        }}
      />

      <CompilationSummaryBar
        result={result}
        apiError={apiError}
        onJumpToError={handleJumpToError}
      />

      {/* Main workstation grid */}
      <main className="grid flex-1 overflow-y-auto lg:grid-cols-[minmax(360px,430px)_1fr] lg:overflow-hidden">
        {/* Left Column: PGN Source Editor + Live Chessboard */}
        <div className="flex flex-col border-b border-[#1e2530] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="h-[240px] shrink-0 lg:h-[270px]">
            <PgnEditor
              value={pgn}
              onChange={(next) => {
                setPgn(next);
              }}
              onCompileShortcut={() => void runCompile(pgn, filename)}
              highlightSpan={highlightSpan}
              error={result?.error ?? null}
              filename={filename}
              isDirty={isDirty}
            />
          </div>

          <div className="flex-1">
            <ChessboardPanel
              board={displayedBoard}
              moves={result?.moves ?? []}
              activeMoveIndex={selectedMoveIndex}
              onSelectMoveIndex={handleSelectMoveIndex}
              activeMove={activeMove}
              errorBoardMode={errorBoardMode}
            />
          </div>
        </div>

        {/* Right Column: Compiler Stage Inspectors (top) + Trace Terminal (bottom) */}
        <div className="flex min-h-[520px] flex-col overflow-hidden lg:min-h-0">
          {/* Stage Tabs */}
          <div className="flex items-center justify-between border-b border-[#1e2530] bg-[#11151b] px-2">
            <div className="flex items-center">
              <StageTab
                active={activeTab === 'lex'}
                label="01 // LEXICAL (FLEX)"
                badge={result ? String(result.summary.total_tokens) : '0'}
                accent="emerald"
                onClick={() => setActiveTab('lex')}
              />
              <StageTab
                active={activeTab === 'syntax'}
                label="02 // SYNTAX (BISON)"
                badge={result ? String(result.summary.total_reductions) : '0'}
                accent="sky"
                onClick={() => setActiveTab('syntax')}
              />
              <StageTab
                active={activeTab === 'semantic'}
                label="03 // SEMANTIC (BOARD.C)"
                badge={result ? String(result.moves.length) : '0'}
                accent="amber"
                onClick={() => setActiveTab('semantic')}
              />
            </div>
            {activeSeq !== null && (
              <span className="hidden pr-2 text-[10px] text-amber-300 xl:inline">
                REPLAYING EVENT #{activeSeq}
              </span>
            )}
          </div>

          {/* Active Inspector Panel */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'lex' && (
              <LexicalInspector
                source={result?.source ?? pgn}
                tokens={result?.tokens ?? []}
                productions={result?.productions ?? []}
                lexerRules={grammar.lexer_rules}
                selectedTokenId={selectedTokenId}
                highlightedTokenRange={highlightedTokenRange}
                visibleUpToSeq={activeSeq}
                onSelectToken={handleSelectToken}
              />
            )}
            {activeTab === 'syntax' && (
              <SyntaxInspector
                productions={result?.productions ?? []}
                grammarRef={grammar.productions}
                selectedNodeId={selectedNodeId}
                selectedTokenId={selectedTokenId}
                visibleUpToSeq={activeSeq}
                error={result?.error ?? null}
                onSelectProduction={handleSelectProduction}
              />
            )}
            {activeTab === 'semantic' && (
              <SemanticInspector
                moves={result?.moves ?? []}
                selectedMoveIndex={selectedMoveIndex}
                capabilities={result?.capabilities ?? null}
                onSelectMoveIndex={handleSelectMoveIndex}
              />
            )}
          </div>

          {/* Execution Trace Terminal */}
          <div className="h-[220px] shrink-0 lg:h-[235px]">
            <TraceTerminal
              events={result?.events ?? []}
              activeSeq={activeSeq}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              onSelectEvent={(ev) => {
                setIsPlaying(false);
                if (result) syncToEvent(ev, result);
              }}
              onTogglePlay={() => {
                if (!result || result.events.length === 0) return;
                if (isPlaying) {
                  setIsPlaying(false);
                } else {
                  if (activeSeq === null || activeSeq >= result.events.length - 1) {
                    syncToEvent(result.events[0], result);
                  }
                  setIsPlaying(true);
                }
              }}
              onStepBack={() => {
                if (!result || result.events.length === 0) return;
                setIsPlaying(false);
                const next =
                  activeSeq === null
                    ? result.events.length - 1
                    : Math.max(0, activeSeq - 1);
                syncToEvent(result.events[next], result);
              }}
              onStepForward={() => {
                if (!result || result.events.length === 0) return;
                setIsPlaying(false);
                const next =
                  activeSeq === null
                    ? 0
                    : Math.min(result.events.length - 1, activeSeq + 1);
                syncToEvent(result.events[next], result);
              }}
              onRestart={() => {
                if (!result || result.events.length === 0) return;
                setIsPlaying(false);
                syncToEvent(result.events[0], result);
              }}
              onChangeSpeed={(spd) => setPlaybackSpeed(spd)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

function StageTab({
  active,
  label,
  badge,
  accent,
  onClick,
}: {
  active: boolean;
  label: string;
  badge: string;
  accent: 'emerald' | 'sky' | 'amber';
  onClick: () => void;
}) {
  const activeBorder =
    accent === 'emerald'
      ? 'border-b-emerald-400 text-emerald-200'
      : accent === 'sky'
        ? 'border-b-sky-400 text-sky-200'
        : 'border-b-amber-400 text-amber-200';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 border-b-2 px-3 py-2 text-[11px] font-semibold tracking-wider transition-colors ${
        active
          ? `${activeBorder} bg-[#0d1015]`
          : 'border-b-transparent text-slate-400 hover:text-slate-200'
      }`}
    >
      <span>{label}</span>
      <span className="border border-[#242c38] bg-[#141922] px-1.5 py-0.2 text-[10px] text-slate-400">
        {badge}
      </span>
    </button>
  );
}
