import { Play, RotateCcw, Trash2, Terminal, ChevronDown } from 'lucide-react';
import type { CompileResponse, HealthResponse, SampleInput } from '../types/compiler';

interface HeaderBarProps {
  health: HealthResponse | null;
  healthError: string | null;
  result: CompileResponse | null;
  compiling: boolean;
  filename: string;
  samples: SampleInput[];
  selectedSampleId: string;
  onSelectSample: (sample: SampleInput) => void;
  onCompile: () => void;
  onClear: () => void;
  onReset: () => void;
}

export function HeaderBar({
  health,
  healthError,
  result,
  compiling,
  filename,
  samples,
  selectedSampleId,
  onSelectSample,
  onCompile,
  onClear,
  onReset,
}: HeaderBarProps) {
  const statusLabel = compiling
    ? 'COMPILING'
    : result
      ? result.summary.status
      : 'IDLE';

  const statusColor = compiling
    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
    : !result
      ? 'border-slate-700 bg-slate-800/60 text-slate-400'
      : result.success
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
        : 'border-red-500/40 bg-red-500/10 text-red-300';

  const backendOnline = Boolean(health?.compiler_ready) && !healthError;

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e2530] bg-[#0e1116] px-3 py-2 text-xs">
      {/* Left: Brand & Engine */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span className="font-bold tracking-wider text-slate-100">CHESS//CC</span>
          <span className="hidden border border-[#242c38] bg-[#141922] px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline">
            C · FLEX · BISON
          </span>
        </div>

        <div className="h-3.5 w-px bg-[#242c38]" />

        {/* Backend status */}
        <div
          className="flex items-center gap-1.5 text-[11px]"
          title={healthError ?? health?.compiler_engine ?? 'Checking backend...'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline
                ? 'bg-emerald-400'
                : healthError
                  ? 'bg-red-500'
                  : 'bg-amber-400'
            }`}
          />
          <span className="text-slate-400">API:</span>
          <span className={backendOnline ? 'text-emerald-400' : 'text-red-400'}>
            {backendOnline ? 'ONLINE' : healthError ? 'OFFLINE' : 'INIT'}
          </span>
        </div>

        <div className="hidden h-3.5 w-px bg-[#242c38] md:block" />

        {/* Compilation status */}
        <div className="flex items-center gap-1.5">
          <span className="hidden text-[11px] text-slate-500 md:inline">STATUS:</span>
          <span className={`border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${statusColor}`}>
            {statusLabel}
          </span>
        </div>

        <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 lg:flex">
          <span className="text-slate-500">FILE:</span>
          <span className="text-slate-200">{filename}</span>
        </div>
      </div>

      {/* Right: Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Sample selector */}
        <div className="relative">
          <select
            aria-label="Load sample PGN"
            value={selectedSampleId}
            onChange={(e) => {
              const found = samples.find((s) => s.id === e.target.value);
              if (found) onSelectSample(found);
            }}
            className="appearance-none border border-[#242c38] bg-[#141922] py-1 pl-2.5 pr-7 text-[11px] text-slate-200 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="" disabled>
              Load sample PGN...
            </option>
            {samples.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#11151b] text-slate-200">
                [{s.category}] {s.title}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
        </div>

        <button
          type="button"
          onClick={onReset}
          title="Reset to selected sample"
          className="flex items-center gap-1 border border-[#242c38] bg-[#141922] px-2 py-1 text-[11px] text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden sm:inline">RESET</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          title="Clear editor"
          className="flex items-center gap-1 border border-[#242c38] bg-[#141922] px-2 py-1 text-[11px] text-slate-300 transition-colors hover:border-red-500/60 hover:text-red-300"
        >
          <Trash2 className="h-3 w-3" />
          <span className="hidden sm:inline">CLEAR</span>
        </button>

        <button
          type="button"
          onClick={onCompile}
          disabled={compiling}
          title="Compile PGN (Ctrl+Enter)"
          className="flex items-center gap-1.5 border border-emerald-500/50 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Play className="h-3 w-3 fill-current" />
          {compiling ? 'COMPILING...' : 'COMPILE'}
        </button>
      </div>
    </header>
  );
}
