/**
 * Verifiable Benchmark Receipt Contract for BuilderWars x Nymrel TraceForge & AgentRail.
 *
 * Pure TypeScript, zero third-party runtime dependencies, Web Crypto SHA-256 compatible
 * across Node 22+ and modern browsers.
 *
 * Interop references (Apache-2.0):
 *   - TraceForge: https://github.com/nymrel/traceforge (traceforge.cassette.v1 + OpenTelemetry gen_ai.*)
 *   - AgentRail:  https://github.com/nymrel/agentrail  (RFC 6962 SHA-256 Merkle proofs)
 *
 * Proof boundary:
 *   Verifying a receipt proves canonical structure, SHA-256 cassette/entry/envelope integrity,
 *   OpenTelemetry gen_ai.* schema compliance, and optional RFC 6962 Merkle inclusion.
 *   It does NOT independently attest remote provider identity, execution environment, or billing.
 */

export const TRACEFORGE_RECEIPT_SCHEMA = "builderwars.traceforge-receipt.v1" as const;
export const TRACEFORGE_CASSETTE_SCHEMA = "traceforge.cassette.v1" as const;
export const TRACEFORGE_OTEL_SCHEMA = "otel_genai_otlp.v1" as const;
export const AGENTRAIL_MERKLE_SCHEMA = "agentrail.merkle-proof.v1" as const;

export const TRACEFORGE_REPO_URL = "https://github.com/nymrel/traceforge" as const;
export const AGENTRAIL_REPO_URL = "https://github.com/nymrel/agentrail" as const;
export const TRACEFORGE_RECEIPT_SCHEMA_URL =
  "https://builderwars.com/schemas/traceforge-benchmark-receipt.v1.schema.json" as const;

export const TRACEFORGE_RECEIPT_MAX_BYTES = 524_288;
export const TRACEFORGE_MAX_ENTRIES = 2_000;
export const TRACEFORGE_MAX_MERKLE_DEPTH = 64;

export const FRONTIER_PROVIDERS = ["google", "openai", "anthropic", "xai"] as const;
export const SUPPORTED_PROVIDERS = [
  "google",
  "openai",
  "anthropic",
  "xai",
  "open_weight",
] as const;

export type FrontierProvider = (typeof FRONTIER_PROVIDERS)[number];
export type SupportedProvider = (typeof SUPPORTED_PROVIDERS)[number];

export const OTEL_OPERATIONS = [
  "invoke_agent",
  "chat",
  "execute_tool",
  "evaluate_benchmark",
] as const;
export type OtelGenAiOperation = (typeof OTEL_OPERATIONS)[number];

export const CASSETTE_REPLAY_MODES = ["strict", "lookup"] as const;
export type CassetteReplayMode = (typeof CASSETTE_REPLAY_MODES)[number];

export const CASSETTE_STEP_STATUSES = ["ok", "error", "blocked", "timeout"] as const;
export type CassetteStepStatus = (typeof CASSETTE_STEP_STATUSES)[number];

export const CASSETTE_EFFECT_CLASSES = [
  "read_only",
  "write_local",
  "write_external",
  "model_call",
] as const;
export type CassetteEffectClass = (typeof CASSETTE_EFFECT_CLASSES)[number];

export interface BenchmarkMetadata {
  benchmark_id: string;
  track: string;
  harness_id: string;
  harness_revision: string;
  match_proof_sha256: string | null;
  seed: number | null;
  metric_name: string;
  metric_value: number | null;
  metric_unit: string;
}

export interface OtelGenAiAttributes {
  "gen_ai.system": SupportedProvider;
  "gen_ai.provider.name": string;
  "gen_ai.operation.name": OtelGenAiOperation;
  "gen_ai.request.model": string;
  "gen_ai.response.model": string;
  "gen_ai.usage.input_tokens": number | null;
  "gen_ai.usage.output_tokens": number | null;
  "gen_ai.usage.reasoning_tokens"?: number | null;
  "gen_ai.agent.name"?: string | null;
  "otel.trace_id"?: string | null;
  "otel.span_id"?: string | null;
}

export interface TraceForgeCassetteEntryDigest {
  index: number;
  step_id: string;
  tool: string;
  status: CassetteStepStatus;
  effect_class: CassetteEffectClass;
  args_sha256: string;
  output_sha256: string;
  entry_sha256: string;
}

export interface TraceForgeCassetteProof {
  schema_version: typeof TRACEFORGE_CASSETTE_SCHEMA;
  cassette_id: string;
  trace_id: string;
  procedure_name: string;
  replay_mode: CassetteReplayMode;
  entry_count: number;
  entries: TraceForgeCassetteEntryDigest[];
  cassette_sha256: string;
}

export interface AgentRailMerkleProof {
  schema_version: typeof AGENTRAIL_MERKLE_SCHEMA;
  repo_url: typeof AGENTRAIL_REPO_URL;
  license: "Apache-2.0";
  receipt_id: string;
  leaf_index: number;
  tree_size: number;
  leaf_hash: string;
  merkle_root: string;
  audit_path: string[];
}

export interface InteropReferences {
  traceforge: {
    repo_url: typeof TRACEFORGE_REPO_URL;
    license: "Apache-2.0";
    cassette_schema: typeof TRACEFORGE_CASSETTE_SCHEMA;
    otel_schema: typeof TRACEFORGE_OTEL_SCHEMA;
  };
  agentrail: {
    repo_url: typeof AGENTRAIL_REPO_URL;
    license: "Apache-2.0";
    merkle_standard: "RFC-6962";
  };
}

export interface ReceiptAttestationBoundary {
  replay_verifiable: true;
  model_attested: false;
  execution_attested: false;
  billing_attested: false;
  scope: "cassette-digest-and-otel-schema-only";
}

export interface TraceForgeBenchmarkReceipt {
  schema: typeof TRACEFORGE_RECEIPT_SCHEMA;
  schema_url: typeof TRACEFORGE_RECEIPT_SCHEMA_URL;
  receipt_id: string;
  recorded_at_utc: string;
  benchmark: BenchmarkMetadata;
  otel: OtelGenAiAttributes;
  cassette: TraceForgeCassetteProof;
  agentrail: AgentRailMerkleProof | null;
  interop: InteropReferences;
  attestation: ReceiptAttestationBoundary;
  receipt_sha256: string;
}

export interface TraceForgeCassetteEntryInput {
  step_id: string;
  tool: string;
  status: CassetteStepStatus;
  effect_class?: CassetteEffectClass;
  args?: unknown;
  output?: unknown;
  args_sha256?: string;
  output_sha256?: string;
}

export interface CreateTraceForgeReceiptInput {
  receipt_id: string;
  recorded_at_utc: string;
  benchmark: BenchmarkMetadata;
  otel: Omit<OtelGenAiAttributes, "gen_ai.system" | "gen_ai.provider.name"> & {
    "gen_ai.system": string;
    "gen_ai.provider.name"?: string;
  };
  cassette: {
    cassette_id?: string;
    trace_id: string;
    procedure_name: string;
    replay_mode: CassetteReplayMode;
    entries: TraceForgeCassetteEntryInput[];
  };
  agentrail?: AgentRailMerkleProof | null;
}

export interface ReceiptValidationError {
  code: string;
  path: string;
  message: string;
}

export type ReceiptValidationResult =
  | {
      ok: true;
      receipt: TraceForgeBenchmarkReceipt;
      provider: SupportedProvider;
      cassette_sha256: string;
      receipt_sha256: string;
      merkle_verified: boolean;
    }
  | {
      ok: false;
      errors: ReceiptValidationError[];
    };

export interface VerifyReceiptOptions {
  requireCanonicalJson?: boolean;
}

