import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  AGENTRAIL_MERKLE_SCHEMA,
  AGENTRAIL_REPO_URL,
  FRONTIER_PROVIDERS,
  SUPPORTED_PROVIDERS,
  TRACEFORGE_CASSETTE_SCHEMA,
  TRACEFORGE_OTEL_SCHEMA,
  TRACEFORGE_RECEIPT_SCHEMA,
  TRACEFORGE_RECEIPT_SCHEMA_URL,
  TRACEFORGE_REPO_URL,
  canonicalTraceForgeJson,
  computeCassetteDigest,
  computeCassetteEntryDigest,
  computeReceiptDigest,
  createRfc6962MerkleProof,
  createTraceForgeBenchmarkReceipt,
  normalizeFrontierProvider,
  toOtelGenAiResourceSpans,
  validateTraceForgeBenchmarkReceipt,
  verifyRfc6962InclusionProof,
  verifyTraceForgeBenchmarkReceipt,
  type CreateTraceForgeReceiptInput,
  type SupportedProvider,
} from "../src/traceforge-receipt";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

function sampleInput(
  provider: SupportedProvider,
  model: string,
  overrides: Partial<CreateTraceForgeReceiptInput> = {},
): CreateTraceForgeReceiptInput {
  return {
    receipt_id: `bw-receipt-${provider}-001`,
    recorded_at_utc: "2027-01-01T12:00:00Z",
    benchmark: {
      benchmark_id: "hold-the-draw",
      track: "arena-puzzle",
      harness_id: "starter-agent",
      harness_revision: "v1.0.0",
      match_proof_sha256: "a".repeat(64),
      seed: 20261006,
      metric_name: "legal_move_selected",
      metric_value: 1,
      metric_unit: "boolean",
    },
    otel: {
      "gen_ai.system": provider,
      "gen_ai.provider.name": provider === "open_weight" ? "vllm" : provider,
      "gen_ai.operation.name": "invoke_agent",
      "gen_ai.request.model": model,
      "gen_ai.response.model": model,
      "gen_ai.usage.input_tokens": 412,
      "gen_ai.usage.output_tokens": 28,
      "gen_ai.usage.reasoning_tokens": provider === "xai" ? 64 : 0,
      "gen_ai.agent.name": "builderwars-starter",
    },
    cassette: {
      trace_id: `trace-${provider}-001`,
      procedure_name: "hold-the-draw-move-4",
      replay_mode: "strict",
      entries: [
        {
          step_id: "step-01",
          tool: "read_board_position",
          status: "ok",
          effect_class: "read_only",
          args: { move_number: 4, legal_moves: ["2", "3", "4", "5", "6", "8"] },
          output: { turn: "O", occupied: { a1: "X", b1: "O", b3: "X" } },
        },
        {
          step_id: "step-02",
          tool: "submit_legal_move",
          status: "ok",
          effect_class: "model_call",
          args: { candidate_move: "4" },
          output: { accepted: true, move: "4" },
        },
      ],
    },
    agentrail: null,
    ...overrides,
  };
}

test("public JSON Schema publishes Draft 2020-12 TraceForge & AgentRail Apache-2.0 contract", () => {
  const schemaPath = join(
    root,
    "public",
    "schemas",
    "traceforge-benchmark-receipt.v1.schema.json",
  );
  const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as Record<string, any>;
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.$id, TRACEFORGE_RECEIPT_SCHEMA_URL);
  assert.equal(schema.properties.schema.const, TRACEFORGE_RECEIPT_SCHEMA);
  assert.deepEqual(
    schema.properties.otel.properties["gen_ai.system"].enum,
    [...SUPPORTED_PROVIDERS],
  );
  assert.equal(
    schema.properties.cassette.properties.schema_version.const,
    TRACEFORGE_CASSETTE_SCHEMA,
  );
  assert.equal(
    schema.properties.interop.properties.traceforge.properties.repo_url.const,
    TRACEFORGE_REPO_URL,
  );
  assert.equal(
    schema.properties.interop.properties.traceforge.properties.license.const,
    "Apache-2.0",
  );
  assert.equal(
    schema.properties.interop.properties.agentrail.properties.repo_url.const,
    AGENTRAIL_REPO_URL,
  );
  assert.equal(
    schema.properties.interop.properties.agentrail.properties.license.const,
    "Apache-2.0",
  );
  assert.equal(schema.properties.attestation.properties.model_attested.const, false);
  assert.equal(schema.properties.attestation.properties.execution_attested.const, false);
  assert.equal(schema.properties.attestation.properties.billing_attested.const, false);
});

