import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format, isBefore, parseISO, startOfDay, startOfToday } from 'date-fns';
import { Calendar, Check, ChevronDown, Clock, Pencil, Timer, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import { addLog, COLORS, db, PRIORITIES, saveProject, saveTask, spentIn, STATUSES, toggleTimer, type Project, type Task } from './db';

export const useProjects = () => useLiveQuery(() => db.projects.orderBy('createdAt').toArray(), []) ?? [];
export const useTasks = () => useLiveQuery(() => db.tasks.orderBy('order').toArray(), []) ?? [];

const PRIO_CLS = ['bg-ink/[.05] text-ink/55', 'bg-ink/[.08] text-ink/80', 'bg-ink/80 text-white', 'bg-ink text-white'];
export const PriorityBadge = ({ p }: { p: number }) => (
  <span className={clsx('rounded-full px-2 py-0.5 text-xs font-semibold', PRIO_CLS[p])}>{PRIORITIES[p]}</span>
);

export const isOverdue = (t: Task) => !!t.due && t.status !== 'done' && isBefore(parseISO(t.due), startOfToday());

export const DueBadge = ({ t }: { t: Task }) =>
  t.due ? (
    <span className={clsx('inline-flex items-center gap-1 text-xs', isOverdue(t) ? 'font-semibold text-rose-600' : 'text-zinc-500')}>
      <Calendar size={13} />{format(parseISO(t.due), 'dd/MM')}
    </span>
  ) : null;

export const Avatar = ({ name }: { name: string }) => (
  <span title={name} className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
    {name.split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase()}
  </span>
);

export const StatusBadge = ({ s }: { s: Task['status'] }) => {
  const st = STATUSES.find(x => x.id === s)!;
  return <span className="rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap" style={{ color: st.color, background: st.color + '1a' }}>{st.label}</span>;
};

export const fmtDuration = (ms: number) => {
  const m = Math.floor(ms / 60000);
  return ms > 0 && m < 1 ? "<1p" : m < 60 ? `${m}p` : `${Math.floor(m / 60)}g${String(m % 60).padStart(2, '0')}`;
};

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** Stopwatch toggle + manual hours entry + per-day breakdown; fixed width so list columns align. Re-renders every second only while running. */
export function TimerButton({ t, inline }: { t: Task; inline?: boolean }) {
  const [, tick] = useState(0);
  const [open, setOpen] = useState<'' | 'add' | 'days'>('');
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!t.runningSince) return;
    const i = setInterval(() => tick(x => x + 1), 1000);
    return () => clearInterval(i);
  }, [t.runningSince]);
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen('');
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);
  const ms = spentIn(t);
  const icon = 'rounded p-1 text-ink/55 outline-none hover:bg-ink/[.06]';
  const toggle = (k: 'add' | 'days') => setOpen(o => o === k ? '' : k);
  const row = (
    <>
      <button type="button" title={t.runningSince ? 'Dừng bấm giờ' : 'Bấm giờ'} onClick={() => toggleTimer(t.id)}
        className={t.runningSince ? 'rounded bg-[#2f80ed] p-1 text-white outline-none' : icon}><Timer size={14} /></button>
      <button type="button" title="Nhập số giờ" onClick={() => toggle('add')} className={clsx(icon, open === 'add' && 'bg-ink/[.06] text-ink')}><Clock size={14} /></button>
      {t.runningSince || ms > 0
        ? <button type="button" title="Xem giờ theo ngày" onClick={() => toggle('days')}
            className={clsx('rounded px-1 py-0.5 outline-none hover:bg-ink/[.06]', t.runningSince ? 'text-[#2f80ed]' : 'text-ink/55', open === 'days' && 'bg-ink/[.06]')}>
            {t.runningSince ? new Date(Date.now() - t.runningSince).toISOString().slice(11, 19) : fmtDuration(ms)}
          </button>
        : inline && <span className="pl-1 text-ink/55">Chưa ghi nhận</span>}
    </>
  );
  const panel = (cls: string) => open === 'add' ? <ManualTime id={t.id} onDone={() => setOpen('')} className={cls} />
    : open === 'days' ? <DayBreakdown t={t} className={cls} /> : null;
  // Detail view: panel flows below the row instead of floating over neighbouring fields.
  if (inline) return (
    <div ref={ref as never} className="w-full" onPointerDown={stop} onClick={stop} onKeyDown={stop}>
      <div className="flex items-center gap-0.5 text-xs font-medium tabular-nums">{row}</div>
      {panel('mt-2 max-w-xs border border-ink/10')}
    </div>
  );
  return (
    <span ref={ref} className="relative inline-flex w-[124px] shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums"
      onPointerDown={stop} onClick={stop} onKeyDown={stop}>
      {row}
      {panel('absolute top-full right-0 z-50 mt-1 w-64')}
    </span>
  );
}