const SHA256_HEX = /^[a-f0-9]{64}$/;
const OTEL_TRACE_ID_HEX = /^[a-f0-9]{32}$/;
const OTEL_SPAN_ID_HEX = /^[a-f0-9]{16}$/;
const RECEIPT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,79}$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{1,79}$/;
const CASSETTE_ID_PATTERN = /^cas-[a-f0-9]{12,64}$/;
const PUBLIC_IDENTIFIER_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:/@-]{0,127}$/;
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

const PROVIDER_ALIASES: Readonly<Record<string, SupportedProvider>> = Object.freeze({
  google: "google",
  gemini: "google",
  google_ai: "google",
  google_genai: "google",
  vertex: "google",
  vertex_ai: "google",
  openai: "openai",
  gpt: "openai",
  chatgpt: "openai",
  anthropic: "anthropic",
  claude: "anthropic",
  xai: "xai",
  grok: "xai",
  open_weight: "open_weight",
  "open-weight": "open_weight",
  openweight: "open_weight",
  ollama: "open_weight",
  vllm: "open_weight",
  llamacpp: "open_weight",
  "llama.cpp": "open_weight",
  huggingface: "open_weight",
  local_oss: "open_weight",
});

const SECRET_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["stripe_live_secret_key", /\bsk_live_(?!REDACTED\b)[A-Za-z0-9_=-]{6,}/],
  ["stripe_live_restricted_key", /\brk_live_(?!REDACTED\b)[A-Za-z0-9_=-]{6,}/],
  ["openai_api_key", /\bsk-(?:proj-)?(?!REDACTED\b)[A-Za-z0-9_-]{16,}/],
  ["anthropic_api_key", /\bsk-ant-(?!REDACTED\b)[A-Za-z0-9_-]{8,}/],
  ["xai_api_key", /\bxai-(?!REDACTED\b)[A-Za-z0-9_-]{12,}/],
  ["aws_access_key_id", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["github_personal_access_token", /\bghp_(?!REDACTED\b)[A-Za-z0-9_]{10,}/],
  ["github_fine_grained_pat", /\bgithub_pat_(?!REDACTED\b)[A-Za-z0-9_]{12,}/],
  ["slack_bot_token", /\bxox[abpors]-(?!REDACTED\b)[A-Za-z0-9-]{10,}/],
  ["google_api_key", /\bAIza(?!REDACTED\b)[0-9A-Za-z_-]{12,}/],
  ["postgres_connection_uri", /\bpostgres(?:ql)?:\/\/(?!\[REDACTED)[^\s"'`<>|)]{6,}/i],
  ["stripe_webhook_secret", /\bwhsec_(?!REDACTED\b)[A-Za-z0-9_=-]{8,}/],
  ["private_key_pem", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  ["bearer_auth_token", /\bBearer\s+(?!\[?REDACTED\b)[A-Za-z0-9._~+/=-]{20,}/],
];

const PRIVATE_PATH_PATTERNS: ReadonlyArray<RegExp> = [
  /[A-Za-z]:\\Users\\[^\s"'`<>|]+/i,
  /\/Users\/[A-Za-z0-9._-]+\//,
  /\/home\/[A-Za-z0-9._-]+\//,
  /\.gguf\b/i,
];

const SUPPORTED_PROVIDER_SET = new Set<string>(SUPPORTED_PROVIDERS);
const OTEL_OPERATION_SET = new Set<string>(OTEL_OPERATIONS);
const CASSETTE_MODE_SET = new Set<string>(CASSETTE_REPLAY_MODES);
const STEP_STATUS_SET = new Set<string>(CASSETTE_STEP_STATUSES);
const EFFECT_CLASS_SET = new Set<string>(CASSETTE_EFFECT_CLASSES);

export function normalizeFrontierProvider(raw: string): SupportedProvider | null {
  if (typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(PROVIDER_ALIASES, key)) {
    return PROVIDER_ALIASES[key]!;
  }
  if (key.startsWith("gemini")) return "google";
  if (key.startsWith("claude")) return "anthropic";
  if (key.startsWith("grok")) return "xai";
  if (key.startsWith("gpt-") || /^o[134](?:-|$)/.test(key)) return "openai";
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function assertValidUnicode(value: string): string {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        i++;
        continue;
      }
      throw new Error("Malformed Unicode surrogate.");
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      throw new Error("Malformed Unicode surrogate.");
    }
  }
  return value;
}

/**
 * Deterministic canonical JSON matching TraceForge (`sort_keys=True, separators=(",", ":")`).
 * Rejects NaN, Infinity, -0, malformed Unicode surrogates, and non-plain objects.
 */
export function canonicalTraceForgeJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Object.is(value, -0)) {
      throw new Error("Canonical JSON numbers must be finite and never -0.");
    }
    return String(value);
  }
  if (typeof value === "string") {
    return JSON.stringify(assertValidUnicode(value));
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalTraceForgeJson(item)).join(",")}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort();
    return `{${keys
      .map((k) => `${JSON.stringify(assertValidUnicode(k))}:${canonicalTraceForgeJson(value[k])}`)
      .join(",")}}`;
  }
  throw new Error("Unsupported value in canonical JSON.");
}

