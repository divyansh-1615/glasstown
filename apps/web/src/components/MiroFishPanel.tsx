import type { WorldState } from '@glasstown/sim';
import { MessageSquare, Radar, Sparkles, X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';

interface MiroFishRumor {
  id: string;
  title: string;
  witnessIds: string[];
  spreadLog: string[];
  createdTick: number;
}

interface MiroFishGraph {
  rumors: MiroFishRumor[];
  allies: Array<{ from: string; to: string; trust: number }>;
  rivals: Array<{ from: string; to: string; trust: number }>;
}

interface MiroFishPanelProps {
  world: WorldState;
  workerUrl: string;
  onInjected: () => void;
  onClose: () => void;
}

const PRESETS = [
  '20% Pay Cut',
  'Mandatory Weekend Crunch',
  'Julian Promoted to VP',
  'Free Lunch Removed',
];

export function MiroFishPanel({
  world,
  workerUrl,
  onInjected,
  onClose,
}: MiroFishPanelProps) {
  const [seedText, setSeedText] = useState('');
  const [injecting, setInjecting] = useState(false);
  const [graph, setGraph] = useState<MiroFishGraph | null>(null);
  const [report, setReport] = useState<{ report: string; model: string } | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [empId, setEmpId] = useState(world.employees[4]?.id ?? 'nora');
  const [question, setQuestion] = useState('Why did you react that way to recent events?');
  const [answer, setAnswer] = useState<{ answer: string; model: string } | null>(null);
  const [asking, setAsking] = useState(false);

  const byId = new Map(world.employees.map((e) => [e.id, e.name]));

  const refreshGraph = () => {
    void fetch(`${workerUrl}/api/mirofish/graph`)
      .then((r) => (r.ok ? (r.json() as Promise<MiroFishGraph>) : null))
      .then((d) => {
        if (d) setGraph(d);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshGraph();
  }, [world.tick]);

  const handleInject = async (title: string) => {
    if (!title.trim()) return;
    setInjecting(true);
    try {
      await fetch(`${workerUrl}/api/mirofish/inject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      setSeedText('');
      refreshGraph();
      onInjected();
    } finally {
      setInjecting(false);
    }
  };

  const handleReport = async () => {
    setLoadingReport(true);
    try {
      const res = await fetch(`${workerUrl}/api/mirofish/report`, { method: 'POST' });
      if (res.ok) {
        setReport((await res.json()) as { report: string; model: string });
      }
    } finally {
      setLoadingReport(false);
    }
  };

  const handleInterview = async () => {
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await fetch(`${workerUrl}/api/mirofish/interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: empId, question }),
      });
      if (res.ok) {
        setAnswer((await res.json()) as { answer: string; model: string });
      }
    } finally {
      setAsking(false);
    }
  };

  return (
    <aside className="w-80 bg-slate-900/95 backdrop-blur border-l border-slate-800 flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radar className="w-4 h-4 text-fuchsia-400" />
          <h2 className="font-bold text-sm text-white">MiroFish What-If &amp; Observer</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 text-xs">
        {/* 1. Seed Event Injector */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Seed Event Injector</span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={seedText}
              onChange={(e) => setSeedText(e.target.value)}
              placeholder="Inject custom rumor or shock..."
              className="flex-1 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-fuchsia-500"
            />
            <button
              type="button"
              disabled={injecting || !seedText.trim()}
              onClick={() => void handleInject(seedText)}
              className="px-2.5 py-1.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-40 text-white font-semibold cursor-pointer"
            >
              Inject
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={injecting}
                onClick={() => void handleInject(p)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-200 cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Live Rumor & Social Graph */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="font-semibold text-slate-200">Live Rumor Spread</div>
          {!graph || graph.rumors.length === 0 ? (
            <p className="text-slate-500">No injected rumors yet. Try a preset above!</p>
          ) : (
            <div className="space-y-1.5">
              {graph.rumors.slice(0, 3).map((r) => (
                <div key={r.id} className="p-2 rounded bg-slate-800/70 border border-slate-800 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-fuchsia-300">{r.title}</span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {r.witnessIds.length}/10 heard
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Heard: {r.witnessIds.map((id) => byId.get(id) ?? id).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Observer Forecast Report */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              Observer Forecast
            </span>
            <button
              type="button"
              disabled={loadingReport}
              onClick={() => void handleReport()}
              className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
            >
              {loadingReport ? 'Analyzing...' : 'Generate Report'}
            </button>
          </div>
          {report && (
            <div className="p-2.5 rounded bg-sky-950/40 border border-sky-500/30 space-y-1">
              <p className="text-slate-100 leading-relaxed">{report.report}</p>
              <div className="text-[10px] font-mono text-sky-400">Model: {report.model}</div>
            </div>
          )}
        </div>

        {/* 4. Direct Employee Interview */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="font-semibold text-slate-200 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            Interview Employee
          </div>
          <select
            value={empId}
            onChange={(e) => setEmpId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100"
          >
            {world.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.role}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 resize-none"
          />
          <button
            type="button"
            disabled={asking || !question.trim()}
            onClick={() => void handleInterview()}
            className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
          >
            {asking ? 'Asking...' : 'Ask Employee'}
          </button>
          {answer && (
            <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-500/30 space-y-1">
              <p className="text-slate-100 leading-relaxed">“{answer.answer}”</p>
              <div className="text-[10px] font-mono text-emerald-400">
                {byId.get(empId)} · {answer.model}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