test("4-provider frontier parity (google, openai, anthropic, xai) plus open_weight round-trips cleanly", async () => {
  assert.deepEqual([...FRONTIER_PROVIDERS], ["google", "openai", "anthropic", "xai"]);

  const cases: ReadonlyArray<readonly [SupportedProvider, string, string]> = [
    ["google", "gemini", "gemini-2.5-pro"],
    ["openai", "gpt", "gpt-5"],
    ["anthropic", "claude", "claude-sonnet-4-5"],
    ["xai", "grok", "grok-4"],
    ["open_weight", "vllm", "qwen2.5-32b-instruct"],
  ];

  for (const [expectedProvider, alias, model] of cases) {
    assert.equal(normalizeFrontierProvider(alias), expectedProvider);
    const input = sampleInput(expectedProvider, model);
    input.otel["gen_ai.system"] = alias;
    const receipt = await createTraceForgeBenchmarkReceipt(input);

    assert.equal(receipt.schema, TRACEFORGE_RECEIPT_SCHEMA);
    assert.equal(receipt.otel["gen_ai.system"], expectedProvider);
    assert.equal(receipt.interop.traceforge.repo_url, TRACEFORGE_REPO_URL);
    assert.equal(receipt.interop.traceforge.license, "Apache-2.0");
    assert.equal(receipt.interop.agentrail.repo_url, AGENTRAIL_REPO_URL);
    assert.equal(receipt.interop.agentrail.license, "Apache-2.0");
    assert.equal(receipt.attestation.model_attested, false);

    const verified = await verifyTraceForgeBenchmarkReceipt(receipt);
    assert.equal(verified.valid, true);
    assert.equal(verified.provider, expectedProvider);
    assert.equal(verified.cassette_sha256, receipt.cassette.cassette_sha256);
    assert.equal(verified.receipt_sha256, receipt.receipt_sha256);

    // Canonical wire verification succeeds on canonical string
    const canonicalWire = canonicalTraceForgeJson(receipt);
    const wireVerified = await verifyTraceForgeBenchmarkReceipt(canonicalWire, {
      requireCanonicalJson: true,
    });
    assert.equal(wireVerified.receipt_sha256, receipt.receipt_sha256);

    // OTLP GenAI export carries standardized gen_ai.* attributes
    const otlp = await toOtelGenAiResourceSpans(receipt);
    assert.equal(otlp.schema_version, TRACEFORGE_OTEL_SCHEMA);
    const spans = otlp.resourceSpans[0]!.scopeSpans[0]!.spans;
    assert.equal(spans.length, 3); // 1 root span + 2 cassette step spans
    const rootAttrs = new Map(spans[0]!.attributes.map((a) => [a.key, a.value]));
    assert.deepEqual(rootAttrs.get("gen_ai.system"), { stringValue: expectedProvider });
    assert.deepEqual(rootAttrs.get("gen_ai.request.model"), { stringValue: model });
    assert.deepEqual(rootAttrs.get("traceforge.cassette_sha256"), {
      stringValue: receipt.cassette.cassette_sha256,
    });
  }
});

