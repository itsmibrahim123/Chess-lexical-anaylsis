import { AlertTriangle, CheckCircle2, Crosshair } from 'lucide-react';
import type { CompileResponse } from '../types/compiler';

interface CompilationSummaryBarProps {
  result: CompileResponse | null;
  apiError: string | null;
  onJumpToError: () => void;
}

export function CompilationSummaryBar({
  result,
  apiError,
  onJumpToError,
}: CompilationSummaryBarProps) {
  if (apiError) {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-red-500/40 bg-red-950/30 px-3 py-1.5 text-xs text-red-200">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span className="font-semibold text-red-300">BACKEND ERROR:</span>
          <span>{apiError}</span>
        </div>
      </div>
    );
  }

  if (!result) {
    return null;
  }

  const { summary, error, execution_time_ms } = result;

  return (
    <div className="border-b border-[#1e2530] bg-[#0e1116]">
      {/* Metrics strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-1.5">
            {result.success ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
            )}
            <span className={result.success ? 'font-semibold text-emerald-300' : 'font-semibold text-red-300'}>
              {summary.status}
            </span>
            {summary.result && (
              <span className="border border-emerald-500/30 bg-emerald-500/10 px-1 text-[10px] text-emerald-300">
                {summary.result}
              </span>
            )}
          </div>

          <Metric label="TURNS" value={summary.completed_turns} />
          <Metric label="TOKENS" value={summary.total_tokens} tone="text-emerald-300" />
          <Metric label="REDUCTIONS" value={summary.total_reductions} tone="text-sky-300" />
          <Metric label="SEM CHECKS" value={summary.semantic_checks} tone="text-amber-300" />
          <Metric label="MOVES OK" value={summary.accepted_moves} tone="text-emerald-300" />
          <Metric
            label="REJECTED"
            value={summary.rejected_moves}
            tone={summary.rejected_moves > 0 ? 'text-red-400' : 'text-slate-400'}
          />
          <Metric
            label="ERRORS"
            value={summary.error_count}
            tone={summary.error_count > 0 ? 'text-red-400' : 'text-slate-400'}
          />
        </div>

        <div className="text-[10px] text-slate-400">
          EXEC: <span className="text-slate-200">{execution_time_ms.toFixed(2)} ms</span>
        </div>
      </div>

      {/* Diagnostic banner on error */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-red-500/30 bg-red-950/25 px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-red-500/50 bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
              {error.stage} // {error.category}
            </span>
            <span className="text-red-200">
              Line {error.line}, Col {error.col}: {error.message}
            </span>
            {error.lexeme && (
              <span className="border border-red-500/30 bg-[#141922] px-1.5 py-0.2 text-[10px] text-red-300">
                lexeme=&apos;{error.lexeme}&apos;
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onJumpToError}
            className="flex items-center gap-1 border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-200 hover:bg-red-500/25"
          >
            <Crosshair className="h-3 w-3" />
            INSPECT ERROR
          </button>
        </div>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  tone = 'text-slate-200',
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <span className="flex items-center gap-1 text-[10px]">
      <span className="text-slate-500">{label}:</span>
      <span className={`font-semibold ${tone}`}>{value}</span>
    </span>
  );
}
