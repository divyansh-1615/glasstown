import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialWorld, runSimulation, stepWorld } from './engine.js';
import { computeStepRewards, runNightlySelfTraining } from './rlvr.js';
import { applyValidatedToolCall } from './tools.js';

test('initial world has 10 neutral-named Daylight employees', () => {
  const world = createInitialWorld(42);
  assert.equal(world.employees.length, 10);
  const names = world.employees.map((e) => e.name);
  assert.deepEqual(names, [
    'Alex',
    'Claire',
    'Julian',
    'Sam',
    'Nora',
    'Maya',
    'Tessa',
    'Daniel',
    'Leo',
    'Ben',
  ]);
  assert.equal(world.phase, 'morning');
  assert.equal(world.simTimeMinutes, 360);
});

test('simulation is 100% deterministic for a given seed', () => {
  const runA = runSimulation(createInitialWorld(1234), 200);
  const runB = runSimulation(createInitialWorld(1234), 200);

  assert.deepEqual(runA.state, runB.state);
  assert.deepEqual(runA.events, runB.events);
});

test('100 simulated days (9600 ticks) keep all stats and trust bounded 0..100', () => {
  const result = runSimulation(createInitialWorld(99), 9600);
  assert.equal(result.state.day, 101);
  for (const emp of result.state.employees) {
    for (const [k, v] of Object.entries(emp.stats)) {
      assert.ok(v >= 0 && v <= 100, `${emp.name}.${k}=${v} out of bounds`);
    }
    for (const [otherId, t] of Object.entries(emp.trust)) {
      assert.ok(t >= 0 && t <= 100, `${emp.name}.trust[${otherId}]=${t} out of bounds`);
    }
  }
  assert.ok(result.events.length > 50, 'expected meaningful event log entries');
});

test('heavy storm penalizes Greenview commuters more than Crestwood execs', () => {
  const world = createInitialWorld(7);
  world.weather = 'heavy_storm';
  world.weatherTicksRemaining = 10;
  world.simTimeMinutes = 465; // 7:45 AM commute tick
  const danielBefore = world.employees.find((e) => e.id === 'daniel')!.stats.stress;
  const alexBefore = world.employees.find((e) => e.id === 'alex')!.stats.stress;

  const { state } = stepWorld(world, 15);
  const danielAfter = state.employees.find((e) => e.id === 'daniel')!.stats.stress;
  const alexAfter = state.employees.find((e) => e.id === 'alex')!.stats.stress;

  assert.ok(
    danielAfter - danielBefore > alexAfter - alexBefore,
    'Greenview walker should gain more storm stress than Crestwood exec',
  );
});

test('RLVR verifiers and nightly self-training produce bounded 0..1 rewards and playbooks', () => {
  const before = createInitialWorld(42);
  const res = stepWorld(before, 15);
  const records = computeStepRewards(before, res.state, res.events);
  assert.equal(records.length, 10);
  for (const r of records) {
    assert.ok(r.workReward >= 0 && r.workReward <= 1);
    assert.ok(r.emotionReward >= 0 && r.emotionReward <= 1);
    assert.ok(r.totalReward >= 0 && r.totalReward <= 1);
  }
  const playbooks = runNightlySelfTraining(res.state, records);
  assert.equal(playbooks.length, 10);
  assert.ok(playbooks[0].ruleText.length > 10);
});

test('civilizational economy, proposals, voting, and coalitions apply to WorldState', () => {
  const world = createInitialWorld(42);
  assert.ok(world.economy.wealthGap > 0);
  const nora = world.employees.find((e) => e.id === 'nora')!;
  const propRes = applyValidatedToolCall(
    world,
    nora,
    {
      name: 'propose_policy',
      args: { title: 'Greenview Wage Hike', rule_type: 'wage_hike', rule_value: 15 },
    },
    0,
  );
  assert.equal(propRes.accepted, true);
  assert.equal(world.proposals.length, 1);

  const propId = world.proposals[0].id;
  for (const id of ['maya', 'tessa', 'daniel']) {
    const voter = world.employees.find((e) => e.id === id)!;
    const voteRes = applyValidatedToolCall(
      world,
      voter,
      { name: 'vote_on_policy', args: { proposal_id: propId, vote: 'for', reason: 'Fair pay' } },
      1,
    );
    assert.equal(voteRes.accepted, true);
  }
  assert.equal(world.proposals[0].status, 'passed');
  assert.ok(world.activePolicies.includes('wage_hike'));

  const facRes = applyValidatedToolCall(
    world,
    nora,
    {
      name: 'form_or_join_coalition',
      args: { faction_name: 'Greenview Guild', goal: 'Protect engineers from crunch' },
    },
    2,
  );
  assert.equal(facRes.accepted, true);
  assert.equal(world.factions.length, 1);
});

test('living Constitution, amendments, cultural memes, and social profiles evolve together', () => {
  const world = createInitialWorld(42);
  assert.equal(world.constitution.length, 3);
  assert.equal(world.culturalMemes.length, 3);
  assert.equal(world.socialProfiles.length, 90);

  const nora = world.employees.find((e) => e.id === 'nora')!;
  const amdRes = applyValidatedToolCall(
    world,
    nora,
    {
      name: 'propose_amendment',
      args: {
        rule_key: 'tax_rate',
        proposed_text: '10% of daily wages go to the Town Fund.',
        proposed_value: 0.1,
      },
    },
    0,
  );
  assert.equal(amdRes.accepted, true);
  const amdId = world.amendments[0].id;

  for (const id of ['maya', 'tessa', 'sam']) {
    const voter = world.employees.find((e) => e.id === id)!;
    applyValidatedToolCall(
      world,
      voter,
      { name: 'cast_vote', args: { amendment_id: amdId, vote: 'for', reason: 'Lower taxes' } },
      1,
    );
  }
  assert.equal(world.amendments[0].status, 'passed');
  const taxLaw = world.constitution.find((l) => l.ruleKey === 'tax_rate')!;
  assert.equal(taxLaw.numericValue, 0.1);
});

test('Voyager perform_action, romance, and procreate spawn Gen 2 child with inherited skills', () => {
  const world = createInitialWorld(42);
  const alex = world.employees.find((e) => e.id === 'alex')!;
  const claire = world.employees.find((e) => e.id === 'claire')!;

  const actRes = applyValidatedToolCall(
    world,
    alex,
    {
      name: 'perform_action',
      args: {
        action_type: 'flirt',
        target_zone: 'park_bench',
        target_citizen_id: 'claire',
        description: 'Share evening coffee and compliment Claire',
        spoken_line: 'Let us take a break together, Claire.',
      },
    },
    0,
  );
  assert.equal(actRes.accepted, true);

  const prof = world.socialProfiles.find((p) => p.ownerId === 'alex' && p.targetId === 'claire')!;
  prof.affection = 92;
  prof.relationshipStatus = 'married';
  alex.partnerId = 'claire';
  claire.partnerId = 'alex';

  const babyRes = applyValidatedToolCall(
    world,
    alex,
    { name: 'procreate', args: { partner_id: 'claire', child_name: 'Aria' } },
    1,
  );
  assert.equal(babyRes.accepted, true);
  assert.equal(world.employees.length, 11);
  const child = world.employees.find((e) => e.name === 'Aria')!;
  assert.equal(child.generation, 2);
  assert.equal(child.ageDays, 1);
  assert.equal(world.familyTree.length, 1);
  assert.ok(world.breakingNews?.includes('Aria'));
});