export async function sha256Hex(input: Uint8Array | string): Promise<string> {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256Canonical(value: unknown): Promise<string> {
  return sha256Hex(canonicalTraceForgeJson(value));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  if (!SHA256_HEX.test(hex)) {
    throw new Error("Expected 64-character lowercase SHA-256 hex digest.");
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** RFC 6962 leaf hash: SHA-256(0x00 || leaf_bytes). */
export async function hashRfc6962Leaf(payload: Uint8Array | string): Promise<string> {
  const data = typeof payload === "string" ? new TextEncoder().encode(payload) : payload;
  const prefixed = new Uint8Array(1 + data.byteLength);
  prefixed[0] = 0x00;
  prefixed.set(data, 1);
  return sha256Hex(prefixed);
}

/** RFC 6962 interior node hash: SHA-256(0x01 || left || right). */
export async function hashRfc6962Node(left: Uint8Array, right: Uint8Array): Promise<Uint8Array> {
  const combined = new Uint8Array(1 + left.byteLength + right.byteLength);
  combined[0] = 0x01;
  combined.set(left, 1);
  combined.set(right, 1 + left.byteLength);
  const digest = await crypto.subtle.digest("SHA-256", combined);
  return new Uint8Array(digest);
}

function largestPowerOfTwoLessThan(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

async function merkleTreeHash(leaves: Uint8Array[]): Promise<Uint8Array> {
  if (leaves.length === 0) {
    return hexToBytes(await sha256Hex(new Uint8Array(0)));
  }
  if (leaves.length === 1) return leaves[0]!;
  const k = largestPowerOfTwoLessThan(leaves.length);
  const left = await merkleTreeHash(leaves.slice(0, k));
  const right = await merkleTreeHash(leaves.slice(k));
  return hashRfc6962Node(left, right);
}

async function merkleInclusionAuditPath(index: number, leaves: Uint8Array[]): Promise<string[]> {
  if (leaves.length <= 1) return [];
  const k = largestPowerOfTwoLessThan(leaves.length);
  if (index < k) {
    const subPath = await merkleInclusionAuditPath(index, leaves.slice(0, k));
    const rightRoot = await merkleTreeHash(leaves.slice(k));
    return [...subPath, bytesToHex(rightRoot)];
  }
  const subPath = await merkleInclusionAuditPath(index - k, leaves.slice(k));
  const leftRoot = await merkleTreeHash(leaves.slice(0, k));
  return [...subPath, bytesToHex(leftRoot)];
}

/** Build an AgentRail-compatible RFC 6962 Merkle inclusion proof for a sequence of leaf payloads. */
export async function createRfc6962MerkleProof(
  receiptId: string,
  leafPayloads: ReadonlyArray<Uint8Array | string>,
  leafIndex: number,
): Promise<AgentRailMerkleProof> {
  if (!RECEIPT_ID_PATTERN.test(receiptId)) {
    throw new Error("Invalid AgentRail receipt_id.");
  }
  if (!Number.isSafeInteger(leafIndex) || leafIndex < 0 || leafIndex >= leafPayloads.length) {
    throw new Error("leafIndex out of bounds for RFC 6962 tree.");
  }
  const leafHashesHex = await Promise.all(leafPayloads.map((leaf) => hashRfc6962Leaf(leaf)));
  const leafBytes = leafHashesHex.map(hexToBytes);
  const rootBytes = await merkleTreeHash(leafBytes);
  const auditPath = await merkleInclusionAuditPath(leafIndex, leafBytes);
  return {
    schema_version: AGENTRAIL_MERKLE_SCHEMA,
    repo_url: AGENTRAIL_REPO_URL,
    license: "Apache-2.0",
    receipt_id: receiptId,
    leaf_index: leafIndex,
    tree_size: leafPayloads.length,
    leaf_hash: leafHashesHex[leafIndex]!,
    merkle_root: bytesToHex(rootBytes),
    audit_path: auditPath,
  };
}

/** Verify an RFC 6962 SHA-256 Merkle inclusion proof (AgentRail interop). */
export async function verifyRfc6962InclusionProof(proof: {
  leaf_index: number;
  tree_size: number;
  leaf_hash: string;
  merkle_root: string;
  audit_path: readonly string[];
}): Promise<boolean> {
  const { leaf_index, tree_size, leaf_hash, merkle_root, audit_path } = proof;
  if (
    !Number.isSafeInteger(tree_size) ||
    tree_size < 1 ||
    !Number.isSafeInteger(leaf_index) ||
    leaf_index < 0 ||
    leaf_index >= tree_size
  ) {
    return false;
  }
  if (!SHA256_HEX.test(leaf_hash) || !SHA256_HEX.test(merkle_root)) return false;
  if (!Array.isArray(audit_path) || audit_path.length > TRACEFORGE_MAX_MERKLE_DEPTH) return false;
  for (const h of audit_path) {
    if (typeof h !== "string" || !SHA256_HEX.test(h)) return false;
  }

  let fn = leaf_index;
  let sn = tree_size - 1;
  let r = hexToBytes(leaf_hash);

  for (const siblingHex of audit_path) {
    if (sn === 0) return false;
    const sibling = hexToBytes(siblingHex);
    if (fn % 2 === 1 || fn === sn) {
      r = await hashRfc6962Node(sibling, r);
      while (fn % 2 === 0 && fn !== 0) {
        fn = Math.floor(fn / 2);
        sn = Math.floor(sn / 2);
      }
    } else {
      r = await hashRfc6962Node(r, sibling);
    }
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }

  return sn === 0 && bytesToHex(r) === merkle_root;
}

/**
 * Compute per-step TraceForge cassette entry digest matching
 * `nymrel/traceforge/sdk/node/forensics.mjs`:
 *   SHA-256(canonicalJson({ tool, args_sha256, output_sha256, status }))
 */
export async function computeCassetteEntryDigest(entry: {
  tool: string;
  args_sha256: string;
  output_sha256: string;
  status: CassetteStepStatus;
}): Promise<string> {
  return sha256Canonical({
    tool: entry.tool,
    args_sha256: entry.args_sha256,
    output_sha256: entry.output_sha256,
    status: entry.status,
  });
}

export async function computeCassetteDigest(
  cassetteWithoutDigest: Omit<TraceForgeCassetteProof, "cassette_sha256">,
): Promise<string> {
  return sha256Canonical(cassetteWithoutDigest);
}

export async function computeReceiptDigest(
  receiptWithoutDigest: Omit<TraceForgeBenchmarkReceipt, "receipt_sha256">,
): Promise<string> {
  return sha256Canonical(receiptWithoutDigest);
}

function defaultInterop(): InteropReferences {
  return {
    traceforge: {
      repo_url: TRACEFORGE_REPO_URL,
      license: "Apache-2.0",
      cassette_schema: TRACEFORGE_CASSETTE_SCHEMA,
      otel_schema: TRACEFORGE_OTEL_SCHEMA,
    },
    agentrail: {
      repo_url: AGENTRAIL_REPO_URL,
      license: "Apache-2.0",
      merkle_standard: "RFC-6962",
    },
  };
}

function defaultAttestation(): ReceiptAttestationBoundary {
  return {
    replay_verifiable: true,
    model_attested: false,
    execution_attested: false,
    billing_attested: false,
    scope: "cassette-digest-and-otel-schema-only",
  };
}

function isValidIsoUtcDate(value: string): boolean {
  if (!ISO_UTC_PATTERN.test(value)) return false;
  const datePart = value.slice(0, 10);
  const [y, m, d] = datePart.split("-").map(Number);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() + 1 === m &&
    parsed.getUTCDate() === d
  );
}

/** Reject duplicate object keys inside raw JSON strings to prevent key-smuggling attacks. */
function findDuplicateJsonKey(source: string): string | null {
  let i = 0;
  const len = source.length;
  const skipWs = () => {
    while (i < len) {
      const ch = source.charCodeAt(i);
      if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d) i++;
      else break;
    }
  };
  const readString = (): string => {
    const start = i;
    i++; // opening quote
    while (i < len) {
      const ch = source[i];
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === '"') {
        i++;
        return JSON.parse(source.slice(start, i)) as string;
      }
      i++;
    }
    throw new Error("Unterminated JSON string.");
  };
  const walkValue = (): string | null => {
    skipWs();
    if (i >= len) return null;
    const ch = source[i];
    if (ch === "{") {
      i++;
      const seen = new Set<string>();
      skipWs();
      if (source[i] === "}") {
        i++;
        return null;
      }
      while (i < len) {
        skipWs();
        if (source[i] !== '"') throw new Error("Expected object key.");
        const key = readString();
        if (seen.has(key)) return key;
        seen.add(key);
        skipWs();
        if (source[i] !== ":") throw new Error("Expected colon.");
        i++;
        const dup = walkValue();
        if (dup !== null) return dup;
        skipWs();
        if (source[i] === ",") {
          i++;
          continue;
        }
        if (source[i] === "}") {
          i++;
          return null;
        }
        throw new Error("Expected comma or closing brace.");
      }
      throw new Error("Unterminated JSON object.");
    }
    if (ch === "[") {
      i++;
      skipWs();
      if (source[i] === "]") {
        i++;
        return null;
      }
      while (i < len) {
        const dup = walkValue();
        if (dup !== null) return dup;
        skipWs();
        if (source[i] === ",") {
          i++;
          continue;
        }
        if (source[i] === "]") {
          i++;
          return null;
        }
        throw new Error("Expected comma or closing bracket.");
      }
      throw new Error("Unterminated JSON array.");
    }
    if (ch === '"') {
      readString();
      return null;
    }
    // primitive literal (number, true, false, null)
    while (i < len && !/[\s,}\]]/.test(source[i]!)) i++;
    return null;
  };
  return walkValue();
}