test("tamper detection rejects modified SHA-256 cassette, entry, and envelope digests fail-closed", async () => {
  const original = await createTraceForgeBenchmarkReceipt(sampleInput("google", "gemini-2.5-pro"));
  const flipHex = (hex: string) => (hex[0] === "0" ? "1" : "0") + hex.slice(1);

  // 1. Flip one nibble in cassette_sha256
  const badCassetteDigest = structuredClone(original);
  badCassetteDigest.cassette.cassette_sha256 = flipHex(badCassetteDigest.cassette.cassette_sha256);
  const res1 = await validateTraceForgeBenchmarkReceipt(badCassetteDigest);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => e.code === "CASSETTE_DIGEST_MISMATCH"));

  // 2. Flip one nibble in receipt_sha256
  const badReceiptDigest = structuredClone(original);
  badReceiptDigest.receipt_sha256 = flipHex(badReceiptDigest.receipt_sha256);
  await assert.rejects(
    verifyTraceForgeBenchmarkReceipt(badReceiptDigest),
    /RECEIPT_DIGEST_MISMATCH/,
  );

  // 3. Tamper step tool name & recompute ONLY receipt_sha256 (cassette + entry still fail)
  const tamperedTool = structuredClone(original);
  tamperedTool.cassette.entries[0]!.tool = "forged_tool";
  const { receipt_sha256: _r3, ...body3 } = tamperedTool;
  tamperedTool.receipt_sha256 = await computeReceiptDigest(body3);
  const res3 = await validateTraceForgeBenchmarkReceipt(tamperedTool);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => e.code === "CASSETTE_ENTRY_DIGEST_MISMATCH"));
  assert.ok(res3.errors.some((e) => e.code === "CASSETTE_DIGEST_MISMATCH"));

  // 4. Tamper step output_sha256 & recompute cassette_sha256 + receipt_sha256 without entry_sha256
  const tamperedOutput = structuredClone(original);
  tamperedOutput.cassette.entries[1]!.output_sha256 = flipHex(
    tamperedOutput.cassette.entries[1]!.output_sha256,
  );
  const { cassette_sha256: _c4, ...cBody4 } = tamperedOutput.cassette;
  tamperedOutput.cassette.cassette_sha256 = await computeCassetteDigest(cBody4);
  const { receipt_sha256: _r4, ...body4 } = tamperedOutput;
  tamperedOutput.receipt_sha256 = await computeReceiptDigest(body4);
  const res4 = await validateTraceForgeBenchmarkReceipt(tamperedOutput);
  assert.equal(res4.ok, false);
  assert.ok(res4.errors.some((e) => e.code === "CASSETTE_ENTRY_DIGEST_MISMATCH"));

  // 5. Tamper benchmark metric_value after digesting
  const tamperedMetric = structuredClone(original);
  tamperedMetric.benchmark.metric_value = 999;
  const res5 = await validateTraceForgeBenchmarkReceipt(tamperedMetric);
  assert.equal(res5.ok, false);
  assert.ok(res5.errors.some((e) => e.code === "RECEIPT_DIGEST_MISMATCH"));

  // 6. Verify entry digest formula matches TraceForge forensics.mjs contract
  const entry = original.cassette.entries[0]!;
  assert.equal(
    entry.entry_sha256,
    await computeCassetteEntryDigest({
      tool: entry.tool,
      args_sha256: entry.args_sha256,
      output_sha256: entry.output_sha256,
      status: entry.status,
    }),
  );
});

