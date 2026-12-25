import type {
  CompileResponse,
  GrammarResponse,
  HealthResponse,
  SampleInput,
} from '../types/compiler';

const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const API_BASE = rawBase.replace(/\/+$/, '');

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error(
      `Backend unreachable at ${API_BASE || window.location.origin}. Ensure the Chess//CC compiler API is running.`
    );
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Invalid JSON response from backend (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    const detail =
      typeof data === 'object' && data !== null && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `HTTP ${res.status}`;
    throw new Error(detail);
  }

  return data as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export function fetchSamples(): Promise<{ samples: SampleInput[] }> {
  return requestJson<{ samples: SampleInput[] }>('/api/samples');
}

export function fetchGrammar(): Promise<GrammarResponse> {
  return requestJson<GrammarResponse>('/api/grammar');
}

export function compilePgn(pgn: string, filename: string): Promise<CompileResponse> {
  return requestJson<CompileResponse>('/api/compile', {
    method: 'POST',
    body: JSON.stringify({ pgn, filename }),
  });
}