/** Logs hours for a day; stored as a session starting at local midnight. */
function ManualTime({ id, onDone, className }: { id: string; onDone: () => void; className: string }) {
  const [day, setDay] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [h, setH] = useState('1');
  const hours = Number(h);
  const ok = !!day && hours > 0 && hours <= 24;
  return (
    <form className={clsx('card space-y-2 p-3 text-sm font-normal', className)}
      onSubmit={async ev => {
        ev.preventDefault();
        if (!ok) return;
        const s = new Date(`${day}T00:00`).getTime();
        await addLog(id, s, s + Math.round(hours * 36e5));
        onDone();
      }}>
      <div className="font-semibold">Thêm thời gian làm việc</div>
      <input type="date" className="input w-full" value={day} onChange={x => setDay(x.target.value)} />
      <div className="flex items-center gap-2">
        <input type="number" min={0.25} max={24} step={0.25} className="input min-w-0 flex-1" value={h} onChange={x => setH(x.target.value)} onFocus={x => x.target.select()} autoFocus />
        <span className="text-zinc-500">giờ</span>
        <button className="btn-primary" disabled={!ok}>Thêm</button>
      </div>
      {!ok && <div className="text-[#e03e3e]">Số giờ phải lớn hơn 0 và không quá 24</div>}
    </form>
  );
}

