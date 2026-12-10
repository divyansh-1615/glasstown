import type {
  AgentMemory,
  Employee,
  EmployeePlaybook,
  FamilyRecord,
  SkillEntry,
} from '@glasstown/sim';
import { X } from 'lucide-react';

interface InspectorPanelProps {
  employee: Employee;
  allEmployees: Employee[];
  memories: AgentMemory[];
  playbook?: EmployeePlaybook | null;
  skills?: SkillEntry[];
  familyTree?: FamilyRecord[];
  onClose: () => void;
  onSelectEmployee: (id: string) => void;
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-slate-200">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export function InspectorPanel({
  employee,
  allEmployees,
  memories,
  playbook,
  skills = [],
  familyTree = [],
  onClose,
  onSelectEmployee,
}: InspectorPanelProps) {
  const byId = new Map(allEmployees.map((e) => [e.id, e]));
  const trustEntries = Object.entries(employee.trust).sort((a, b) => b[1] - a[1]);
  const empMemories = memories.filter((m) => m.employeeId === employee.id).slice(0, 6);
  const empSkills = skills
    .filter((s) => s.citizenId === employee.id)
    .sort((a, b) => b.successScore - a.successScore)
    .slice(0, 5);
  const children = familyTree.filter(
    (f) => f.parent1Id === employee.id || f.parent2Id === employee.id,
  );

  return (
    <aside className="w-80 bg-slate-900/95 backdrop-blur border-l border-slate-800 flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-slate-800 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full inline-block"
              style={{ backgroundColor: employee.color }}
            />
            <h2 className="font-bold text-base text-white">{employee.name}</h2>
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
              {employee.society}
            </span>
          </div>
          <p className="text-xs text-sky-400 mt-0.5">{employee.role}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 text-sm">
        <div className="rounded-lg bg-slate-800/60 p-3 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Now</div>
          <div className="text-slate-100 font-medium">{employee.activity}</div>
          {employee.currentGoal && (
            <div className="text-xs text-amber-300">Goal: {employee.currentGoal}</div>
          )}
          <div className="text-xs text-slate-400">
            Location: <span className="font-mono text-slate-300">{employee.location}</span>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">{employee.bio}</p>

        <div className="space-y-2.5">
          <StatBar label="Energy" value={employee.stats.energy} color="bg-emerald-400" />
          <StatBar label="Stress" value={employee.stats.stress} color="bg-rose-400" />
          <StatBar label="Morale" value={employee.stats.morale} color="bg-sky-400" />
          <StatBar label="Ambition" value={employee.stats.ambition} color="bg-amber-400" />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
          <div className="p-2 rounded bg-slate-800/60">
            <div className="text-[10px] text-slate-400">Cash / Savings</div>
            <div className="font-mono font-semibold text-emerald-300">
              ${employee.money ?? 0} / ${employee.savings ?? 0}
            </div>
          </div>
          <div className="p-2 rounded bg-slate-800/60">
            <div className="text-[10px] text-slate-400">Wage / Rent (day)</div>
            <div className="font-mono font-semibold text-amber-300">
              +${employee.dailyWage ?? 0} / -${employee.dailyRent ?? 0}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Family Tree &amp; Generation #{employee.generation ?? 1}
          </div>
          <div className="p-2.5 rounded bg-slate-800/60 border border-slate-800 space-y-1 text-xs text-slate-300">
            <div>
              Age: <span className="font-mono text-white">{employee.ageDays ?? 28}d</span> · Happiness:{' '}
              <span className="font-mono text-emerald-300">{employee.happiness ?? employee.stats.morale}</span> · Loneliness:{' '}
              <span className="font-mono text-amber-300">{employee.loneliness ?? 30}</span>
            </div>
            <div>
              Partner:{' '}
              <span className="text-rose-300 font-medium">
                {employee.partnerId ? byId.get(employee.partnerId)?.name ?? employee.partnerId : 'Single'}
              </span>
            </div>
            {(employee.parent1Id || employee.parent2Id) && (
              <div>
                Parents: {byId.get(employee.parent1Id ?? '')?.name ?? employee.parent1Id} &amp;{' '}
                {byId.get(employee.parent2Id ?? '')?.name ?? employee.parent2Id}
              </div>
            )}
            {children.length > 0 && (
              <div>
                Children: {children.map((c) => byId.get(c.childId)?.name ?? c.childId).join(', ')}
              </div>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Self-Learned Skill Library ({empSkills.length})
          </div>
          {empSkills.length === 0 ? (
            <p className="text-xs text-slate-500">No skills recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {empSkills.map((sk) => (
                <div key={sk.id} className="p-2 rounded bg-slate-800/50 border border-slate-800 text-xs">
                  <div className="flex justify-between text-[10px] font-mono text-emerald-300 mb-0.5">
                    <span>#{sk.situationTag}</span>
                    <span>{Math.round(sk.successScore * 100)}% success</span>
                  </div>
                  <div className="text-slate-200">{sk.strategyText}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            RLVR Playbook (Nightly Self-Training)
          </div>
          {playbook ? (
            <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/30 space-y-1.5">
              <p className="text-xs text-indigo-100 leading-relaxed">{playbook.ruleText}</p>
              <div className="flex items-center gap-3 text-[11px] font-mono text-indigo-300">
                <span>Work R: {playbook.avgWorkReward.toFixed(2)}</span>
                <span>Emo R: {playbook.avgEmotionReward.toFixed(2)}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Awaiting 10:00 PM nightly RLVR reflection cycle.
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Long-Term Memories ({empMemories.length})
          </div>
          {empMemories.length === 0 ? (
            <p className="text-xs text-slate-500">No significant memories recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {empMemories.map((mem) => (
                <div
                  key={mem.id}
                  className="text-xs p-2 rounded bg-slate-800/50 border border-slate-800 text-slate-300"
                >
                  <span className="text-[10px] font-mono text-amber-300 mr-1.5">
                    Day {mem.day}
                  </span>
                  {mem.summary}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Trust Graph ({trustEntries.length} peers)
          </div>
          <div className="space-y-1.5">
            {trustEntries.map(([otherId, score]) => {
              const peer = byId.get(otherId);
              if (!peer) return null;
              return (
                <button
                  key={otherId}
                  type="button"
                  onClick={() => onSelectEmployee(otherId)}
                  className="w-full flex items-center justify-between text-xs px-2 py-1 rounded hover:bg-slate-800/80 cursor-pointer"
                >
                  <span className="text-slate-200">{peer.name}</span>
                  <span
                    className={`font-mono ${
                      score >= 70
                        ? 'text-emerald-400'
                        : score <= 45
                          ? 'text-rose-400'
                          : 'text-slate-300'
                    }`}
                  >
                    {score}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