function scanDisallowedStrings(
  node: unknown,
  path: string,
  errors: ReceiptValidationError[],
): void {
  if (typeof node === "string") {
    for (const [label, regex] of SECRET_PATTERNS) {
      if (regex.test(node)) {
        errors.push({
          code: "SECRET_MATERIAL_DETECTED",
          path,
          message: `Receipt must not contain credential-like material (${label}).`,
        });
      }
    }
    for (const regex of PRIVATE_PATH_PATTERNS) {
      if (regex.test(node)) {
        errors.push({
          code: "PRIVATE_PATH_DETECTED",
          path,
          message: "Receipt must not contain private local filesystem paths or model filenames.",
        });
      }
    }
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => scanDisallowedStrings(item, `${path}[${idx}]`, errors));
    return;
  }
  if (isPlainObject(node)) {
    for (const [k, v] of Object.entries(node)) {
      scanDisallowedStrings(k, `${path}.${k}`, errors);
      scanDisallowedStrings(v, `${path}.${k}`, errors);
    }
  }
}

function hasUnexpectedKeys(
  obj: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
  errors: ReceiptValidationError[],
): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      errors.push({
        code: "UNEXPECTED_FIELD",
        path: `${path}.${key}`,
        message: `Unexpected field "${key}".`,
      });
    }
  }
}

const TOP_LEVEL_KEYS = new Set([
  "schema",
  "schema_url",
  "receipt_id",
  "recorded_at_utc",
  "benchmark",
  "otel",
  "cassette",
  "agentrail",
  "interop",
  "attestation",
  "receipt_sha256",
]);

const BENCHMARK_KEYS = new Set([
  "benchmark_id",
  "track",
  "harness_id",
  "harness_revision",
  "match_proof_sha256",
  "seed",
  "metric_name",
  "metric_value",
  "metric_unit",
]);

const OTEL_KEYS = new Set([
  "gen_ai.system",
  "gen_ai.provider.name",
  "gen_ai.operation.name",
  "gen_ai.request.model",
  "gen_ai.response.model",
  "gen_ai.usage.input_tokens",
  "gen_ai.usage.output_tokens",
  "gen_ai.usage.reasoning_tokens",
  "gen_ai.agent.name",
  "otel.trace_id",
  "otel.span_id",
]);

const CASSETTE_KEYS = new Set([
  "schema_version",
  "cassette_id",
  "trace_id",
  "procedure_name",
  "replay_mode",
  "entry_count",
  "entries",
  "cassette_sha256",
]);

const CASSETTE_ENTRY_KEYS = new Set([
  "index",
  "step_id",
  "tool",
  "status",
  "effect_class",
  "args_sha256",
  "output_sha256",
  "entry_sha256",
]);

const AGENTRAIL_KEYS = new Set([
  "schema_version",
  "repo_url",
  "license",
  "receipt_id",
  "leaf_index",
  "tree_size",
  "leaf_hash",
  "merkle_root",
  "audit_path",
]);

/**
 * Deterministically build and digest a verified BuilderWars x TraceForge benchmark receipt.
 * Automatically computes per-step entry_sha256, cassette_sha256, and receipt_sha256,
 * then validates the assembled artifact fail-closed.
 */
export async function createTraceForgeBenchmarkReceipt(
  input: CreateTraceForgeReceiptInput,
): Promise<TraceForgeBenchmarkReceipt> {
  const normalizedSystem = normalizeFrontierProvider(input.otel["gen_ai.system"]);
  if (!normalizedSystem) {
    throw new Error(`Unsupported gen_ai.system provider: ${input.otel["gen_ai.system"]}`);
  }
  const providerName = (input.otel["gen_ai.provider.name"] ?? normalizedSystem).trim();

  const entries: TraceForgeCassetteEntryDigest[] = [];
  for (let index = 0; index < input.cassette.entries.length; index++) {
    const rawEntry = input.cassette.entries[index]!;
    const argsSha =
      rawEntry.args_sha256 ?? (await sha256Canonical(rawEntry.args ?? {}));
    const outputSha =
      rawEntry.output_sha256 ?? (await sha256Canonical(rawEntry.output ?? null));
    const entrySha = await computeCassetteEntryDigest({
      tool: rawEntry.tool,
      args_sha256: argsSha,
      output_sha256: outputSha,
      status: rawEntry.status,
    });
    entries.push({
      index,
      step_id: rawEntry.step_id,
      tool: rawEntry.tool,
      status: rawEntry.status,
      effect_class: rawEntry.effect_class ?? "read_only",
      args_sha256: argsSha,
      output_sha256: outputSha,
      entry_sha256: entrySha,
    });
  }

  const cassetteId =
    input.cassette.cassette_id ??
    `cas-${(
      await sha256Canonical({
        trace_id: input.cassette.trace_id,
        procedure_name: input.cassette.procedure_name,
      })
    ).slice(0, 12)}`;

  const cassetteBody: Omit<TraceForgeCassetteProof, "cassette_sha256"> = {
    schema_version: TRACEFORGE_CASSETTE_SCHEMA,
    cassette_id: cassetteId,
    trace_id: input.cassette.trace_id,
    procedure_name: input.cassette.procedure_name,
    replay_mode: input.cassette.replay_mode,
    entry_count: entries.length,
    entries,
  };
  const cassetteSha = await computeCassetteDigest(cassetteBody);

  const otel: OtelGenAiAttributes = {
    "gen_ai.system": normalizedSystem,
    "gen_ai.provider.name": providerName,
    "gen_ai.operation.name": input.otel["gen_ai.operation.name"],
    "gen_ai.request.model": input.otel["gen_ai.request.model"],
    "gen_ai.response.model": input.otel["gen_ai.response.model"],
    "gen_ai.usage.input_tokens": input.otel["gen_ai.usage.input_tokens"],
    "gen_ai.usage.output_tokens": input.otel["gen_ai.usage.output_tokens"],
    ...(input.otel["gen_ai.usage.reasoning_tokens"] !== undefined
      ? { "gen_ai.usage.reasoning_tokens": input.otel["gen_ai.usage.reasoning_tokens"] }
      : {}),
    ...(input.otel["gen_ai.agent.name"] !== undefined
      ? { "gen_ai.agent.name": input.otel["gen_ai.agent.name"] }
      : {}),
    ...(input.otel["otel.trace_id"] !== undefined
      ? { "otel.trace_id": input.otel["otel.trace_id"] }
      : {}),
    ...(input.otel["otel.span_id"] !== undefined
      ? { "otel.span_id": input.otel["otel.span_id"] }
      : {}),
  };

  const receiptBody: Omit<TraceForgeBenchmarkReceipt, "receipt_sha256"> = {
    schema: TRACEFORGE_RECEIPT_SCHEMA,
    schema_url: TRACEFORGE_RECEIPT_SCHEMA_URL,
    receipt_id: input.receipt_id,
    recorded_at_utc: input.recorded_at_utc,
    benchmark: { ...input.benchmark },
    otel,
    cassette: {
      ...cassetteBody,
      cassette_sha256: cassetteSha,
    },
    agentrail: input.agentrail ? { ...input.agentrail, audit_path: [...input.agentrail.audit_path] } : null,
    interop: defaultInterop(),
    attestation: defaultAttestation(),
  };

  const receiptSha = await computeReceiptDigest(receiptBody);
  const receipt: TraceForgeBenchmarkReceipt = {
    ...receiptBody,
    receipt_sha256: receiptSha,
  };

  const checked = await validateTraceForgeBenchmarkReceipt(receipt);
  if (!checked.ok) {
    throw new Error(
      `Invalid TraceForge benchmark receipt: ${checked.errors.map((e) => `[${e.code}] ${e.path}: ${e.message}`).join("; ")}`,
    );
  }
  return checked.receipt;
}

/**
 * Validate a BuilderWars x TraceForge benchmark receipt (object or raw JSON string).
 * Returns structured errors without throwing on validation defects.
 */
