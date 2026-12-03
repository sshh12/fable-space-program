// Types of gateWindow.mjs for its TypeScript test (tools/bodies/lib/gateWindow.test.ts).
export interface NameStatusEntry {
  status: string;
  path: string;
  /** The path a rename or a copy came from (status R or C). */
  from?: string;
}
export interface CommitSince {
  sha: string;
  subject: string;
  parents: string[];
  changes: NameStatusEntry[];
}
export interface CommitRow {
  sha: string;
  subject: string;
  paths: string[];
  merge: boolean;
  forbidden: string[];
  ok: boolean;
}
export interface WindowDecision {
  ok: boolean;
  commits: CommitRow[];
  refused: { sha: string; why: string }[];
}
export interface GateStamp {
  sha: string;
  at: string;
  green?: boolean;
  guardRecorded?: boolean;
}
export const GATE_SUITES: readonly string[];
export const ALLOWED_SINCE_GATE: readonly string[];
export const GATE_WALKS: readonly string[];
export function gateTestFiles(root: string, suites?: readonly string[]): string[];
export function gateImportClosure(root: string, testFiles?: readonly string[]): Set<string>;
export function pathAllowedSinceGate(p: string): boolean;
export function parseNameStatusZ(text: string): NameStatusEntry[];
export function decideOnCommitsSince(commits: CommitSince[], gateReads?: ReadonlySet<string>): WindowDecision;
export function laterRedRun(kept: GateStamp, reds: (GateStamp | null)[], shasSince: string[]): GateStamp | null;
export function isAncestor(repo: string, a: string, b: string): boolean;
export function commitsSince(repo: string, ancestor: string, head?: string): CommitSince[];
