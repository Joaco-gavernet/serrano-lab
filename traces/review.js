import { readFileSync } from 'node:fs';
import { destinations, guidanceExample } from './case-index.js';

// The only live data in the page are verified links. Exported service
// metadata and credentials do not belong in the offline report.
export function reviewPage(turns, links, totals) {
  const records = turns.map(({ record, sha }) => ({ ...record, sha, urls: destinations(record, links) }));
  const path = guidanceExample(records).map(([step, r]) => [r.id, step]);
  const payload = JSON.stringify({ records, path, totals }).replaceAll('<', '\\u003c');
  const template = readFileSync(new URL('review.html', import.meta.url), 'utf8');
  return template.replace('__REVIEW_DATA__', () => payload);
}
