import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { CompilerEvent, CompilerStage } from '../types/compiler';

interface TraceTerminalProps {
  events: CompilerEvent[];
  activeSeq: number | null;
  isPlaying: boolean;
  playbackSpeed: number;
  onSelectEvent: (ev: CompilerEvent) => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onRestart: () => void;
  onChangeSpeed: (speed: number) => void;
}

type StageFilter = 'ALL' | CompilerStage | 'ERR';

const STAGE_STYLE: Record<CompilerStage, string> = {
  LEX: 'text-emerald-400',
  YACC: 'text-sky-400',
  SEM: 'text-amber-400',
  BOARD: 'text-violet-400',
};

export function TraceTerminal({
  events,
  activeSeq,
  isPlaying,
  playbackSpeed,
  onSelectEvent,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onRestart,
  onChangeSpeed,
}: TraceTerminalProps) {
  const [filter, setFilter] = useState<StageFilter>('ALL');
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  const filteredEvents = useMemo(() => {
    if (filter === 'ALL') return events;
    if (filter === 'ERR') return events.filter((e) => e.status === 'ERROR');
    return events.filter((e) => e.stage === filter);
  }, [events, filter]);

  useEffect(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [activeSeq]);

  const currentIndex =
    activeSeq === null ? events.length : Math.min(activeSeq + 1, events.length);

  return (
    <section className="flex h-full min-h-[190px] flex-col border-t border-[#1e2530] bg-[#0a0c10]">
      {/* Toolbar: Stage filters + Playback controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e2530] bg-[#11151b] px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold tracking-wider text-slate-200">
            EXECUTION TRACE // COMPILER LOG
          </span>
          <div className="flex items-center gap-1">
            {(['ALL', 'LEX', 'YACC', 'SEM', 'BOARD', 'ERR'] as StageFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`border px-1.5 py-0.2 text-[10px] transition-colors ${
                  filter === st
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-transparent text-slate-400 hover:border-[#242c38] hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Captured-event playback controls */}
        <div className="flex items-center gap-1.5 text-[10px]">
          <span className="mr-1 text-slate-500" title="Replays captured compiler events">
            REPLAY {currentIndex}/{events.length}
          </span>
          <button
            type="button"
            onClick={onRestart}
            disabled={events.length === 0}
            title="Restart replay from event 0"
            className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onStepBack}
            disabled={events.length === 0 || (activeSeq !== null && activeSeq <= 0)}
            title="Step backward"
            className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
          >
            <SkipBack className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={events.length === 0}
            title={isPlaying ? 'Pause replay' : 'Play captured trace'}
            className="flex items-center gap-1 border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-35"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 fill-current" />}
            {isPlaying ? 'PAUSE' : 'PLAY'}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            disabled={events.length === 0 || activeSeq === null || activeSeq >= events.length - 1}
            title="Step forward"
            className="border border-[#242c38] bg-[#141922] p-1 text-slate-300 hover:border-slate-500 disabled:opacity-35"
          >
            <SkipForward className="h-3 w-3" />
          </button>

          <select
            aria-label="Replay speed"
            value={playbackSpeed}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            className="border border-[#242c38] bg-[#141922] px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-none"
          >
            <option value={0.5}>0.5x</option>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={4}>4x</option>
          </select>
        </div>
      </div>

      {/* Event list */}
      <div className="flex-1 overflow-y-auto font-mono text-[11px]">
        {filteredEvents.length === 0 ? (
          <div className="px-3 py-4 text-slate-500">
            No compiler trace events matching filter &apos;{filter}&apos;.
          </div>
        ) : (
          filteredEvents.map((ev) => {
            const isActive = activeSeq === ev.seq;
            const isFuture = activeSeq !== null && ev.seq > activeSeq;
            return (
              <button
                key={ev.seq}
                ref={isActive ? activeRowRef : null}
                type="button"
                onClick={() => onSelectEvent(ev)}
                className={`flex w-full items-baseline gap-2.5 border-b border-[#12161e] px-3 py-1 text-left transition-colors ${
                  isActive
                    ? 'bg-amber-500/15 text-slate-100'
                    : ev.status === 'ERROR'
                      ? 'bg-red-950/20 text-red-200 hover:bg-red-950/35'
                      : 'hover:bg-[#131820] text-slate-300'
                } ${isFuture ? 'opacity-35' : ''}`}
              >
                <span className="w-8 shrink-0 text-right text-[10px] text-slate-600">
                  #{String(ev.seq).padStart(3, '0')}
                </span>
                <span className={`w-14 shrink-0 font-bold ${STAGE_STYLE[ev.stage]}`}>
                  [{ev.stage}]
                </span>
                <span
                  className={`w-28 shrink-0 text-[10px] ${
                    ev.status === 'ERROR' ? 'font-bold text-red-400' : 'text-slate-400'
                  }`}
                >
                  {ev.type}
                </span>
                <span className="flex-1 truncate">{ev.message}</span>
                {ev.line > 0 && (
                  <span className="shrink-0 text-[10px] text-slate-500">
                    {ev.line}:{ev.col}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
