// The build report: what was published, left out or needs attention. Written to the GitHub
// step summary (full) and to public/build-report.json (without the titles under review).
import fs from 'node:fs/promises';
import path from 'node:path';
import { ROOT, FIXTURE } from './client.mjs';

const REPORT_JSON = path.join(ROOT, 'public/build-report.json');

const report = {
  startedAt: new Date().toISOString(),
  source: FIXTURE ? 'fixture' : 'notion',
  counts: {},
  skipped: [],
  warnings: [],
  underReview: [],
  pdfSkipped: [],
};

export const warn = (message) => report.warnings.push(message);
/** Leaves an entry out of the website and names it in the report. Returns nothing, so readers can `return skip(...)`. */
export function skip(kind, title, notionId, reasons) {
  report.skipped.push({ kind, title: title || '(untitled)', notionId, reasons });
}
export const noteUnderReview = (title, slug, progress) => report.underReview.push({ title, slug, progress });
export const notePdfSkipped = (title, progress) => report.pdfSkipped.push({ title, progress });

/** Finishes the report and writes both versions; returns the finishing time. */
export async function writeReport({ concepts, hubs, contributors }) {
  report.counts = {
    concepts: concepts.length,
    hubs: hubs.length,
    contributors: contributors.length,
    underReview: report.underReview.length,
    skipped: report.skipped.length,
    warnings: report.warnings.length,
  };
  report.finishedAt = new Date().toISOString();
  const { underReview, pdfSkipped, ...publicReport } = report;
  await fs.writeFile(REPORT_JSON, JSON.stringify(publicReport, null, 2));
  await summary(summaryText());
}

function section(title, intro, items) {
  if (!items.length) return [];
  return [`### ${title}`, '', ...(intro ? [intro, ''] : []), ...items.map((i) => `- ${i}`), ''];
}

function summaryText() {
  const { counts } = report;
  return [
    '## Build report',
    '',
    `Published: ${counts.concepts} concepts (${counts.underReview} under review), ${counts.hubs} hubs, ${counts.contributors} contributors.`,
    '',
    ...section('Live but under review (not approved by the contributor yet)',
      'Reachable only by their address, hidden from lists, search and search engines.',
      report.underReview.map((c) => `**${c.title}**: /concepts/${c.slug}/ (Progress: ${c.progress})`)),
    ...section('PDF not built: Progress set, but not approved by the contributor', null,
      report.pdfSkipped.map((c) => `**${c.title}** (Progress: ${c.progress}). Tick "Approved by contributor" first.`)),
    ...section('Left out (fix in Notion, then rebuild)', null,
      report.skipped.map((s) => `**${s.kind} "${s.title}"**: missing or invalid: ${s.reasons.join('; ')}`)),
    ...section('Warnings', null, report.warnings),
  ].join('\n');
}

async function summary(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n');
}

/** A stopped build: say why, and that the previous website stays online. */
export async function reportStopped(error) {
  console.error(`\nBUILD STOPPED: ${error.message}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,
      `## Build stopped\n\n${error.message}\n\nThe previous version of the website stays online.\n`);
  }
}
