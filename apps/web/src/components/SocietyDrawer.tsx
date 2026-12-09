import type { WorldState } from '@glasstown/sim';
import { AlertTriangle, Building2, Coins, Scale, Users, X } from 'lucide-react';

interface SocietyDrawerProps {
  world: WorldState;
  onClose: () => void;
}

export function SocietyDrawer({ world, onClose }: SocietyDrawerProps) {
  const economy = world.economy ?? { companyTreasury: 5000, coffeePrice: 6, wealthGap: 0 };
  const norms = world.cultureNorms ?? {
    overtimeNorm: 0.35,
    trustIndex: 0.72,
    fairnessIndex: 0.65,
    strikeActive: false,
  };
  const proposals = world.proposals ?? [];
  const factions = world.factions ?? [];
  const activePolicies = world.activePolicies ?? [];

  return (
    <aside className="w-80 bg-slate-900/95 backdrop-blur border-l border-slate-800 flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-amber-400" />
          <h2 className="font-bold text-sm text-white">Society &amp; Culture</h2>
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
        {norms.strikeActive && (
          <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/60 text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-rose-100">Greenview Strike Active</div>
              <p className="text-[11px] text-rose-300 mt-0.5">
                Greenview workers are refusing tasks until a fair wage or housing policy passes.
              </p>
            </div>
          </div>
        )}

        {/* Economy */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>Closed Economy</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded bg-slate-800/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Company Treasury</div>
              <div className="font-mono font-bold text-emerald-300 text-sm">
                ${economy.companyTreasury.toLocaleString()}
              </div>
            </div>
            <div className="p-2 rounded bg-slate-800/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Crestwood–Greenview Gap</div>
              <div className="font-mono font-bold text-amber-300 text-sm">
                ${economy.wealthGap.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded bg-slate-800/50 flex justify-between text-slate-300">
            <span>Coffee Stall Price</span>
            <span className="font-mono text-amber-200">${economy.coffeePrice}</span>
          </div>
        </div>

        {/* Culture Norms */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Cultural Norms</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="p-2 rounded bg-slate-800/60">
              <div className="text-[10px] text-slate-400">Trust</div>
              <div className="font-mono font-semibold text-sky-300">
                {Math.round(norms.trustIndex * 100)}%
              </div>
            </div>
            <div className="p-2 rounded bg-slate-800/60">
              <div className="text-[10px] text-slate-400">Fairness</div>
              <div className="font-mono font-semibold text-emerald-300">
                {Math.round(norms.fairnessIndex * 100)}%
              </div>
            </div>
            <div className="p-2 rounded bg-slate-800/60">
              <div className="text-[10px] text-slate-400">Overtime</div>
              <div className="font-mono font-semibold text-amber-300">
                {Math.round(norms.overtimeNorm * 100)}%
              </div>
            </div>
          </div>
        </div>

        {/* Active Laws & Proposals */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="font-semibold text-slate-300">
            Active Laws ({activePolicies.length}) &amp; Proposals ({proposals.length})
          </div>
          {activePolicies.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {activePolicies.map((pol) => (
                <span
                  key={pol}
                  className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-[10px]"
                >
                  {pol}
                </span>
              ))}
            </div>
          )}
          {proposals.length === 0 ? (
            <p className="text-slate-500">No policy proposals introduced yet.</p>
          ) : (
            <div className="space-y-1.5">
              {proposals.slice(-5).reverse().map((p) => (
                <div
                  key={p.id}
                  className="p-2 rounded bg-slate-800/60 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-100">{p.title}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-mono ${
                        p.status === 'passed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : p.status === 'rejected'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {p.ruleType} · For {p.votesFor} / Against {p.votesAgainst}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coalitions */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-300">
            <Users className="w-3.5 h-3.5 text-indigo-400" />
            <span>Coalitions ({factions.length})</span>
          </div>
          {factions.length === 0 ? (
            <p className="text-slate-500">No coalitions formed yet.</p>
          ) : (
            <div className="space-y-1.5">
              {factions.map((f) => (
                <div
                  key={f.id}
                  className="p-2 rounded bg-slate-800/60 border border-slate-800 space-y-0.5"
                >
                  <div className="font-semibold text-indigo-200">
                    {f.name} ({f.memberIds.length})
                  </div>
                  <div className="text-[11px] text-slate-400">{f.goal}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
