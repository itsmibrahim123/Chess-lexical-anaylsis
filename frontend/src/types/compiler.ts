export interface CastlingRights {
  white_king_moved: boolean;
  white_rook_a_moved: boolean;
  white_rook_h_moved: boolean;
  black_king_moved: boolean;
  black_rook_a_moved: boolean;
  black_rook_h_moved: boolean;
}

export interface BoardState {
  grid: string[]; // 8 strings of length 8 ('r','n','b','q','k','p','R','N','B','Q','K','P','.')
  castling: CastlingRights;
}

export type TokenType =
  | 'MOVE_NUM'
  | 'SAN_MOVE'
  | 'CASTLE'
  | 'CHECK'
  | 'MATE'
  | 'RESULT'
  | 'LEX_ERROR';

export interface CompilerToken {
  token_id: number;
  seq: number;
  token_type: TokenType;
  lexeme: string;
  value: string | number;
  rule_id: string;
  pattern: string;
  line: number;
  col: number;
  offset: number;
  length: number;
}

export interface GrammarProduction {
  node_id: number;
  seq: number;
  production_id: string;
  lhs: string;
  rhs: string[];
  child_node_ids: number[];
  start_token_id: number;
  end_token_id: number;
  line: number;
  col: number;
  offset: number;
  length: number;
  lexeme: string;
}

export interface SemanticCheck {
  name: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

export interface CompilerMove {
  move_id: number;
  turn: number;
  side: 'White' | 'Black';
  notation: string;
  suffix: string;
  is_castle: boolean;
  piece: string;
  piece_name: string;
  disamb_file: string | null;
  disamb_rank: string | null;
  is_capture: boolean;
  captured_piece: string | null;
  promotion: string | null;
  from_square: string | null;
  to_square: string | null;
  rook_from: string | null;
  rook_to: string | null;
  candidates: string[];
  checks: SemanticCheck[];
  board_before: BoardState;
  board_after: BoardState;
  accepted: boolean;
  error: string | null;
  token_id: number;
  line: number;
  col: number;
  offset: number;
  length: number;
}

export type CompilerStage = 'LEX' | 'YACC' | 'SEM' | 'BOARD';

export interface CompilerEvent {
  seq: number;
  stage: CompilerStage;
  type: string;
  status: 'OK' | 'ERROR' | 'WARN';
  message: string;
  token_id: number;
  node_id: number;
  move_id: number;
  line: number;
  col: number;
  offset: number;
  length: number;
}

export interface CompilerError {
  stage: 'LEX' | 'YACC' | 'SEM';
  category: string;
  message: string;
  line: number;
  col: number;
  offset: number;
  length: number;
  lexeme: string;
  token_id: number;
  move_id: number;
  board_before: BoardState | null;
}

export interface CompilationSummary {
  status: 'VALID' | 'LEXICAL_ERROR' | 'SYNTAX_ERROR' | 'SEMANTIC_ERROR' | 'ERROR';
  result: string;
  completed_turns: number;
  total_tokens: number;
  total_reductions: number;
  semantic_checks: number;
  accepted_moves: number;
  rejected_moves: number;
  error_count: number;
}

export interface CompilerCapabilities {
  supported: string[];
  unsupported: string[];
}

export interface CompileResponse {
  success: boolean;
  exit_code: number;
  summary: CompilationSummary;
  initial_board: BoardState;
  final_board: BoardState;
  tokens: CompilerToken[];
  productions: GrammarProduction[];
  moves: CompilerMove[];
  events: CompilerEvent[];
  error: CompilerError | null;
  capabilities: CompilerCapabilities;
  execution_time_ms: number;
  filename: string;
  source: string;
  compiler_stderr?: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  compiler_ready: boolean;
  compiler_engine: string;
  compiler_binary: string;
  max_input_bytes: number;
  timeout_seconds: number;
}

export interface SampleInput {
  id: string;
  title: string;
  category: 'VALID' | 'LEX_ERROR' | 'SYNTAX_ERROR' | 'SEMANTIC_ERROR' | 'UNSUPPORTED';
  description: string;
  filename: string;
  pgn: string;
}

export interface LexerRuleRef {
  rule_id: string;
  token_type: string;
  pattern: string;
  description: string;
}

export interface GrammarRuleRef {
  production_id: string;
  lhs: string;
  rhs: string[];
}

export interface GrammarResponse {
  lexer_rules: LexerRuleRef[];
  productions: GrammarRuleRef[];
}

export interface SourceSpan {
  offset: number;
  length: number;
  line: number;
  col: number;
  kind?: 'selected' | 'error';
}