export async function validateTraceForgeBenchmarkReceipt(
  raw: unknown,
  options: VerifyReceiptOptions = {},
): Promise<ReceiptValidationResult> {
  const errors: ReceiptValidationError[] = [];
  let candidate: unknown = raw;

  if (typeof raw === "string") {
    const byteLength = new TextEncoder().encode(raw).length;
    if (byteLength === 0 || byteLength > TRACEFORGE_RECEIPT_MAX_BYTES) {
      return {
        ok: false,
        errors: [
          {
            code: "PAYLOAD_SIZE_OUT_OF_BOUNDS",
            path: "$",
            message: `Receipt payload must be between 1 and ${TRACEFORGE_RECEIPT_MAX_BYTES} bytes.`,
          },
        ],
      };
    }
    try {
      const dupKey = findDuplicateJsonKey(raw);
      if (dupKey !== null) {
        return {
          ok: false,
          errors: [
            {
              code: "DUPLICATE_JSON_KEY",
              path: "$",
              message: `Duplicate JSON key rejected fail-closed: "${dupKey}".`,
            },
          ],
        };
      }
      candidate = JSON.parse(raw);
    } catch (err) {
      return {
        ok: false,
        errors: [
          {
            code: "INVALID_JSON",
            path: "$",
            message: err instanceof Error ? err.message : "Malformed JSON payload.",
          },
        ],
      };
    }
    if (options.requireCanonicalJson) {
      try {
        const trimmed = raw.endsWith("\n") ? raw.slice(0, -1) : raw;
        if (canonicalTraceForgeJson(candidate) !== trimmed) {
          return {
            ok: false,
            errors: [
              {
                code: "NON_CANONICAL_JSON",
                path: "$",
                message: "Wire JSON bytes do not match canonical TraceForge JSON encoding.",
              },
            ],
          };
        }
      } catch (err) {
        return {
          ok: false,
          errors: [
            {
              code: "NON_CANONICAL_JSON",
              path: "$",
              message: err instanceof Error ? err.message : "Non-canonical JSON.",
            },
          ],
        };
      }
    }
  }

  if (!isPlainObject(candidate)) {
    return {
      ok: false,
      errors: [{ code: "INVALID_ROOT", path: "$", message: "Receipt must be a JSON object." }],
    };
  }

  // Ensure canonical serializability (rejects NaN, Infinity, -0, malformed Unicode).
  try {
    const serialized = canonicalTraceForgeJson(candidate);
    if (new TextEncoder().encode(serialized).length > TRACEFORGE_RECEIPT_MAX_BYTES) {
      errors.push({
        code: "PAYLOAD_SIZE_OUT_OF_BOUNDS",
        path: "$",
        message: `Receipt exceeds maximum byte limit (${TRACEFORGE_RECEIPT_MAX_BYTES}).`,
      });
    }
  } catch (err) {
    return {
      ok: false,
      errors: [
        {
          code: "INVALID_CANONICAL_VALUE",
          path: "$",
          message: err instanceof Error ? err.message : "Unsupported canonical value.",
        },
      ],
    };
  }

  hasUnexpectedKeys(candidate, TOP_LEVEL_KEYS, "$", errors);
  scanDisallowedStrings(candidate, "$", errors);

  if (candidate.schema !== TRACEFORGE_RECEIPT_SCHEMA) {
    errors.push({
      code: "UNSUPPORTED_SCHEMA",
      path: "$.schema",
      message: `Expected schema "${TRACEFORGE_RECEIPT_SCHEMA}".`,
    });
  }
  if (candidate.schema_url !== TRACEFORGE_RECEIPT_SCHEMA_URL) {
    errors.push({
      code: "UNSUPPORTED_SCHEMA_URL",
      path: "$.schema_url",
      message: `Expected schema_url "${TRACEFORGE_RECEIPT_SCHEMA_URL}".`,
    });
  }
  if (typeof candidate.receipt_id !== "string" || !RECEIPT_ID_PATTERN.test(candidate.receipt_id)) {
    errors.push({
      code: "INVALID_RECEIPT_ID",
      path: "$.receipt_id",
      message: "receipt_id must be a public identifier (3-80 chars).",
    });
  }
  if (
    typeof candidate.recorded_at_utc !== "string" ||
    !isValidIsoUtcDate(candidate.recorded_at_utc)
  ) {
    errors.push({
      code: "INVALID_TIMESTAMP",
      path: "$.recorded_at_utc",
      message: "recorded_at_utc must be a valid ISO-8601 UTC timestamp.",
    });
  }

  // Benchmark block
  if (!isPlainObject(candidate.benchmark)) {
    errors.push({
      code: "MISSING_BENCHMARK",
      path: "$.benchmark",
      message: "benchmark metadata object is required.",
    });
  } else {
    const b = candidate.benchmark;
    hasUnexpectedKeys(b, BENCHMARK_KEYS, "$.benchmark", errors);
    if (typeof b.benchmark_id !== "string" || !SLUG_PATTERN.test(b.benchmark_id)) {
      errors.push({
        code: "INVALID_BENCHMARK_ID",
        path: "$.benchmark.benchmark_id",
        message: "benchmark_id must be a lowercase slug (2-80 chars).",
      });
    }
    if (typeof b.track !== "string" || b.track.trim().length === 0 || b.track.length > 64) {
      errors.push({
        code: "INVALID_TRACK",
        path: "$.benchmark.track",
        message: "track must be a non-empty string (<= 64 chars).",
      });
    }
    if (typeof b.harness_id !== "string" || !PUBLIC_IDENTIFIER_PATTERN.test(b.harness_id)) {
      errors.push({
        code: "INVALID_HARNESS_ID",
        path: "$.benchmark.harness_id",
        message: "harness_id must be a bounded public identifier.",
      });
    }
    if (
      typeof b.harness_revision !== "string" ||
      !PUBLIC_IDENTIFIER_PATTERN.test(b.harness_revision)
    ) {
      errors.push({
        code: "INVALID_HARNESS_REVISION",
        path: "$.benchmark.harness_revision",
        message: "harness_revision must be a bounded public identifier.",
      });
    }
    if (
      b.match_proof_sha256 !== null &&
      (typeof b.match_proof_sha256 !== "string" || !SHA256_HEX.test(b.match_proof_sha256))
    ) {
      errors.push({
        code: "INVALID_MATCH_PROOF_DIGEST",
        path: "$.benchmark.match_proof_sha256",
        message: "match_proof_sha256 must be null or a 64-char lowercase SHA-256 hex digest.",
      });
    }
    if (b.seed !== null && (typeof b.seed !== "number" || !Number.isSafeInteger(b.seed))) {
      errors.push({
        code: "INVALID_SEED",
        path: "$.benchmark.seed",
        message: "seed must be null or a safe integer.",
      });
    }
    if (
      typeof b.metric_name !== "string" ||
      b.metric_name.trim().length === 0 ||
      b.metric_name.length > 64
    ) {
      errors.push({
        code: "INVALID_METRIC_NAME",
        path: "$.benchmark.metric_name",
        message: "metric_name must be a non-empty string (<= 64 chars).",
      });
    }
    if (
      b.metric_value !== null &&
      (typeof b.metric_value !== "number" || !Number.isFinite(b.metric_value))
    ) {
      errors.push({
        code: "INVALID_METRIC_VALUE",
        path: "$.benchmark.metric_value",
        message: "metric_value must be null or a finite number.",
      });
    }
    if (
      typeof b.metric_unit !== "string" ||
      b.metric_unit.trim().length === 0 ||
      b.metric_unit.length > 32
    ) {
      errors.push({
        code: "INVALID_METRIC_UNIT",
        path: "$.benchmark.metric_unit",
        message: "metric_unit must be a non-empty string (<= 32 chars).",
      });
    }
  }

  // OpenTelemetry GenAI (gen_ai.*) block
  let provider: SupportedProvider | null = null;
  if (!isPlainObject(candidate.otel)) {
    errors.push({
      code: "MISSING_OTEL",
      path: "$.otel",
      message: "OpenTelemetry gen_ai.* attribute object is required.",
    });
  } else {
    const o = candidate.otel;
    hasUnexpectedKeys(o, OTEL_KEYS, "$.otel", errors);
    const sys = o["gen_ai.system"];
    if (typeof sys !== "string" || !SUPPORTED_PROVIDER_SET.has(sys)) {
      errors.push({
        code: "UNSUPPORTED_PROVIDER",
        path: "$.otel.gen_ai.system",
        message: `gen_ai.system must be one of: ${SUPPORTED_PROVIDERS.join(", ")}.`,
      });
    } else {
      provider = sys as SupportedProvider;
    }
    const providerName = o["gen_ai.provider.name"];
    if (
      typeof providerName !== "string" ||
      !PUBLIC_IDENTIFIER_PATTERN.test(providerName)
    ) {
      errors.push({
        code: "INVALID_PROVIDER_NAME",
        path: "$.otel.gen_ai.provider.name",
        message: "gen_ai.provider.name must be a bounded public identifier.",
      });
    } else if (provider && provider !== "open_weight") {
      const normalized = normalizeFrontierProvider(providerName);
      if (normalized !== provider) {
        errors.push({
          code: "PROVIDER_MISMATCH",
          path: "$.otel.gen_ai.provider.name",
          message: `gen_ai.provider.name ("${providerName}") must align with gen_ai.system ("${provider}").`,
        });
      }
    }
    const op = o["gen_ai.operation.name"];
    if (typeof op !== "string" || !OTEL_OPERATION_SET.has(op)) {
      errors.push({
        code: "INVALID_OTEL_OPERATION",
        path: "$.otel.gen_ai.operation.name",
        message: `gen_ai.operation.name must be one of: ${OTEL_OPERATIONS.join(", ")}.`,
      });
    }
    for (const modelKey of ["gen_ai.request.model", "gen_ai.response.model"] as const) {
      const val = o[modelKey];
      if (typeof val !== "string" || !PUBLIC_IDENTIFIER_PATTERN.test(val)) {
        errors.push({
          code: "INVALID_MODEL_ID",
          path: `$.otel.${modelKey}`,
          message: `${modelKey} must be a bounded public model identifier.`,
        });
      }
    }
    for (const tokenKey of [
      "gen_ai.usage.input_tokens",
      "gen_ai.usage.output_tokens",
      "gen_ai.usage.reasoning_tokens",
    ] as const) {
      if (tokenKey === "gen_ai.usage.reasoning_tokens" && o[tokenKey] === undefined) continue;
      const val = o[tokenKey];
      if (
        val !== null &&
        (typeof val !== "number" || !Number.isSafeInteger(val) || val < 0)
      ) {
        errors.push({
          code: "INVALID_TOKEN_USAGE",
          path: `$.otel.${tokenKey}`,
          message: `${tokenKey} must be null or a non-negative safe integer.`,
        });
      }
    }
    if (o["gen_ai.agent.name"] !== undefined && o["gen_ai.agent.name"] !== null) {
      if (
        typeof o["gen_ai.agent.name"] !== "string" ||
        !PUBLIC_IDENTIFIER_PATTERN.test(o["gen_ai.agent.name"])
      ) {
        errors.push({
          code: "INVALID_AGENT_NAME",
          path: "$.otel.gen_ai.agent.name",
          message: "gen_ai.agent.name must be null or a bounded public identifier.",
        });
      }
    }
    if (o["otel.trace_id"] !== undefined && o["otel.trace_id"] !== null) {
      if (typeof o["otel.trace_id"] !== "string" || !OTEL_TRACE_ID_HEX.test(o["otel.trace_id"])) {
        errors.push({
          code: "INVALID_OTEL_TRACE_ID",
          path: "$.otel.otel.trace_id",
          message: "otel.trace_id must be a 32-char lowercase hex string.",
        });
      }
    }
    if (o["otel.span_id"] !== undefined && o["otel.span_id"] !== null) {
      if (typeof o["otel.span_id"] !== "string" || !OTEL_SPAN_ID_HEX.test(o["otel.span_id"])) {
        errors.push({
          code: "INVALID_OTEL_SPAN_ID",
          path: "$.otel.otel.span_id",
          message: "otel.span_id must be a 16-char lowercase hex string.",
        });
      }
    }
  }

  // TraceForge cassette block + cryptographic digest verification
  let verifiedCassetteSha = "";
  if (!isPlainObject(candidate.cassette)) {
    errors.push({
      code: "MISSING_CASSETTE",
      path: "$.cassette",
      message: "TraceForge cassette digest block is required.",
    });
  } else {
    const c = candidate.cassette;
    hasUnexpectedKeys(c, CASSETTE_KEYS, "$.cassette", errors);
    if (c.schema_version !== TRACEFORGE_CASSETTE_SCHEMA) {
      errors.push({
        code: "UNSUPPORTED_CASSETTE_SCHEMA",
        path: "$.cassette.schema_version",
        message: `Expected "${TRACEFORGE_CASSETTE_SCHEMA}".`,
      });
    }
    if (typeof c.cassette_id !== "string" || !CASSETTE_ID_PATTERN.test(c.cassette_id)) {
      errors.push({
        code: "INVALID_CASSETTE_ID",
        path: "$.cassette.cassette_id",
        message: "cassette_id must match ^cas-[a-f0-9]{12,64}$.",
      });
    }
    if (typeof c.trace_id !== "string" || !PUBLIC_IDENTIFIER_PATTERN.test(c.trace_id)) {
      errors.push({
        code: "INVALID_TRACE_ID",
        path: "$.cassette.trace_id",
        message: "trace_id must be a bounded public identifier.",
      });
    }
    if (
      typeof c.procedure_name !== "string" ||
      !PUBLIC_IDENTIFIER_PATTERN.test(c.procedure_name)
    ) {
      errors.push({
        code: "INVALID_PROCEDURE_NAME",
        path: "$.cassette.procedure_name",
        message: "procedure_name must be a bounded public identifier.",
      });
    }
    if (typeof c.replay_mode !== "string" || !CASSETTE_MODE_SET.has(c.replay_mode)) {
      errors.push({
        code: "INVALID_REPLAY_MODE",
        path: "$.cassette.replay_mode",
        message: 'replay_mode must be "strict" or "lookup".',
      });
    }
    if (!Array.isArray(c.entries) || c.entries.length < 1 || c.entries.length > TRACEFORGE_MAX_ENTRIES) {
      errors.push({
        code: "INVALID_CASSETTE_ENTRIES",
        path: "$.cassette.entries",
        message: `cassette.entries must contain 1..${TRACEFORGE_MAX_ENTRIES} entries.`,
      });
    } else {
      if (c.entry_count !== c.entries.length) {
        errors.push({
          code: "CASSETTE_ENTRY_COUNT_MISMATCH",
          path: "$.cassette.entry_count",
          message: `entry_count (${String(c.entry_count)}) must match entries.length (${c.entries.length}).`,
        });
      }
      for (let i = 0; i < c.entries.length; i++) {
        const entry = c.entries[i];
        const entryPath = `$.cassette.entries[${i}]`;
        if (!isPlainObject(entry)) {
          errors.push({
            code: "INVALID_CASSETTE_ENTRY",
            path: entryPath,
            message: "Cassette entry must be an object.",
          });
          continue;
        }
        hasUnexpectedKeys(entry, CASSETTE_ENTRY_KEYS, entryPath, errors);
        if (entry.index !== i) {
          errors.push({
            code: "CASSETTE_ENTRY_INDEX_MISMATCH",
            path: `${entryPath}.index`,
            message: `Expected sequential entry index ${i}.`,
          });
        }
        if (typeof entry.step_id !== "string" || entry.step_id.length < 1 || entry.step_id.length > 64) {
          errors.push({
            code: "INVALID_STEP_ID",
            path: `${entryPath}.step_id`,
            message: "step_id must be a non-empty string (<= 64 chars).",
          });
        }
        if (typeof entry.tool !== "string" || !PUBLIC_IDENTIFIER_PATTERN.test(entry.tool)) {
          errors.push({
            code: "INVALID_TOOL_NAME",
            path: `${entryPath}.tool`,
            message: "tool must be a bounded public identifier.",
          });
        }
        if (typeof entry.status !== "string" || !STEP_STATUS_SET.has(entry.status)) {
          errors.push({
            code: "INVALID_STEP_STATUS",
            path: `${entryPath}.status`,
            message: `status must be one of: ${CASSETTE_STEP_STATUSES.join(", ")}.`,
          });
        }
        if (
          typeof entry.effect_class !== "string" ||
          !EFFECT_CLASS_SET.has(entry.effect_class)
        ) {
          errors.push({
            code: "INVALID_EFFECT_CLASS",
            path: `${entryPath}.effect_class`,
            message: `effect_class must be one of: ${CASSETTE_EFFECT_CLASSES.join(", ")}.`,
          });
        }
        const argsValid = typeof entry.args_sha256 === "string" && SHA256_HEX.test(entry.args_sha256);
        const outValid =
          typeof entry.output_sha256 === "string" && SHA256_HEX.test(entry.output_sha256);
        const entValid =
          typeof entry.entry_sha256 === "string" && SHA256_HEX.test(entry.entry_sha256);
        if (!argsValid) {
          errors.push({
            code: "INVALID_ARGS_DIGEST",
            path: `${entryPath}.args_sha256`,
            message: "args_sha256 must be a 64-char lowercase SHA-256 hex digest.",
          });
        }
        if (!outValid) {
          errors.push({
            code: "INVALID_OUTPUT_DIGEST",
            path: `${entryPath}.output_sha256`,
            message: "output_sha256 must be a 64-char lowercase SHA-256 hex digest.",
          });
        }
        if (!entValid) {
          errors.push({
            code: "INVALID_ENTRY_DIGEST",
            path: `${entryPath}.entry_sha256`,
            message: "entry_sha256 must be a 64-char lowercase SHA-256 hex digest.",
          });
        }
        if (
          argsValid &&
          outValid &&
          entValid &&
          typeof entry.tool === "string" &&
          typeof entry.status === "string" &&
          STEP_STATUS_SET.has(entry.status)
        ) {
          const expectedEntrySha = await computeCassetteEntryDigest({
            tool: entry.tool,
            args_sha256: entry.args_sha256 as string,
            output_sha256: entry.output_sha256 as string,
            status: entry.status as CassetteStepStatus,
          });
          if (entry.entry_sha256 !== expectedEntrySha) {
            errors.push({
              code: "CASSETTE_ENTRY_DIGEST_MISMATCH",
              path: `${entryPath}.entry_sha256`,
              message: "Tampered or inconsistent cassette entry SHA-256 digest.",
            });
          }
        }
      }
    }

    if (typeof c.cassette_sha256 !== "string" || !SHA256_HEX.test(c.cassette_sha256)) {
      errors.push({
        code: "INVALID_CASSETTE_DIGEST",
        path: "$.cassette.cassette_sha256",
        message: "cassette_sha256 must be a 64-char lowercase SHA-256 hex digest.",
      });
    } else {
      const { cassette_sha256: declaredCassetteSha, ...cassetteWithoutDigest } = c;
      const expectedCassetteSha = await sha256Canonical(cassetteWithoutDigest);
      if (declaredCassetteSha !== expectedCassetteSha) {
        errors.push({
          code: "CASSETTE_DIGEST_MISMATCH",
          path: "$.cassette.cassette_sha256",
          message: "Tampered cassette: cassette_sha256 does not match canonical cassette body.",
        });
      } else {
        verifiedCassetteSha = declaredCassetteSha;
      }
    }
  }

  // Optional AgentRail RFC 6962 Merkle proof verification
  let merkleVerified = false;
  if (candidate.agentrail !== null) {
    if (!isPlainObject(candidate.agentrail)) {
      errors.push({
        code: "INVALID_AGENTRAIL_BLOCK",
        path: "$.agentrail",
        message: "agentrail must be null or an agentrail.merkle-proof.v1 object.",
      });
    } else {
      const ar = candidate.agentrail;
      hasUnexpectedKeys(ar, AGENTRAIL_KEYS, "$.agentrail", errors);
      if (ar.schema_version !== AGENTRAIL_MERKLE_SCHEMA) {
        errors.push({
          code: "UNSUPPORTED_AGENTRAIL_SCHEMA",
          path: "$.agentrail.schema_version",
          message: `Expected "${AGENTRAIL_MERKLE_SCHEMA}".`,
        });
      }
      if (ar.repo_url !== AGENTRAIL_REPO_URL || ar.license !== "Apache-2.0") {
        errors.push({
          code: "INVALID_AGENTRAIL_INTEROP",
          path: "$.agentrail",
          message: `AgentRail proof must reference ${AGENTRAIL_REPO_URL} (Apache-2.0).`,
        });
      }
      if (typeof ar.receipt_id !== "string" || !RECEIPT_ID_PATTERN.test(ar.receipt_id)) {
        errors.push({
          code: "INVALID_AGENTRAIL_RECEIPT_ID",
          path: "$.agentrail.receipt_id",
          message: "agentrail.receipt_id must be a valid public identifier.",
        });
      }
      const okMerkle = await verifyRfc6962InclusionProof({
        leaf_index: ar.leaf_index as number,
        tree_size: ar.tree_size as number,
        leaf_hash: ar.leaf_hash as string,
        merkle_root: ar.merkle_root as string,
        audit_path: ar.audit_path as string[],
      });
      if (!okMerkle) {
        errors.push({
          code: "MERKLE_PROOF_INVALID",
          path: "$.agentrail",
          message: "RFC 6962 Merkle inclusion proof failed cryptographic verification.",
        });
      } else {
        merkleVerified = true;
      }
    }
  }

  // Interop Apache-2.0 references
  if (!isPlainObject(candidate.interop)) {
    errors.push({
      code: "MISSING_INTEROP",
      path: "$.interop",
      message: "interop reference block is required.",
    });
  } else {
    const expectedInterop = defaultInterop();
    if (canonicalTraceForgeJson(candidate.interop) !== canonicalTraceForgeJson(expectedInterop)) {
      errors.push({
        code: "INVALID_INTEROP_REFERENCES",
        path: "$.interop",
        message: `interop must declare TraceForge (${TRACEFORGE_REPO_URL}) and AgentRail (${AGENTRAIL_REPO_URL}) Apache-2.0 contracts.`,
      });
    }
  }

  // Honest attestation boundary (never allows forged model/execution/billing attestation)
  if (!isPlainObject(candidate.attestation)) {
    errors.push({
      code: "MISSING_ATTESTATION",
      path: "$.attestation",
      message: "attestation boundary declaration is required.",
    });
  } else {
    const expectedAttestation = defaultAttestation();
    if (
      canonicalTraceForgeJson(candidate.attestation) !==
      canonicalTraceForgeJson(expectedAttestation)
    ) {
      errors.push({
        code: "INVALID_ATTESTATION_BOUNDARY",
        path: "$.attestation",
        message:
          "attestation must truthfully declare replay_verifiable=true and model_attested=execution_attested=billing_attested=false.",
      });
    }
  }

  // Top-level receipt SHA-256 envelope digest verification
  let verifiedReceiptSha = "";
  if (typeof candidate.receipt_sha256 !== "string" || !SHA256_HEX.test(candidate.receipt_sha256)) {
    errors.push({
      code: "INVALID_RECEIPT_DIGEST",
      path: "$.receipt_sha256",
      message: "receipt_sha256 must be a 64-char lowercase SHA-256 hex digest.",
    });
  } else {
    const { receipt_sha256: declaredReceiptSha, ...receiptWithoutDigest } = candidate;
    const expectedReceiptSha = await sha256Canonical(receiptWithoutDigest);
    if (declaredReceiptSha !== expectedReceiptSha) {
      errors.push({
        code: "RECEIPT_DIGEST_MISMATCH",
        path: "$.receipt_sha256",
        message: "Tampered receipt: receipt_sha256 does not match canonical receipt envelope.",
      });
    } else {
      verifiedReceiptSha = declaredReceiptSha;
    }
  }

  if (errors.length > 0 || !provider) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    receipt: candidate as unknown as TraceForgeBenchmarkReceipt,
    provider,
    cassette_sha256: verifiedCassetteSha,
    receipt_sha256: verifiedReceiptSha,
    merkle_verified: merkleVerified,
  };
}