test("AgentRail RFC 6962 Merkle inclusion proofs verify across single and multi-leaf trees and reject tampering", async () => {
  // Single-leaf tree
  const singleProof = await createRfc6962MerkleProof("ar-rcpt-single", ['{"move":"4"}'], 0);
  assert.equal(singleProof.schema_version, AGENTRAIL_MERKLE_SCHEMA);
  assert.equal(singleProof.tree_size, 1);
  assert.equal(singleProof.leaf_hash, singleProof.merkle_root);
  assert.deepEqual(singleProof.audit_path, []);
  assert.equal(await verifyRfc6962InclusionProof(singleProof), true);

  // Multi-leaf tree (5 leaves — exercises non-power-of-two RFC 6962 right-edge splitting)
  const leaves = ["leaf-0", "leaf-1", "leaf-2", "leaf-3", "leaf-4"];
  for (let idx = 0; idx < leaves.length; idx++) {
    const proof = await createRfc6962MerkleProof(`ar-rcpt-leaf-${idx}`, leaves, idx);
    assert.equal(await verifyRfc6962InclusionProof(proof), true);

    const receipt = await createTraceForgeBenchmarkReceipt(
      sampleInput("anthropic", "claude-sonnet-4-5", { agentrail: proof }),
    );
    const verified = await verifyTraceForgeBenchmarkReceipt(receipt);
    assert.equal(verified.merkle_verified, true);
  }

  // Tampered merkle_root fails closed even if outer receipt_sha256 is recomputed
  const validProof = await createRfc6962MerkleProof("ar-rcpt-tamper", leaves, 2);
  const tamperedProof = {
    ...validProof,
    merkle_root: (validProof.merkle_root[0] === "0" ? "1" : "0") + validProof.merkle_root.slice(1),
  };
  assert.equal(await verifyRfc6962InclusionProof(tamperedProof), false);

  const validReceipt = await createTraceForgeBenchmarkReceipt(
    sampleInput("openai", "gpt-5", { agentrail: validProof }),
  );
  const forged = structuredClone(validReceipt);
  forged.agentrail!.merkle_root = tamperedProof.merkle_root;
  const { receipt_sha256: _r, ...forgedBody } = forged;
  forged.receipt_sha256 = await computeReceiptDigest(forgedBody);
  const result = await validateTraceForgeBenchmarkReceipt(forged);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.code === "MERKLE_PROOF_INVALID"));
});

test("fail-closed guardrails reject secret leaks, private paths, forged attestations, and duplicate keys", async () => {
  // Secret leak in receipt_id / benchmark / model fails closed
  const syntheticApiKey = ["sk", "proj", "syntheticfixture1234567890"].join("-");
  await assert.rejects(
    createTraceForgeBenchmarkReceipt(
      sampleInput("openai", syntheticApiKey),
    ),
    /SECRET_MATERIAL_DETECTED/,
  );

  // Private filesystem path rejected fail-closed
  await assert.rejects(
    createTraceForgeBenchmarkReceipt(
      sampleInput("open_weight", "C:\\Users\\private\\qwen.gguf"),
    ),
    /PRIVATE_PATH_DETECTED|INVALID_MODEL_ID/,
  );

  // Forged attestation (model_attested: true) rejected even with valid SHA-256
  const base = await createTraceForgeBenchmarkReceipt(sampleInput("xai", "grok-4"));
  const forgedAttestation = structuredClone(base) as any;
  forgedAttestation.attestation.model_attested = true;
  const { receipt_sha256: _ra, ...bodyA } = forgedAttestation;
  forgedAttestation.receipt_sha256 = await computeReceiptDigest(bodyA);
  const resA = await validateTraceForgeBenchmarkReceipt(forgedAttestation);
  assert.equal(resA.ok, false);
  assert.ok(resA.errors.some((e) => e.code === "INVALID_ATTESTATION_BOUNDARY"));

  // Duplicate JSON key smuggling rejected fail-closed
  const wire = canonicalTraceForgeJson(base);
  const duplicated = wire.replace('"schema":', '"schema":"evil","schema":');
  const resDup = await validateTraceForgeBenchmarkReceipt(duplicated);
  assert.equal(resDup.ok, false);
  assert.ok(resDup.errors.some((e) => e.code === "DUPLICATE_JSON_KEY"));

  // Non-canonical whitespace rejected when requireCanonicalJson=true
  const pretty = JSON.stringify(base, null, 2);
  const resPrettyStrict = await validateTraceForgeBenchmarkReceipt(pretty, {
    requireCanonicalJson: true,
  });
  assert.equal(resPrettyStrict.ok, false);
  assert.ok(resPrettyStrict.errors.some((e) => e.code === "NON_CANONICAL_JSON"));

  // Pretty-printed JSON accepted by default when digests match
  const resPrettyDefault = await validateTraceForgeBenchmarkReceipt(pretty);
  assert.equal(resPrettyDefault.ok, true);
});
