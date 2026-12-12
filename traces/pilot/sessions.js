import { attempts, instruction } from './evaluate.js';
import scores from './results.json' with { type: 'json' };
import { turn, cmd } from '../shopper.js';

const batch = 'sol-04';
const feature = 'sol-guidance';
export const pilotFeature = { [feature]: [20, '90ef70f0ae850fcb08fa1079080d543b1b9abbdd'] };
const base = Date.parse('2026-12-12T14:00:00Z') / 1000;
export function pilotSessions(session, sol) {
  const children = attempts.map(({ task, side, number, path, run, source, prompt, answer }, index) => {
    const score = scores[index];
    const passed = score.failed.length === 0;
    const row = turn(
      feature,
      prompt.source,
      'evaluate',
      prompt.prompt + '\n\n' + instruction,
      answer,
      cmd(
        'node traces/pilot/evaluate.js',
        'Answer ' + number + ' · ' + score.passed + ' of ' + score.total + ' held-out checks passed.',
        !passed,
      ),
    );
    if (side === 'with') row.advice = prompt.guidance;
    row.status = passed ? 'verified' : 'failed';
    row.origin = 'agent-trial';
    return session('sol-' + number + '-' + task + '-' + side, (source.startedAt - base) / 60, sol, [row], {
      batch,
      id: source.id,
      actual: [source.turn],
      replay: {
        task,
        side,
        run,
        passed,
        file: 'traces/pilot/' + path,
        experiment: 'sol-pilot',
        number,
        hiddenPassed: score.passed,
        hiddenTotal: score.total,
        agentMs: source.durationMs,
        requestHash: source.requestHash,
        answerHash: source.answerHash,
        ...(side === 'with' ? { insight: prompt.insight } : {}),
      },
    });
  });
  const rounds = [...Map.groupBy(attempts, (t) => t.wave)].map(([wave, group]) => {
    const row = turn(
      feature,
      'sol-pilot',
      'coordinate',
      'Serrano · Run wave ' +
        wave +
        ' of the paired Sol pilot. Use fresh sessions and preserve each first answer.',
      'Three first answers saved for separate evaluation. No tests or other sessions were available to these agents.',
      ...group.map((a) => ({
        name: 'spawn_agent',
        input: a.task + ' · ' + a.side + ' guidance · pair ' + a.run,
        output: a.source.id,
        child: a.source.id,
        error: false,
      })),
      ...group.map((a) => ({
        name: 'wait_agent',
        input: a.source.id,
        output: 'Saved ' + a.path + ' · ' + a.source.durationMs + ' ms',
        child: a.source.id,
        error: false,
      })),
    );
    // The third and fourth waves overlap. Give the summary calls distinct
    // windows on the synthetic lead timeline. The agents use their actual start.
    row.minute = (group[0].source.startedAt - base - (wave === 3 ? 6 : 1)) / 60;
    row.origin = 'development-summary';
    return row;
  });
  rounds.push({
    ...turn(
      feature,
      'sol-pilot',
      'evaluate',
      'Do these three tasks distinguish the replies that received a Thought insight?',
      'All twelve first answers passed. Six pairs tied. The observed difference was zero on these tasks. The sample is too small to infer a general effect.',
      cmd(
        'node traces/pilot/evaluate.js',
        '144 of 144 checks passed across 12 sessions. Six ties, zero wins and zero losses.',
      ),
    ),
    minute: 380.35,
    origin: 'development-summary',
  });
  return [
    session('lead', rounds[0].minute, 'gpt-6.3-astra', rounds, { batch, offset: 5, actual: [] }),
    ...children,
  ];
}