/** Fail-closed verifier that throws if any structural, schema, or SHA-256 digest check fails. */
export async function verifyTraceForgeBenchmarkReceipt(
  raw: unknown,
  options: VerifyReceiptOptions = {},
): Promise<{
  valid: true;
  receipt: TraceForgeBenchmarkReceipt;
  provider: SupportedProvider;
  cassette_sha256: string;
  receipt_sha256: string;
  merkle_verified: boolean;
}> {
  const result = await validateTraceForgeBenchmarkReceipt(raw, options);
  if (!result.ok) {
    const detail = result.errors.map((e) => `[${e.code}] ${e.path}: ${e.message}`).join("; ");
    throw new Error(`TraceForge benchmark receipt verification failed: ${detail}`);
  }
  return {
    valid: true,
    receipt: result.receipt,
    provider: result.provider,
    cassette_sha256: result.cassette_sha256,
    receipt_sha256: result.receipt_sha256,
    merkle_verified: result.merkle_verified,
  };
}

/**
 * Convert a verified BuilderWars x TraceForge benchmark receipt into an OpenTelemetry
 * GenAI (gen_ai.*) OTLP/JSON resourceSpans payload compatible with TraceForge and OTel collectors.
 */
export async function toOtelGenAiResourceSpans(receipt: TraceForgeBenchmarkReceipt) {
  const verified = await verifyTraceForgeBenchmarkReceipt(receipt);
  const r = verified.receipt;
  const traceId =
    r.otel["otel.trace_id"] ??
    (await sha256Hex(`${r.cassette.trace_id}:${r.cassette.procedure_name}`)).slice(0, 32);
  const rootSpanId =
    r.otel["otel.span_id"] ??
    (await sha256Hex(`root:${r.receipt_id}:${r.cassette.cassette_id}`)).slice(0, 16);

  const attr = (key: string, value: string | number | boolean) =>
    typeof value === "string"
      ? { key, value: { stringValue: value } }
      : typeof value === "boolean"
        ? { key, value: { boolValue: value } }
        : Number.isSafeInteger(value)
          ? { key, value: { intValue: String(value) } }
          : { key, value: { doubleValue: value } };

  const rootAttributes = [
    attr("gen_ai.system", r.otel["gen_ai.system"]),
    attr("gen_ai.provider.name", r.otel["gen_ai.provider.name"]),
    attr("gen_ai.operation.name", r.otel["gen_ai.operation.name"]),
    attr("gen_ai.request.model", r.otel["gen_ai.request.model"]),
    attr("gen_ai.response.model", r.otel["gen_ai.response.model"]),
    attr("builderwars.receipt.schema", r.schema),
    attr("builderwars.receipt.id", r.receipt_id),
    attr("builderwars.benchmark.id", r.benchmark.benchmark_id),
    attr("builderwars.benchmark.track", r.benchmark.track),
    attr("builderwars.harness.id", r.benchmark.harness_id),
    attr("builderwars.harness.revision", r.benchmark.harness_revision),
    attr("traceforge.cassette.schema", r.cassette.schema_version),
    attr("traceforge.cassette.id", r.cassette.cassette_id),
    attr("traceforge.cassette_sha256", r.cassette.cassette_sha256),
    attr("traceforge.receipt_sha256", r.receipt_sha256),
    attr("traceforge.repo_url", TRACEFORGE_REPO_URL),
    attr("agentrail.repo_url", AGENTRAIL_REPO_URL),
    attr("builderwars.attestation.model_attested", false),
  ];

  if (r.otel["gen_ai.usage.input_tokens"] !== null) {
    rootAttributes.push(attr("gen_ai.usage.input_tokens", r.otel["gen_ai.usage.input_tokens"]));
  }
  if (r.otel["gen_ai.usage.output_tokens"] !== null) {
    rootAttributes.push(attr("gen_ai.usage.output_tokens", r.otel["gen_ai.usage.output_tokens"]));
  }
  if (
    r.otel["gen_ai.usage.reasoning_tokens"] !== undefined &&
    r.otel["gen_ai.usage.reasoning_tokens"] !== null
  ) {
    rootAttributes.push(
      attr("gen_ai.usage.reasoning_tokens", r.otel["gen_ai.usage.reasoning_tokens"]),
    );
  }
  if (r.otel["gen_ai.agent.name"]) {
    rootAttributes.push(attr("gen_ai.agent.name", r.otel["gen_ai.agent.name"]));
  }
  if (r.agentrail) {
    rootAttributes.push(attr("agentrail.merkle_root", r.agentrail.merkle_root));
    rootAttributes.push(attr("agentrail.leaf_hash", r.agentrail.leaf_hash));
  }

  const stepSpans = await Promise.all(
    r.cassette.entries.map(async (entry) => ({
      traceId,
      spanId: (await sha256Hex(`step:${r.cassette.cassette_id}:${entry.index}`)).slice(0, 16),
      parentSpanId: rootSpanId,
      name: `execute_tool ${entry.tool}`,
      attributes: [
        attr("gen_ai.operation.name", "execute_tool"),
        attr("gen_ai.tool.name", entry.tool),
        attr("traceforge.step.index", entry.index),
        attr("traceforge.step.id", entry.step_id),
        attr("traceforge.step.status", entry.status),
        attr("traceforge.step.effect_class", entry.effect_class),
        attr("traceforge.step.args_sha256", entry.args_sha256),
        attr("traceforge.step.output_sha256", entry.output_sha256),
        attr("traceforge.step.entry_sha256", entry.entry_sha256),
      ],
    })),
  );

  return {
    schema_version: TRACEFORGE_OTEL_SCHEMA,
    resourceSpans: [
      {
        resource: {
          attributes: [
            attr("service.name", "builderwars"),
            attr("telemetry.sdk.name", "builderwars-traceforge-interop"),
          ],
        },
        scopeSpans: [
          {
            scope: { name: "builderwars.traceforge-receipt", version: "1.0.0" },
            spans: [
              {
                traceId,
                spanId: rootSpanId,
                name: `${r.otel["gen_ai.operation.name"]} ${r.benchmark.benchmark_id}`,
                attributes: rootAttributes,
              },
              ...stepSpans,
            ],
          },
        ],
      },
    ],
  };
}
