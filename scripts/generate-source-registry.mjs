import { readFileSync, writeFileSync } from 'node:fs';

const boardPath = process.argv[2];
const sidecarPath = process.argv[3];
const researchPath = process.argv[4];
const outputPath = process.argv[5];
const policyPath = process.argv[6];
const exclusionEvidencePath = process.argv[7];
if (!boardPath || !sidecarPath || !researchPath || !outputPath || !policyPath || !exclusionEvidencePath) {
  throw new Error('usage: node scripts/generate-source-registry.mjs <board.json> <dashboard-data.json> <protocol-research.json> <output.md> <selection-policy.json> <exclusion-evidence.json>');
}
const board = JSON.parse(readFileSync(boardPath, 'utf8')).rows;
const sidecar = JSON.parse(readFileSync(sidecarPath, 'utf8'));
const profiles = JSON.parse(readFileSync(researchPath, 'utf8')).protocols;
const policy = JSON.parse(readFileSync(policyPath, 'utf8'));
const exclusionEvidence = JSON.parse(readFileSync(exclusionEvidencePath, 'utf8')).protocols;
const lines = [
  '# Protocol source registry - Stage 3A',
  '',
  'Generated from the board and evidence sidecar for the 2026-11-14 snapshot. Sources were reviewed on 2026-12-01. Post-snapshot references support identity, product and farm research only; none is used for valuation or rank.',
  '',
  `Board rows: ${board.length}. Rows with at least one source: ${board.filter((row) => profiles[row.slug]?.sources?.length).length}. Rows without a verified source: ${board.filter((row) => !profiles[row.slug]?.sources?.length).map((row) => row.slug).join(', ')}.`,
  '',
  'A/B/C describes evidence completeness, not token-launch likelihood or investment quality.',
];
for (const row of board) {
  const profile = profiles[row.slug] ?? {};
  const evidence = sidecar.rows.find((item) => item.slug === row.slug)?.evidence ?? {};
  lines.push(
    '',
    `## ${String(row.rank).padStart(3, '0')} - ${row.slug}`,
    '',
    `- Identity: ${profile.identity_status ?? evidence.protocol_identity ?? 'unverified'}`,
    `- Verification: ${profile.verification_status ?? 'unverified'}; quality ${profile.evidence_quality ?? 'C'}; reviewed ${profile.verification_date ?? evidence.verification_date ?? 'not dated'}`,
    `- Token metadata: ${profile.token_status ?? evidence.token_metadata_status ?? 'snapshot fields null; current status unverified'}`,
    `- Farm-plan status: ${profile.farm_plan_status ?? evidence.farm_plan_status ?? 'research only'}`,
    '- Sources:',
  );
  if (profile.sources?.length) {
    for (const source of profile.sources) lines.push(`  - <${source}>`);
  } else {
    lines.push('  - No first-party reference confirmed for the exact snapshot slug.');
  }
  if (profile.limitations?.length) lines.push(`- Limitations: ${profile.limitations.join(' ')}`);
}
const statusCounts = Object.values(exclusionEvidence).reduce((counts, item) => {
  counts[item.status] = (counts[item.status] ?? 0) + 1;
  return counts;
}, {});
lines.push('', '## Excluded outsider review', '', `Reviewed exclusions: ${policy.exclusions.length}. Status counts: ${Object.entries(statusCounts).map(([status, count]) => `${status} ${count}`).join(', ')}.`, '', 'An unverified status is a recorded evidence gap; the row is not represented as verified tokenless. Sources are first-party references only.');
for (const row of policy.exclusions) {
  const evidence = exclusionEvidence[row.slug] ?? { status: 'unverified', sources: [], note: 'No evidence record is available; exact identity and product remain unresolved.' };
  lines.push('', `### ${row.slug}`, '', `- Selection reason: ${row.reason}`, `- Verification status: ${evidence.status}`, `- Evidence: ${evidence.note}`, '- First-party sources:');
  if (evidence.sources?.length) {
    for (const source of evidence.sources) lines.push(`  - <${source}>`);
  } else {
    lines.push('  - No first-party source verified for the exact snapshot row.');
  }
}
writeFileSync(outputPath, `${lines.join('\n')}\n`, 'utf8');
process.stdout.write(`source registry board_rows=${board.length} excluded_rows=${policy.exclusions.length}\n`);
