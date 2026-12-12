// Read only PR metadata through gh. Never transfer a GitHub token to the VPS.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { features, repo, dataset, comparisons } from './scenarios.js';
import { turns, installation } from './records.js';
import revision from './probes/revision.json' with { type: 'json' };

const github = (path) =>
  JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + path], { encoding: 'utf8' }));
const prs = github('pulls?state=all&per_page=100');
const pulls = Object.entries(features).map(([feature, [number, sha]]) => {
  const p = prs.find((pr) => pr.number === number);
  assert.equal(p.head.sha, sha);
  assert.equal(p.head.ref, 'codex/' + feature);
  assert.equal(p.head.repo.full_name, repo);
  const { title, body, state, html_url, merged_at, closed_at, updated_at } = p;
  const { ref, sha: baseSha } = p.base;
  const files = github('pulls/' + number + '/files?per_page=100').map(
    ({ filename, status, additions, deletions }) => ({ filename, status, additions, deletions }),
  );
  return {
    number,
    title,
    body,
    state,
    html_url,
    merged_at,
    closed_at,
    updated_at,
    files,
    head: { ref: p.head.ref, sha, repo: { full_name: repo } },
    base: { ref, sha: baseSha },
  };
});
const sample = {
  repo,
  dataset,
  pulls,
  installation: installation.id,
  comparisons,
  guide: revision,
  checks: turns.map((t) => [t.record.id, t.sha]),
};
const source = readFileSync(new URL('index-on-vps.mjs', import.meta.url), 'utf8');
const result = execFileSync(
  'ssh',
  ['-T', 'server-83', 'docker exec -i thought-api-1 node --input-type=module'],
  { input: 'const sample=' + JSON.stringify(sample) + ';\n' + source, encoding: 'utf8' },
);
console.log(result);
