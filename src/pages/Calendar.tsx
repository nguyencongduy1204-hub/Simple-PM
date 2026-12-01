import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useProjects, useTasks, type Draft } from '../ui';

export default function CalendarPage() {
  const setDraft = useOutletContext<(d: Draft) => void>();
  const tasks = useTasks();
  const colors = new Map(useProjects().map(p => [p.id, p.color]));
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const days = eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });

  return (
    <div className="flex h-full flex-col p-6">
      <header className="mb-4 flex items-center gap-2">
        <h1 className="flex-1 text-3xl font-extrabold tracking-tight">Tháng {format(month, 'MM/yyyy')}</h1>
        <button className="btn-ghost" onClick={() => setMonth(startOfMonth(new Date()))}>Hôm nay</button>
        <button className="btn-ghost !p-1.5" onClick={() => setMonth(m => addMonths(m, -1))}><ChevronLeft size={18} /></button>
        <button className="btn-ghost !p-1.5" onClick={() => setMonth(m => addMonths(m, 1))}><ChevronRight size={18} /></button>
      </header>
      <div className="grid grid-cols-7 text-center text-xs font-medium text-zinc-400">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <div key={d} className="pb-2">{d}</div>)}
      </div>
      <div className="card grid flex-1 auto-rows-fr grid-cols-7 overflow-hidden">
        {days.map(d => {
          const key = format(d, 'yyyy-MM-dd');
          return (
            <div key={key} className={`group min-h-24 border-r border-b border-zinc-100 p-1.5 ${isSameMonth(d, month) ? '' : 'bg-zinc-50/70 text-zinc-400'}`}
              onDoubleClick={() => setDraft({ due: key })}>
              <div className={`mb-1 grid size-6 place-items-center rounded-full text-xs ${isToday(d) ? 'bg-indigo-600 font-medium text-white' : ''}`}>{format(d, 'd')}</div>
              <div className="space-y-0.5">
                {tasks.filter(t => t.due === key).map(t => (
                  <button key={t.id} onClick={() => setDraft(t)}
                    className={`block w-full truncate rounded border-l-2 bg-zinc-50 px-1.5 py-0.5 text-left text-[11px] hover:bg-zinc-100 ${t.status === 'done' ? 'text-zinc-400 line-through' : 'text-zinc-700'}`}
                    style={{ borderColor: colors.get(t.projectId) }}>{t.title}</button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-zinc-400">Nhấp đúp vào một ngày để tạo task với hạn chót ngày đó.</p>
    </div>
  );
}
