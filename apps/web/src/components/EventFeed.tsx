import { formatSimTime, type WorldEvent } from '@glasstown/sim';

interface EventFeedProps {
  events: WorldEvent[];
  onSelectEmployee: (id: string) => void;
}

export function EventFeed({ events, onSelectEmployee }: EventFeedProps) {
  return (
    <div className="w-80 bg-slate-900/90 backdrop-blur border-r border-slate-800 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          Causal Event Log
        </h2>
        <span className="text-[11px] font-mono text-slate-400">{events.length} events</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {events.length === 0 ? (
          <p className="text-xs text-slate-500 p-2">
            Simulation started. Events will appear as employees commute, work, and interact.
          </p>
        ) : (
          events.map((evt) => (
            <div
              key={evt.id}
              onClick={() => {
                if (evt.actorId !== 'world') onSelectEmployee(evt.actorId);
              }}
              className={`rounded-lg p-2.5 text-xs border transition cursor-pointer ${
                evt.isAnomaly
                  ? 'bg-rose-950/40 border-rose-500/40 hover:border-rose-400'
                  : 'bg-slate-800/50 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                <span>
                  Day {evt.day} · {formatSimTime(evt.simTimeMinutes)}
                </span>
                <span className={evt.isAnomaly ? 'text-rose-300 font-semibold' : 'text-sky-400'}>
                  {evt.type}
                </span>
              </div>
              <p className="text-slate-200 leading-snug">{evt.summary}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
