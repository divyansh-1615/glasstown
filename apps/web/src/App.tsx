import {
  WEATHER_MODIFIERS,
  createInitialWorld,
  formatSimTime,
  stepWorld,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';
import { FastForward, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EventFeed } from './components/EventFeed';
import { InspectorPanel } from './components/InspectorPanel';
import { TownScene } from './scene/TownScene';

export function App() {
  const [world, setWorld] = useState<WorldState>(() => createInitialWorld(42));
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('nora');
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 2 | 5>(1);

  const handleStep = () => {
    setWorld((prev) => {
      const res = stepWorld(prev, 15);
      if (res.events.length > 0) {
        setEvents((prevEvents) => [...res.events, ...prevEvents].slice(0, 120));
      }
      return res.state;
    });
  };

  const handleReset = () => {
    setWorld(createInitialWorld(42));
    setEvents([]);
  };

  useEffect(() => {
    if (!playing) return;
    const intervalMs = speed === 5 ? 400 : speed === 2 ? 1000 : 2000;
    const id = window.setInterval(handleStep, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const selectedEmployee = world.employees.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100">
      {/* Top Observatory HUD */}
      <header className="h-14 px-4 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-bold tracking-tight text-white">GlassTown</span>
          <span className="text-xs px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
            Daylight HQ
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="text-slate-200">
            Day {world.day} · {formatSimTime(world.simTimeMinutes)}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 capitalize">
            {world.phase}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300">
            {WEATHER_MODIFIERS[world.weather].label}
          </span>
          <span className="text-slate-400">Tick #{world.tick}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={handleStep}
            title="Step 15m"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono flex items-center gap-1 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            {speed}x
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset simulation"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main 3-Column Observatory */}
      <main className="flex-1 flex min-h-0">
        <EventFeed events={events} onSelectEmployee={(id) => setSelectedId(id)} />

        <div className="flex-1 relative min-w-0">
          <TownScene
            world={world}
            selectedId={selectedId}
            onSelectEmployee={(id) => setSelectedId(id)}
          />
          {/* Quick Roster Strip */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/85 backdrop-blur border border-slate-700/80 shadow-lg">
            {world.employees.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => setSelectedId(emp.id)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer transition ${
                  selectedId === emp.id
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {emp.name}
              </button>
            ))}
          </div>
        </div>

        {selectedEmployee && (
          <InspectorPanel
            employee={selectedEmployee}
            allEmployees={world.employees}
            onClose={() => setSelectedId(null)}
            onSelectEmployee={(id) => setSelectedId(id)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
