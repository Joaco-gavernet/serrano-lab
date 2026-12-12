import { turn, cmd } from '../shopper.js';
import { attempts } from './evaluate.js';
import scores from './results.json' with { type: 'json' };
import plan from './plan.json' with { type: 'json' };

const base = Date.parse('2026-12-12T14:00:00Z') / 1000;
const feature = 'test-inputs';
export const probeFeature = { [feature]: [28, '19eb4a1603d3f4a520bd5c2f8428ac465d1505fd'] };

export function probeSession(session, sol, example) {
  const { task, tip, number, source, reply, file, side, score, guide, feature, batch, run } = example;
  const passed = score.found === score.total;
  const result = score.tests
    .map((t, i) => i + 1 + ' · ' + (t.differences.map((d) => d.name).join(', ') || 'no difference'))
    .join('\n');
  const summary =
    score.found +
    ' of ' +
    score.total +
    ' distinct faults detected.' +
    (passed ? '' : ' Missed ' + score.missed.join(', ') + '.');
  const row = turn(
    feature,
    'probe-' + task,
    'evaluate',
    plan.tasks[task].prompt + '\n\n' + plan.instruction,
    reply,
    cmd(
      'node traces/probes/evaluate.js' + (tip === 'revised' ? ' --follow-up' : '') + ' · ' + file,
      result + '\n' + summary,
      !passed,
    ),
  );
  if (!passed) row.failureScope = 'coverage';
  if (side === 'with') row.advice = guide.text;
  row.status = passed ? 'verified' : 'failed';
  row.origin = 'agent-probe';
  row.testedRevision = plan.revision;
  return session(
    'probe-' + number + '-' + task + '-' + tip + '-' + side,
    (source.startedAt - base) / 60,
    sol,
    [row],
    {
      id: source.id,
      actual: [source.turn],
      batch,
      replay: {
        task: task + '-' + tip,
        side,
        run,
        passed,
        file: 'traces/probes/' + file,
        experiment: 'probe-' + tip,
        number,
        topic: tip,
        hiddenPassed: score.found,
        hiddenTotal: score.total,
        missed: score.missed,
        agentMs: source.durationMs,
        requestHash: source.requestHash,
        answerHash: source.answerHash,
        ...(side === 'with' ? { insight: guide.id } : {}),
      },
    },
  );
}

export function dispatch(feature, wave, group) {
  const row = turn(
    feature,
    'probe-selection',
    'coordinate',
    'Serrano · Dispatch test selection group ' +
      wave +
      '. Preserve each first response for the registered evaluation.',
    'Saved ' +
      group.length +
      ' responses from fresh Sol low sessions. Each reply contains five proposed inputs.',
    ...group.map((a) => ({
      name: 'spawn_agent',
      input: a.task + ' · ' + a.tip + ' · ' + a.side + ' guidance',
      output: a.source.id,
      child: a.source.id,
      error: false,
    })),
    ...group.map((a) => ({
      name: 'wait_agent',
      input: a.source.id,
      output: 'Saved ' + a.file + ' · ' + a.source.durationMs + ' ms',
      child: a.source.id,
      error: false,
    })),
  );
  return { ...row, minute: (group[0].source.startedAt - base - 1) / 60, origin: 'development-summary' };
}

export function probeSessions(session, sol) {
  const batch = 'probes-06';
  const children = attempts.map((a, i) =>
    probeSession(session, sol, {
      ...a,
      feature,
      batch,
      run: 1,
      score: scores[i],
      guide: plan.tasks[a.task][a.tip],
    }),
  );
  const rounds = [...Map.groupBy(attempts, (a) => a.wave)].map(([wave, group]) =>
    dispatch(feature, wave, group),
  );
  rounds.push({
    ...turn(
      feature,
      'probe-selection',
      'evaluate',
      'How many known faults did the proposed inputs reveal? Compare the task with the direct tip and with a related tip.',
      'Direct tips gave one extra detection in the spelling task. The other five pairs tied. Eight first responses covered all four faults. The small sample cannot establish a general effect.',
      cmd(
        'node traces/probes/evaluate.js',
        'All 60 proposed inputs had the required format. Direct pairs: 10 vs 11 detections. Related pairs: 10 vs 10.',
      ),
    ),
    origin: 'development-summary',
    minute: 421.25,
  });
  return [
    session('lead', rounds[0].minute, 'gpt-6.3-astra', rounds, { batch, offset: 12, actual: [] }),
    ...children,
    session(
      'probe-review',
      421.65,
      sol,
      [
        turn(
          feature,
          'probe-spelling',
          'diagnose',
          'Serrano · Which spelling error did the direct tip expose?',
          'Granloa 500 g is close to two 500 g products. The first-match copy suggests one. The shop withholds the correction.',
          cmd(
            'Compare answers 02 and 06',
            'Both detected a dropped weight and a transposition. Only 06 also caught the ambiguity.',
          ),
        ),
        {
          ...turn(
            feature,
            'plural-swap',
            'diagnose',
            'Which underlying change escaped all four spelling sessions?',
            'None of the proposed searches put a typo inside the plural word castañas. The independent catalog sweep found six such cases.',
            cmd(
              'Compare spelling coverage with the 269 product queries',
              'The plural fault escaped all four spelling proposals.',
              true,
            ),
          ),
          failureScope: 'coverage',
          status: 'failed',
        },
        turn(
          feature,
          'plural-swap',
          'repair',
          'Turn the missed case into a reusable search test example.',
          'The search guide now includes a swap inside a plural, an exact package and an ambiguous selection. Two follow-up pairs are registered separately.',
          cmd(
            'Review docs/SEARCH.md and traces/probes/revision.json',
            'Guidance and schedule fixed in the private repository.',
          ),
        ),
      ],
      { batch },
    ),
  ];
}
