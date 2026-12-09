import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialWorld, runSimulation, stepWorld } from './engine.js';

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
