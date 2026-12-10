import {
  WEATHER_MODIFIERS,
  createInitialWorld,
  formatSimTime,
  stepWorld,
  type AgentMemory,
  type EmployeePlaybook,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';
import {
  Activity,
  Download,
  Eye,
  FastForward,
  Globe,
  Laptop,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Scale,
  SkipForward,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EventFeed } from './components/EventFeed';
import { InspectorPanel } from './components/InspectorPanel';
import { MiroFishPanel } from './components/MiroFishPanel';
import { SocietyDrawer } from './components/SocietyDrawer';
import { TownScene } from './scene/TownScene';

const WORKER_URL =
  import.meta.env.VITE_API_URL || 'https://glasstown-worker.glasstown-dk.workers.dev';

interface MetricsSummary {
  totalRuns: number;
  totalTokens: number;
  avgLatencyMs: number;
  totalRejected: number;
  llmCalls: number;
  avgWorkReward?: number;
  avgEmotionReward?: number;
  rlvrSteps?: number;
}

export function App() {
  const [mode, setMode] = useState<'live' | 'local'>('live');
  const [world, setWorld] = useState<WorldState>(() => createInitialWorld(42));
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [memories, setMemories] = useState<AgentMemory[]>([]);
  const [playbook, setPlaybook] = useState<EmployeePlaybook | null>(null);
  const [metrics, setMetrics] = useState<MetricsSummary>({
    totalRuns: 0,
    totalTokens: 0,
    avgLatencyMs: 0,
    totalRejected: 0,
    llmCalls: 0,
  });
  const [selectedId, setSelectedId] = useState<string | null>('nora');
  const [rightPanel, setRightPanel] = useState<'inspector' | 'society' | 'mirofish'>('inspector');
  const [roofCutaway, setRoofCutaway] = useState<boolean>(true);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 2 | 5>(1);
  const [syncError, setSyncError] = useState<string | null>(null);

  const fetchLiveWorld = async () => {
    try {
      const res = await fetch(`${WORKER_URL}/api/world`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        state: WorldState;
        events: WorldEvent[];
        metrics?: MetricsSummary;
      };
      setWorld(data.state);
      setEvents(data.events);
      if (data.metrics) setMetrics(data.metrics);
      setSyncError(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sync failed');
    }
  };

  useEffect(() => {
    if (mode !== 'live' || !selectedId) return;
    void fetch(`${WORKER_URL}/api/agent/${selectedId}`)
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{
              memories: AgentMemory[];
              playbook?: EmployeePlaybook | null;
            }>)
          : null,
      )
      .then((data) => {
        if (data?.memories) {
          setMemories((prev) => {
            const others = prev.filter((m) => m.employeeId !== selectedId);
            return [...data.memories, ...others];
          });
        }
        setPlaybook(data?.playbook ?? null);
      })
      .catch(() => {});
  }, [mode, selectedId, world.tick]);

  const handleStep = () => {
    if (mode === 'live') {
      void fetch(`${WORKER_URL}/api/tick`, { method: 'POST' })
        .then((r) => r.json() as Promise<{ state: WorldState; events: WorldEvent[] }>)
        .then((data) => {
          setWorld(data.state);
          if (data.events.length > 0) {
            setEvents((prev) => [...data.events, ...prev].slice(0, 120));
          }
          setSyncError(null);
        })
        .catch(() => setSyncError('Worker tick failed'));
      return;
    }

    setWorld((prev) => {
      const res = stepWorld(prev, 15);
      if (res.events.length > 0) {
        setEvents((prevEvents) => [...res.events, ...prevEvents].slice(0, 120));
      }
      if (res.memories.length > 0) {
        setMemories((prevMems) => [...res.memories, ...prevMems].slice(0, 80));
      }
      return res.state;
    });
  };

  const handleReset = () => {
    setMode('local');
    setWorld(createInitialWorld(42));
    setEvents([]);
    setMemories([]);
  };

  useEffect(() => {
    if (mode === 'live') {
      void fetchLiveWorld();
      if (!playing) return;
      const id = window.setInterval(() => void fetchLiveWorld(), 15000);
      return () => window.clearInterval(id);
    }

    if (!playing) return;
    const intervalMs = speed === 5 ? 400 : speed === 2 ? 1000 : 2000;
    const id = window.setInterval(handleStep, intervalMs);
    return () => window.clearInterval(id);
  }, [mode, playing, speed]);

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
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'live' ? 'local' : 'live'))}
            className={`text-xs px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer border ${
              mode === 'live'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
            title="Switch between shared 24/7 Cloudflare Worker world and local sandbox"
          >
            {mode === 'live' ? <Globe className="w-3 h-3" /> : <Laptop className="w-3 h-3" />}
            {mode === 'live' ? 'Live 24/7' : 'Local Sim'}
          </button>
          {syncError && mode === 'live' && (
            <span className="text-[11px] text-rose-400">({syncError})</span>
          )}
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
            onClick={() => setRightPanel((p) => (p === 'mirofish' ? 'inspector' : 'mirofish'))}
            title="Toggle MiroFish What-If & Observer"
            className={`px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
              rightPanel === 'mirofish'
                ? 'bg-fuchsia-600 text-white border-fuchsia-400'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            MiroFish
          </button>
          <button
            type="button"
            onClick={() => setRightPanel((p) => (p === 'society' ? 'inspector' : 'society'))}
            title="Toggle Society & Culture Drawer"
            className={`px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
              rightPanel === 'society'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : world.cultureNorms?.strikeActive
                  ? 'bg-rose-900/80 text-rose-100 border-rose-500'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Society{world.cultureNorms?.strikeActive ? ' (STRIKE)' : ''}
          </button>
          <button
            type="button"
            onClick={() => setRoofCutaway((r) => !r)}
            title="Toggle Daylight HQ Cutaway Roof"
            className={`px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
              roofCutaway
                ? 'bg-[#CBB28A] text-[#3A2E22] border-[#3A2E22]'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            HQ Interior
          </button>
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
          {mode === 'local' && (
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono flex items-center gap-1 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              {speed}x
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            title="Reset to local Day 1"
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
            roofCutaway={roofCutaway}
            onSelectEmployee={(id) => setSelectedId(id)}
          />

          {/* Backend Telemetry Monitor Bar */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-900/85 backdrop-blur border border-slate-700/80 text-[11px] font-mono text-slate-300 shadow">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>Brain Runs: {metrics.totalRuns}</span>
            <span>LLM: {metrics.llmCalls}</span>
            <span>Tokens: {metrics.totalTokens}</span>
            <span className="text-indigo-300">
              Work R: {(metrics.avgWorkReward ?? 0).toFixed(2)}
            </span>
            <span className="text-emerald-300">
              Emo R: {(metrics.avgEmotionReward ?? 0).toFixed(2)}
            </span>
            <a
              href={`${WORKER_URL}/api/rlvr/dataset`}
              download="glasstown-rlvr.jsonl"
              className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600/80 hover:bg-indigo-500 text-white font-sans font-semibold transition"
            >
              <Download className="w-3 h-3" />
              Export RLVR (.jsonl)
            </a>
          </div>

          {world.breakingNews && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-rose-600/95 text-white text-xs font-bold shadow-xl border border-rose-300 animate-bounce pointer-events-none">
              {world.breakingNews}
            </div>
          )}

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

        {rightPanel === 'mirofish' ? (
          <MiroFishPanel
            world={world}
            workerUrl={WORKER_URL}
            onInjected={() => void fetchLiveWorld()}
            onClose={() => setRightPanel('inspector')}
          />
        ) : rightPanel === 'society' ? (
          <SocietyDrawer world={world} onClose={() => setRightPanel('inspector')} />
        ) : (
          selectedEmployee && (
            <InspectorPanel
              employee={selectedEmployee}
              allEmployees={world.employees}
              memories={memories}
              playbook={mode === 'live' ? playbook : null}
              skills={world.skillLibrary ?? []}
              familyTree={world.familyTree ?? []}
              onClose={() => setSelectedId(null)}
              onSelectEmployee={(id) => {
                setSelectedId(id);
                setRightPanel('inspector');
              }}
            />
          )
        )}
      </main>
    </div>
  );
}

export default App;