/** Hours per calendar day, newest first; sessions spanning midnight are split. */
function DayBreakdown({ t, className }: { t: Task; className: string }) {
  const now = Date.now();
  const days = new Set<string>();
  for (const l of [...t.logs, ...(t.runningSince ? [{ s: t.runningSince, e: now }] : [])])
    for (let d = startOfDay(l.s); d.getTime() < l.e; d = addDays(d, 1)) days.add(format(d, 'yyyy-MM-dd'));
  const rows = [...days].sort().reverse().map(d => {
    const s = parseISO(d).getTime();
    return [d, spentIn(t, s, addDays(s, 1).getTime(), now)] as const;
  }).filter(([, ms]) => ms > 0);
  return (
    <div className={clsx('card p-3 text-sm font-normal', className)}>
      <div className="mb-1.5 font-semibold">Thời gian theo ngày</div>
      <div className="max-h-60 overflow-y-auto">
        {rows.map(([d, ms]) => (
          <div key={d} className="flex justify-between border-b border-ink/[.06] py-1 last:border-0">
            <span>{format(parseISO(d), 'dd/MM/yyyy')}</span><span className="tabular-nums">{fmtDuration(ms)}</span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between border-t border-ink/10 pt-1.5 font-semibold">
        <span>Tổng</span><span className="tabular-nums">{fmtDuration(spentIn(t, 0, Infinity, now))}</span>
      </div>
    </div>
  );
}

export interface Option<T> { value: T; label: ReactNode }

export function Select<T extends string | number>({ value, options, onChange, placeholder, className }:
  { value: T; options: Option<T>[]; onChange: (v: T) => void; placeholder?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const cur = options.find(o => o.value === value);
  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button type="button" onClick={() => setOpen(o => !o)}
        className={clsx('input flex items-center justify-between gap-2 text-left', open && 'border-ink/50')}>
        <span className={clsx('truncate', !cur && 'text-zinc-400')}>{cur?.label ?? placeholder}</span>
        <ChevronDown size={16} className={clsx('shrink-0 text-zinc-400', open && 'rotate-180')} />
      </button>
      {open && (
        <div className=" absolute z-50 mt-1.5 max-h-72 min-w-full overflow-auto rounded-md border border-zinc-200 bg-white p-1">
          {options.map(o => (
            <button type="button" key={String(o.value)} onClick={() => { onChange(o.value); setOpen(false); }}
              className={clsx('flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left whitespace-nowrap hover:bg-zinc-100',
                o.value === value && 'bg-ink/[.06] font-medium')}>
              {o.label}{o.value === value && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChipInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setText('');
  };
  return (
    <div className="input flex min-h-11 flex-wrap items-center gap-1.5">
      {value.map(v => (
        <span key={v} className="inline-flex items-center gap-1 rounded-full bg-ink py-0.5 pr-1.5 pl-2.5 text-sm text-white">
          {v}<button type="button" className="rounded-full p-0.5 hover:bg-white/20" onClick={() => onChange(value.filter(x => x !== v))}><X size={12} /></button>
        </span>
      ))}
      <input className="min-w-28 flex-1 bg-transparent outline-none" value={text} placeholder={value.length ? '' : placeholder}
        onChange={e => setText(e.target.value)} onBlur={add}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
          else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }} />
    </div>
  );
}

export const Field = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <label className={clsx('block', className)}><span className="mb-1.5 block text-sm font-medium text-zinc-600">{label}</span>{children}</label>
);

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/30 p-4 pt-[8vh]" onMouseDown={onClose}>
      <div className=" card w-full max-w-xl p-6" onMouseDown={e => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="btn-ghost !p-1.5" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type Draft = Partial<Task> & { projectId?: string };

export function TaskModal({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const projects = useProjects();
  const [t, setT] = useState<Draft>({ priority: 1, status: 'todo', due: '', notes: '', tags: [], assignee: '', ...draft });
  const set = (p: Draft) => setT(s => ({ ...s, ...p }));
  const [editing, setEditing] = useState(!draft.id);
  const live = useLiveQuery(() => draft.id ? db.tasks.get(draft.id) : undefined, [draft.id]);
  const projectId = t.projectId || projects[0]?.id;
  const members = projects.find(p => p.id === projectId)?.members ?? [];
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!t.title?.trim() || !projectId) return;
    // Timer fields are owned by toggleTimer; never write back the form's stale snapshot.
    const { logs: _l, runningSince: _r, ...rest } = t;
    await saveTask({ ...rest, projectId, title: t.title.trim() });
    if (t.id) setEditing(false); else onClose();
  };
  if (!projects.length) return <Modal title="Task mới" onClose={onClose}><p className="text-zinc-500">Hãy tạo dự án trước.</p></Modal>;
  if (!editing) {
    const project = projects.find(p => p.id === projectId);
    const rows: [string, ReactNode][] = [
      ['Dự án', <span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: project?.color }} />{project?.name}</span>],
      ['Người phụ trách', t.assignee ? <span className="flex items-center gap-2"><Avatar name={t.assignee} />{t.assignee}</span> : <span className="text-zinc-400">Chưa giao</span>],
      ['Trạng thái', <StatusBadge s={live?.status ?? t.status!} />],
      ['Thời gian xử lý', live && <TimerButton t={live} inline />],
      ['Ưu tiên', <PriorityBadge p={t.priority!} />],
      ['Hạn chót', t.due ? format(parseISO(t.due), 'dd/MM/yyyy') : <span className="text-zinc-400">Không có</span>],
      ['Nhãn', t.tags?.length ? t.tags.map(g => `#${g}`).join('  ') : <span className="text-zinc-400">Không có</span>],
    ];
    return (
      <Modal title="Chi tiết task" onClose={onClose}>
        <h3 className="mb-3 text-xl font-bold">{t.title}</h3>
        <div className="mb-4 grid grid-cols-[9rem_1fr] gap-y-2">
          {rows.map(([k, v]) => <Fragment key={k}><span className="text-zinc-500">{k}</span><span>{v}</span></Fragment>)}
        </div>
        <p className="mb-4 min-h-12 border-t border-ink/10 pt-3 whitespace-pre-wrap">{t.notes || <span className="text-zinc-400">Không có mô tả.</span>}</p>
        <div className="flex justify-between">
          <button type="button" className="btn-ghost !text-rose-600" onClick={async () => { await db.tasks.delete(t.id!); onClose(); }}><Trash2 size={16} />Xóa</button>
          <button type="button" className="btn-primary" onClick={() => setEditing(true)}><Pencil size={14} />Sửa</button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={t.id ? 'Sửa task' : 'Task mới'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <input autoFocus className="input font-semibold" placeholder="Tên task" value={t.title ?? ''} onChange={e => set({ title: e.target.value })} />
        <textarea className="input min-h-20" placeholder="Mô tả" value={t.notes} onChange={e => set({ notes: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Dự án"><Select value={projectId ?? ''} onChange={v => set({ projectId: v, assignee: '' })}
            options={projects.map(p => ({ value: p.id, label: p.name }))} /></Field>
          <Field label="Người phụ trách"><Select value={members.includes(t.assignee ?? '') ? t.assignee! : ''} onChange={v => set({ assignee: v })}
            options={[{ value: '', label: members.length ? 'Chưa giao' : 'Dự án chưa có thành viên' }, ...members.map(m => ({ value: m, label: m }))]} /></Field>
          <Field label="Trạng thái"><Select value={t.status!} onChange={v => set({ status: v })} options={STATUSES.map(s => ({ value: s.id, label: s.label }))} /></Field>
          <Field label="Ưu tiên"><Select value={t.priority!} onChange={v => set({ priority: v })} options={PRIORITIES.map((p, i) => ({ value: i, label: p }))} /></Field>
          <Field label="Hạn chót"><input type="date" className="input" value={t.due} onChange={e => set({ due: e.target.value })} /></Field>
          <Field label="Nhãn"><ChipInput value={t.tags ?? []} onChange={tags => set({ tags })} placeholder="Gõ rồi Enter" /></Field>
        </div>
        <div className="flex justify-between pt-2">
          {t.id ? <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button> : <span />}
          <button className="btn-primary">Lưu task</button>
        </div>
      </form>
    </Modal>
  );
}

export function ProjectModal({ project, onClose, onSaved }: { project?: Project; onClose: () => void; onSaved?: (id: string) => void }) {
  const [p, setP] = useState(project ?? { name: '', color: COLORS[0], members: [] as string[], tags: [] as string[], start: format(new Date(), 'yyyy-MM-dd'), end: '' });
  const set = (x: Partial<Project>) => setP(s => ({ ...s, ...x }));
  const invalidRange = !!p.start && !!p.end && p.end < p.start;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!p.name.trim() || invalidRange) return;
    const id = await saveProject({ ...p, name: p.name.trim() });
    onSaved?.(id);
    onClose();
  };
  return (
    <Modal title={project ? 'Sửa dự án' : 'Dự án mới'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tên dự án"><input autoFocus required className="input font-semibold" value={p.name} onChange={e => set({ name: e.target.value })} /></Field>
        <Field label="Màu nhận diện">
          <div className="flex gap-2">
            {COLORS.map(c => <button type="button" key={c} onClick={() => set({ color: c })} style={{ background: c }}
              className={clsx('size-7 rounded-full hover:scale-110', c === p.color && 'ring-2 ring-zinc-900 ring-offset-2')} />)}
          </div>
        </Field>
        <Field label="Thành viên dự án"><ChipInput value={p.members} onChange={members => set({ members })} placeholder="Nhập tên rồi Enter" /></Field>
        <Field label="Tag"><ChipInput value={p.tags} onChange={tags => set({ tags })} placeholder="Nhập tag rồi Enter" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ngày bắt đầu"><input type="date" className="input" value={p.start} onChange={e => set({ start: e.target.value })} /></Field>
          <Field label="Ngày kết thúc dự kiến"><input type="date" className={clsx('input', invalidRange && '!border-rose-400')} value={p.end} onChange={e => set({ end: e.target.value })} /></Field>
        </div>
        {invalidRange && <p className="text-sm text-rose-600">Ngày kết thúc phải sau ngày bắt đầu.</p>}
        <div className="flex justify-end pt-2"><button className="btn-primary">{project ? 'Lưu thay đổi' : 'Tạo dự án'}</button></div>
      </form>
    </Modal>
  );
}
