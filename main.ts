import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runResearch } from './src/engine.mjs';
import { boardBytes, buildBoard, buildDashboardData, dashboardBytes } from './src/board.mjs';
import { auditSnapshotCoverage } from './src/snapshot-audit.mjs';
import { farmAudits } from './src/farm-audit.mjs';
import { discoveryAudits } from './src/discovery.mjs';

const repoRoot = dirname(fileURLToPath(import.meta.url));

function argument(names, fallback) {
  for (const name of names) {
    const index = process.argv.indexOf('--' + name);
    if (index < 0) continue;
    if (index + 1 >= process.argv.length || process.argv[index + 1].startsWith('--')) {
      throw new Error('missing value for --' + name);
    }
    return process.argv[index + 1];
  }
  return fallback;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function usage() {
  process.stdout.write('TokenScope offline research and board generator\n');
  process.stdout.write('Usage: node main.ts [--input <snapshot.json|directory>] [--output <directory>]\n');
  process.stdout.write('Aliases: --snapshot <file> and --out-dir <directory>.\n');
  process.stdout.write('Defaults: --input /input --output /output (MAKEFUN_OUTPUT_DIR can set output locally).\n');
  process.stdout.write('Writes board.json, dashboard data, dashboard assets, screenshots, dossier and reproducible research artifacts offline.\n');
}

if (process.argv.includes('--help')) {
  usage();
} else {
  try {
    const inputArg = argument(['input', 'snapshot'], '/input');
    const inputPath = resolve(inputArg.toLowerCase().endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json'));
    const outputDir = resolve(argument(['output', 'out-dir'], process.env.MAKEFUN_OUTPUT_DIR ?? '/output'));
    const policy = readJson(join(repoRoot, 'data', 'selection-policy.json'));
    const researchData = readJson(join(repoRoot, 'data', 'protocol-research.json'));
    const discovery = readJson(join(repoRoot, 'data', 'protocol-discovery.json'));
    const snapshot = readJson(inputPath);
    const newSlugs = Object.keys(discovery.reviews).filter((slug) => discovery.reviews[slug].decision === 'accepted');
    const result = runResearch(inputPath, outputDir, [...(policy.promoted_ambiguous_outsiders ?? []).map((row) => row.slug), ...newSlugs]);
    if (result.intelligence.snapshot.sha256.toLowerCase() !== discovery.snapshot_sha256) throw new Error('discovery evidence applies only to the pinned Kit snapshot');
    const board = buildBoard(snapshot, result.intelligence, result.candidateReview, policy, researchData, discovery);
    const audit = auditSnapshotCoverage(snapshot, result.intelligence.snapshot.sha256, board, result.candidateReview, discovery);
    const dashboardData = buildDashboardData(snapshot, result.intelligence, board, researchData, policy);
    dashboardData.audit = audit;
    dashboardData.valuation.parameters = result.intelligence.model.parameters;
    dashboardData.valuation.metrics = {
      loo: result.validation.leave_one_out.metrics.robust_log_linear_ridge,
      category_holdout: result.validation.leave_category_out.group_metrics.robust_log_linear_ridge,
    };
    const discoveredBySlug = new Map(board.selection.discoveredRows.map((row) => [row.slug, row]));
    const promotedSlugs = new Set([...board.selection.promotedRows.map((row) => row.slug), ...discoveredBySlug.keys()]);
    const ambiguousRows = result.candidateReview.rows.filter((row) =>
      (row.decision === 'ambiguous_watchlist_omission' || row.decision === 'ambiguous_name_family') && !promotedSlugs.has(row.slug));
    const selectionReview = {
      schema: 'tokenscope/selection-review/v1',
      snapshot_sha256: result.intelligence.snapshot.sha256,
      mandatory_watchlist_count: snapshot.watchlist.length,
      outsider_core_reviewed: board.selection.outsiderCoreCount,
      outsider_excluded_by_policy: policy.exclusions.filter(({ slug }) => !discoveredBySlug.has(slug)).length,
      outsider_eligible_after_policy: board.selection.eligibleOutsiderCount + discoveredBySlug.size,
      outsider_selected: board.rows.length - snapshot.watchlist.length,
      stage7c_discovered_outsiders: board.selection.discoveredRows,
      outsider_reserve: board.selection.selectionRows.filter((row) => row.decision === 'eligible_reserve_by_value_cutoff').length,
      ambiguous_stage2_rows_held: ambiguousRows.length,
      ambiguous_stage2_rows: ambiguousRows.map((row) => ({ slug: row.slug, name: row.name, decision: row.decision, reason_codes: row.reason_codes })),
      promoted_ambiguous_outsiders: board.selection.promotedRows,
      outsider_decisions: board.selection.selectionRows.map((row) =>
        discoveredBySlug.has(row.slug) ? { ...row, ...discoveredBySlug.get(row.slug) } : row),
    };
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(join(outputDir, 'board.json'), boardBytes(board.rows));
    writeFileSync(join(outputDir, 'snapshot-audit.json'), JSON.stringify(audit, null, 2) + '\n');
    for (const [name, evidence] of Object.entries(farmAudits(board, snapshot, result.intelligence.snapshot.sha256))) {
      writeFileSync(join(outputDir, name + '.json'), JSON.stringify(evidence, null, 2) + '\n');
    }
    for (const [name, evidence] of Object.entries(discoveryAudits(snapshot, audit, board.selection, board.rows, discovery))) {
      writeFileSync(join(outputDir, name + '.json'), JSON.stringify(evidence, null, 2) + '\n');
    }
    writeFileSync(join(outputDir, 'dashboard-data.json'), dashboardBytes(dashboardData));
    cpSync(join(repoRoot, 'dashboard'), join(outputDir, 'dashboard'), { recursive: true });
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
    writeFileSync(join(outputDir, 'data.js'), `window.TOKENSCOPE_DATA=${JSON.stringify(dashboardData)};\n`, 'utf8');
    // Keep the large data payload after UI source files in the dossier's alphabetical text budget.
    writeFileSync(join(outputDir, 'dashboard', 'z-data.js'), `window.TOKENSCOPE_DATA=${JSON.stringify(dashboardData)};\n`, 'utf8');
    const { buildDossier } = await import('./vendor/makefun-board.ts');
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, { text_max_bytes: 65536, screenshots: { max: 4, max_bytes: 524288 }, dashboard: { max_files: 400, max_bytes: 4194304 } }));
    writeFileSync(join(outputDir, 'candidate-selection.json'), JSON.stringify(selectionReview, null, 2) + '\n', 'utf8');
    process.stdout.write(JSON.stringify({
      snapshot_as_of: snapshot.as_of,
      snapshot_sha256: result.intelligence.snapshot.sha256,
      rows: board.rows.length,
      watchlist: snapshot.watchlist.length,
      outsider_core_reviewed: board.selection.outsiderCoreCount,
      outsider_selected: board.rows.length - snapshot.watchlist.length,
      selected_model: result.intelligence.model.selected_model,
      top10: board.rows.slice(0, 10).map((row) => ({ rank: row.rank, slug: row.slug, name: row.name, implied_value_usd: row.implied_value_usd })),
      output_dir: outputDir,
    }, null, 2) + '\n');
  } catch (error) {
    process.stderr.write('TokenScope error: ' + (error && error.message ? error.message : String(error)) + '\n');
    process.exitCode = 1;
  }
}
