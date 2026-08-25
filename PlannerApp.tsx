"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DayData,
  defaultState,
  formatLong,
  fromISO,
  Goal,
  Habit,
  inPlannerRange,
  monthNames,
  PLANNER_END,
  PLANNER_START,
  PlannerState,
  Task,
  TimeBlock,
  toISO,
} from "@/lib/planner";

type View = "today" | "calendar" | "goals" | "habits" | "journal" | "year" | "settings";
type CalendarMode = "week" | "month";
type Modal = "none" | "task" | "block" | "habit" | "goal" | "quick";

const STORAGE_KEY = "plantrinity-v2-full-year";
const moods = ["Very low", "Low", "Steady", "Good", "Great"];
const moodFaces = ["☹", "◔", "•", "◕", "☺"];

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function clampDate(iso: string) {
  if (iso < PLANNER_START) return PLANNER_START;
  if (iso > PLANNER_END) return PLANNER_END;
  return iso;
}

function todayISO() {
  const iso = toISO(new Date());
  return inPlannerRange(iso) ? iso : PLANNER_START;
}

function dayGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const mondayIndex = (first.getDay() + 6) % 7;
  const cells: Array<{ iso?: string; day?: number }> = [];
  for (let i = 0; i < mondayIndex; i++) cells.push({});
  const count = getDaysInMonth(year, month);
  for (let d = 1; d <= count; d++) {
    const iso = toISO(new Date(year, month, d));
    cells.push({ iso, day: d });
  }
  while (cells.length % 7 !== 0) cells.push({});
  return cells;
}

function weekDates(iso: string) {
  const date = fromISO(iso);
  const day = date.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + delta);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toISO(d);
  });
}

function emptyDay(): DayData {
  return { tasks: [], blocks: [], note: "", gratitude: "" };
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    today: <><path d="M4 5.5h16v14H4z"/><path d="M8 3v5M16 3v5M4 9h16"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></>,
    goals: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 4V2M20 12h2"/></>,
    habits: <><path d="M5 13l4 4L19 7"/><circle cx="12" cy="12" r="9"/></>,
    journal: <><path d="M6 3h12a2 2 0 0 1 2 2v16H8a4 4 0 0 1-4-4V5a2 2 0 0 1 2-2z"/><path d="M8 17h12M8 7h8M8 11h6"/></>,
    year: <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h2M14 8h2M8 12h2M14 12h2M8 16h2M14 16h2"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.8 1.8 0 0 0 .36 2l.06.06-2.76 2.76-.06-.06a1.8 1.8 0 0 0-2-.36 1.8 1.8 0 0 0-1.1 1.65V21h-3.8v-.09A1.8 1.8 0 0 0 9 19.27a1.8 1.8 0 0 0-2 .36l-.06.06-2.76-2.76.06-.06a1.8 1.8 0 0 0 .36-2A1.8 1.8 0 0 0 2.95 13H3v-3.8h-.05A1.8 1.8 0 0 0 4.6 8a1.8 1.8 0 0 0-.36-2l-.06-.06 2.76-2.76.06.06a1.8 1.8 0 0 0 2 .36A1.8 1.8 0 0 0 10.1 2H14v.09A1.8 1.8 0 0 0 15 3.73a1.8 1.8 0 0 0 2-.36l.06-.06 2.76 2.76-.06.06a1.8 1.8 0 0 0-.36 2A1.8 1.8 0 0 0 21.05 10H21v3.8h.05A1.8 1.8 0 0 0 19.4 15z"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    chevronLeft: <path d="M15 18l-6-6 6-6"/>,
    chevronRight: <path d="M9 18l6-6-6-6"/>,
    search: <><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    check: <path d="M5 12l4 4L19 6"/>,
    export: <><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 13v7h14v-7"/></>,
  };
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function PlannerApp() {
  const [state, setState] = useState<PlannerState>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<View>("today");
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("month");
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const d = fromISO(todayISO());
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [modal, setModal] = useState<Modal>("none");
  const [taskDraft, setTaskDraft] = useState({ title: "", time: "", priority: "" });
  const [blockDraft, setBlockDraft] = useState({ title: "", start: "09:00", end: "10:00", category: "focus" as TimeBlock["category"] });
  const [goalDraft, setGoalDraft] = useState({ title: "", category: "Personal" as Goal["category"], targetDate: "2026-12-31" });
  const [habitDraft, setHabitDraft] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setState({ ...defaultState, ...JSON.parse(raw) });
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const day = state.days[selectedDate] ?? emptyDay();
  const activeHabits = state.habits.filter(h => h.active);
  const habitForDate = state.habitLog[selectedDate] ?? {};
  const priorityTasks = [...day.tasks].filter(t => t.priority).sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9)).slice(0, 3);
  const completedTasks = day.tasks.filter(t => t.completed).length;
  const completedHabits = activeHabits.filter(h => habitForDate[h.id]).length;
  const totalProgressItems = Math.max(1, day.tasks.length + activeHabits.length);
  const progress = Math.round(((completedTasks + completedHabits) / totalProgressItems) * 100);

  const monthCells = useMemo(() => monthGrid(calendarCursor.year, calendarCursor.month), [calendarCursor]);
  const currentWeek = useMemo(() => weekDates(selectedDate), [selectedDate]);

  function mutateDay(date: string, fn: (day: DayData) => DayData) {
    setState(s => {
      const existing = s.days[date] ?? emptyDay();
      return { ...s, days: { ...s.days, [date]: fn(existing) } };
    });
  }

  function goDate(delta: number) {
    const d = fromISO(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(clampDate(toISO(d)));
  }

  function addTask() {
    const title = taskDraft.title.trim();
    if (!title) return;
    const priority = taskDraft.priority ? Number(taskDraft.priority) as 1 | 2 | 3 : undefined;
    if (priority) {
      const used = new Set((state.days[selectedDate]?.tasks ?? []).filter(t => t.priority).map(t => t.priority));
      if (used.has(priority)) {
        setToast(`Priority ${priority} is already assigned today.`);
        return;
      }
    }
    const task: Task = { id: uid("task"), title, completed: false, time: taskDraft.time || undefined, priority };
    mutateDay(selectedDate, d => ({ ...d, tasks: [...d.tasks, task] }));
    setTaskDraft({ title: "", time: "", priority: "" });
    setModal("none");
    setToast("Task added");
  }

  function toggleTask(id: string) {
    mutateDay(selectedDate, d => ({ ...d, tasks: d.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t) }));
  }

  function deleteTask(id: string) {
    mutateDay(selectedDate, d => ({ ...d, tasks: d.tasks.filter(t => t.id !== id) }));
  }

  function addBlock() {
    if (!blockDraft.title.trim()) return;
    const block: TimeBlock = { id: uid("block"), title: blockDraft.title.trim(), start: blockDraft.start, end: blockDraft.end, category: blockDraft.category };
    mutateDay(selectedDate, d => ({ ...d, blocks: [...d.blocks, block].sort((a, b) => a.start.localeCompare(b.start)) }));
    setBlockDraft({ title: "", start: "09:00", end: "10:00", category: "focus" });
    setModal("none");
    setToast("Time block added");
  }

  function toggleHabit(habitId: string, date = selectedDate) {
    setState(s => ({
      ...s,
      habitLog: {
        ...s.habitLog,
        [date]: { ...(s.habitLog[date] ?? {}), [habitId]: !(s.habitLog[date]?.[habitId]) },
      },
    }));
  }

  function addHabit() {
    if (!habitDraft.trim()) return;
    const habit: Habit = { id: uid("habit"), title: habitDraft.trim(), icon: "○", active: true };
    setState(s => ({ ...s, habits: [...s.habits, habit] }));
    setHabitDraft("");
    setModal("none");
  }

  function addGoal() {
    if (!goalDraft.title.trim()) return;
    setState(s => ({ ...s, goals: [...s.goals, { id: uid("goal"), title: goalDraft.title.trim(), category: goalDraft.category, targetDate: goalDraft.targetDate, progress: 0 }] }));
    setGoalDraft({ title: "", category: "Personal", targetDate: "2026-12-31" });
    setModal("none");
  }

  function updateGoalProgress(id: string, progressValue: number) {
    setState(s => ({ ...s, goals: s.goals.map(g => g.id === id ? { ...g, progress: Math.max(0, Math.min(100, progressValue)) } : g) }));
  }

  function setMood(score: number) {
    mutateDay(selectedDate, d => ({ ...d, mood: score }));
  }

  function exportPlanner() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantrinity-2026-27-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setToast("Backup exported");
  }

  function importPlanner(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setState({ ...defaultState, ...parsed });
        setToast("Backup restored");
      } catch {
        setToast("That backup could not be read");
      }
    };
    reader.readAsText(file);
  }

  const navItems: Array<{ key: View; label: string; icon: string }> = [
    { key: "today", label: "Today", icon: "today" },
    { key: "calendar", label: "Calendar", icon: "calendar" },
    { key: "year", label: "Year", icon: "year" },
    { key: "goals", label: "Goals", icon: "goals" },
    { key: "habits", label: "Habits", icon: "habits" },
    { key: "journal", label: "Journal", icon: "journal" },
  ];

  return (
    <main className={`app-shell theme-${state.theme}`}>
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-mark">P</div>
          <div><strong>Plantrinity</strong><span>2026–27 Planner</span></div>
        </div>

        <nav className="nav-list">
          {navItems.map(item => (
            <button key={item.key} className={`nav-item ${view === item.key ? "active" : ""}`} onClick={() => setView(item.key)}>
              <Icon name={item.icon} /> <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="year-chip">
          <span className="eyebrow">Planner range</span>
          <strong>Aug 2026 — Jul 2027</strong>
          <div className="range-line"><span /></div>
        </div>

        <button className={`nav-item ${view === "settings" ? "active" : ""}`} onClick={() => setView("settings")}>
          <Icon name="settings" /> <span>Settings</span>
        </button>

        <div className="profile-card">
          <div className="avatar">{state.name.slice(0, 1).toUpperCase()}</div>
          <div><strong>{state.name}</strong><span>Personal Planner</span></div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="date-switcher">
            <button className="icon-button" onClick={() => goDate(-1)} aria-label="Previous day"><Icon name="chevronLeft" /></button>
            <button className="date-pill" onClick={() => setView("calendar")}>{formatLong(selectedDate)}</button>
            <button className="icon-button" onClick={() => goDate(1)} aria-label="Next day"><Icon name="chevronRight" /></button>
          </div>
          <div className="top-actions">
            <button className="icon-button"><Icon name="search" /></button>
            <button className="icon-button"><Icon name="bell" /></button>
            <button className="primary-button compact" onClick={() => setModal("quick")}><Icon name="plus" /> Add</button>
          </div>
        </header>

        <div className="content-scroll">
          {view === "today" && <TodayView />}
          {view === "calendar" && <CalendarView />}
          {view === "year" && <YearView />}
          {view === "goals" && <GoalsView />}
          {view === "habits" && <HabitsView />}
          {view === "journal" && <JournalView />}
          {view === "settings" && <SettingsView />}
        </div>
      </section>

      {modal !== "none" && <ModalLayer />}
      {toast && <div className="toast"><Icon name="check" />{toast}</div>}
    </main>
  );

  function TodayView() {
    return (
      <div className="page today-page">
        <section className="hero-row">
          <div>
            <span className="eyebrow">{formatLong(selectedDate)}</span>
            <h1>{dayGreeting()}, {state.name}.</h1>
            <p>Make space for what matters. Three priorities are enough.</p>
          </div>
          <div className="progress-orb" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}>
            <div><strong>{progress}%</strong><span>Daily progress</span></div>
          </div>
        </section>

        <div className="dashboard-grid">
          <div className="main-column">
            <section className="section-block priority-section">
              <div className="section-heading">
                <div><span className="eyebrow">Focus</span><h2>Top 3 priorities</h2></div>
                <button className="text-button" onClick={() => setModal("task")}>+ Add priority</button>
              </div>
              <div className="priority-list">
                {[1,2,3].map(rank => {
                  const task = priorityTasks.find(t => t.priority === rank);
                  return task ? (
                    <div className={`priority-row ${task.completed ? "done" : ""}`} key={task.id}>
                      <button className={`check-circle ${task.completed ? "checked" : ""}`} onClick={() => toggleTask(task.id)}>{task.completed && <Icon name="check" />}</button>
                      <span className="priority-number">0{rank}</span>
                      <div className="priority-copy"><strong>{task.title}</strong><span>{task.time || "Anytime today"}</span></div>
                    </div>
                  ) : (
                    <button className="priority-row empty" key={rank} onClick={() => { setTaskDraft(d => ({ ...d, priority: String(rank) })); setModal("task"); }}>
                      <span className="empty-circle" /><span className="priority-number">0{rank}</span><span>Add a priority</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="section-block tasks-section">
              <div className="section-heading">
                <div><span className="eyebrow">Action</span><h2>Tasks</h2></div>
                <button className="text-button" onClick={() => setModal("task")}>+ New task</button>
              </div>
              {day.tasks.length ? (
                <div className="task-list">
                  {day.tasks.map(task => (
                    <div className={`task-row ${task.completed ? "done" : ""}`} key={task.id}>
                      <button className={`check-circle ${task.completed ? "checked" : ""}`} onClick={() => toggleTask(task.id)}>{task.completed && <Icon name="check" />}</button>
                      <div className="task-copy"><strong>{task.title}</strong><span>{task.priority ? `Priority ${task.priority}` : "Task"}{task.time ? ` · ${task.time}` : ""}</span></div>
                      <button className="ghost-delete" onClick={() => deleteTask(task.id)}>×</button>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="A clear list" copy="Add only what genuinely belongs to this day." action="Add task" onClick={() => setModal("task")} />}
            </section>

            <section className="section-block note-section">
              <div className="section-heading"><div><span className="eyebrow">Reflect</span><h2>Daily note</h2></div><span className="save-label">Saved automatically</span></div>
              <textarea className="journal-input" placeholder="What is worth remembering about today?" value={day.note ?? ""} onChange={e => mutateDay(selectedDate, d => ({ ...d, note: e.target.value }))} />
            </section>
          </div>

          <div className="side-column">
            <section className="section-block schedule-section">
              <div className="section-heading">
                <div><span className="eyebrow">Time</span><h2>Schedule</h2></div>
                <button className="text-button" onClick={() => setModal("block")}>+ Block time</button>
              </div>
              <div className="timeline">
                {["08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00"].map(hour => (
                  <div className="timeline-hour" key={hour}>
                    <span>{hour}</span><i />
                    {day.blocks.filter(b => b.start === hour).map(block => <div key={block.id} className={`time-card ${block.category}`}><strong>{block.title}</strong><small>{block.start}–{block.end}</small></div>)}
                  </div>
                ))}
              </div>
            </section>

            <section className="section-block habits-mini">
              <div className="section-heading"><div><span className="eyebrow">Rhythm</span><h2>Habits</h2></div><button className="text-button" onClick={() => setView("habits")}>View all</button></div>
              <div className="habit-chip-grid">
                {activeHabits.slice(0,4).map(h => <button key={h.id} onClick={() => toggleHabit(h.id)} className={`habit-chip ${habitForDate[h.id] ? "done" : ""}`}><span>{habitForDate[h.id] ? "✓" : h.icon}</span><strong>{h.title}</strong></button>)}
              </div>
            </section>

            <section className="section-block mood-section">
              <div className="section-heading"><div><span className="eyebrow">Check-in</span><h2>How are you feeling?</h2></div></div>
              <div className="mood-row">
                {moodFaces.map((face, i) => <button key={face} title={moods[i]} onClick={() => setMood(i+1)} className={day.mood === i+1 ? "selected" : ""}><span>{face}</span><small>{i+1}</small></button>)}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  function CalendarView() {
    const monthLabel = `${monthNames[calendarCursor.month]} ${calendarCursor.year}`;
    function shiftMonth(delta: number) {
      const d = new Date(calendarCursor.year, calendarCursor.month + delta, 1);
      const first = toISO(d);
      const last = toISO(new Date(d.getFullYear(), d.getMonth()+1, 0));
      if (last < PLANNER_START || first > PLANNER_END) return;
      setCalendarCursor({ year: d.getFullYear(), month: d.getMonth() });
    }
    return (
      <div className="page">
        <section className="page-title-row">
          <div><span className="eyebrow">Plan your time</span><h1>Calendar</h1><p>Move between the week and month without losing the bigger picture.</p></div>
          <div className="segmented"><button className={calendarMode === "week" ? "active" : ""} onClick={() => setCalendarMode("week")}>Week</button><button className={calendarMode === "month" ? "active" : ""} onClick={() => setCalendarMode("month")}>Month</button></div>
        </section>

        {calendarMode === "month" ? <section className="calendar-card">
          <div className="calendar-head"><button className="icon-button" onClick={() => shiftMonth(-1)}><Icon name="chevronLeft" /></button><h2>{monthLabel}</h2><button className="icon-button" onClick={() => shiftMonth(1)}><Icon name="chevronRight" /></button></div>
          <div className="weekday-row">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => <span key={d}>{d}</span>)}</div>
          <div className="month-grid">
            {monthCells.map((cell, idx) => {
              if (!cell.iso) return <div key={`e-${idx}`} className="day-cell muted" />;
              const inRange = inPlannerRange(cell.iso);
              const data = state.days[cell.iso];
              const taskCount = data?.tasks.length ?? 0;
              const completed = data?.tasks.filter(t => t.completed).length ?? 0;
              return <button key={cell.iso} disabled={!inRange} className={`day-cell ${cell.iso === selectedDate ? "selected" : ""} ${cell.iso === todayISO() ? "today" : ""}`} onClick={() => { setSelectedDate(cell.iso!); setView("today"); }}>
                <span className="day-number">{cell.day}</span>
                {data?.mood && <span className="mood-dot">{moodFaces[data.mood-1]}</span>}
                {taskCount > 0 && <span className="task-count">{completed}/{taskCount} tasks</span>}
                <div className="mini-dots">{data?.blocks.slice(0,3).map(b => <i key={b.id} className={b.category} />)}</div>
              </button>;
            })}
          </div>
        </section> : <section className="week-card">
          <div className="week-grid">
            {currentWeek.map(iso => {
              const d = fromISO(iso);
              const data = state.days[iso] ?? emptyDay();
              return <div key={iso} className={`week-day ${iso === selectedDate ? "selected" : ""}`}>
                <button className="week-date" onClick={() => { setSelectedDate(clampDate(iso)); setView("today"); }} disabled={!inPlannerRange(iso)}><span>{d.toLocaleDateString("en-US", { weekday: "short" })}</span><strong>{d.getDate()}</strong></button>
                <div className="week-priority">{data.tasks.filter(t => t.priority).slice(0,3).map(t => <div key={t.id}>{t.completed ? "✓" : "○"} {t.title}</div>)}</div>
                <div className="week-blocks">{data.blocks.map(b => <div key={b.id} className={`week-block ${b.category}`}><small>{b.start}</small>{b.title}</div>)}</div>
                <span className="week-meta">{data.tasks.filter(t => t.completed).length}/{data.tasks.length} tasks</span>
              </div>;
            })}
          </div>
        </section>}
      </div>
    );
  }

  function YearView() {
    const months = Array.from({ length: 12 }, (_, i) => {
      const start = fromISO(PLANNER_START);
      return new Date(start.getFullYear(), start.getMonth() + i, 1);
    });
    return <div className="page">
      <section className="page-title-row"><div><span className="eyebrow">August 2026 — July 2027</span><h1>Your year</h1><p>Twelve months on one page. Look for direction, not noise.</p></div></section>
      <div className="year-grid">
        {months.map(month => {
          const year = month.getFullYear(); const m = month.getMonth(); const cells = monthGrid(year, m);
          let total = 0; let done = 0;
          Object.entries(state.days).forEach(([iso, d]) => { const date = fromISO(iso); if (date.getFullYear()===year && date.getMonth()===m) { total += d.tasks.length; done += d.tasks.filter(t=>t.completed).length; }});
          return <button className="mini-month" key={`${year}-${m}`} onClick={() => { setCalendarCursor({ year, month: m }); setCalendarMode("month"); setView("calendar"); }}>
            <div className="mini-month-head"><strong>{monthNames[m]}</strong><span>{year}</span></div>
            <div className="mini-weekdays">{["M","T","W","T","F","S","S"].map((d,i)=><span key={i}>{d}</span>)}</div>
            <div className="mini-month-grid">{cells.map((cell,idx)=><span key={cell.iso ?? idx} className={cell.iso && (state.days[cell.iso]?.tasks.length ?? 0)>0 ? "has-data" : ""}>{cell.day ?? ""}</span>)}</div>
            <div className="mini-month-foot"><span>{total ? `${done}/${total} tasks completed` : "A clean month"}</span></div>
          </button>;
        })}
      </div>
    </div>;
  }

  function GoalsView() {
    return <div className="page">
      <section className="page-title-row"><div><span className="eyebrow">Direction</span><h1>Goals</h1><p>Connect the year to outcomes you can actually act on.</p></div><button className="primary-button" onClick={() => setModal("goal")}><Icon name="plus" />New goal</button></section>
      <div className="goal-overview">
        <div className="stat-card"><span>Active goals</span><strong>{state.goals.length}</strong></div>
        <div className="stat-card"><span>Average progress</span><strong>{state.goals.length ? Math.round(state.goals.reduce((a,g)=>a+g.progress,0)/state.goals.length) : 0}%</strong></div>
        <div className="stat-card"><span>Planning horizon</span><strong>12 mo</strong></div>
      </div>
      <div className="goal-list">
        {state.goals.map(goal => <article className="goal-card" key={goal.id}>
          <div className="goal-top"><span className="category-pill">{goal.category}</span><span>{fromISO(goal.targetDate).toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"})}</span></div>
          <h2>{goal.title}</h2>
          <div className="goal-progress-head"><span>Progress</span><strong>{goal.progress}%</strong></div>
          <input aria-label={`${goal.title} progress`} type="range" min="0" max="100" value={goal.progress} onChange={e => updateGoalProgress(goal.id, Number(e.target.value))} />
          <div className="goal-progress-bar"><span style={{ width: `${goal.progress}%` }} /></div>
        </article>)}
      </div>
    </div>;
  }

  function HabitsView() {
    const dates = Array.from({length: 14}, (_, i) => { const d = fromISO(selectedDate); d.setDate(d.getDate() - 13 + i); return toISO(d); }).filter(inPlannerRange);
    return <div className="page">
      <section className="page-title-row"><div><span className="eyebrow">Consistency</span><h1>Habits</h1><p>A light-touch tracker for the routines that support your year.</p></div><button className="primary-button" onClick={() => setModal("habit")}><Icon name="plus" />New habit</button></section>
      <section className="habit-board">
        <div className="habit-board-head"><div>Habit</div>{dates.map(iso => <div key={iso}><span>{fromISO(iso).toLocaleDateString("en-US", {weekday:"narrow"})}</span><strong>{fromISO(iso).getDate()}</strong></div>)}</div>
        {activeHabits.map(habit => <div className="habit-board-row" key={habit.id}><div className="habit-name"><span>{habit.icon}</span><strong>{habit.title}</strong></div>{dates.map(iso => <button key={iso} className={state.habitLog[iso]?.[habit.id] ? "checked" : ""} onClick={() => toggleHabit(habit.id, iso)}>{state.habitLog[iso]?.[habit.id] ? "✓" : ""}</button>)}</div>)}
      </section>
      <div className="habit-stats-grid">{activeHabits.map(habit => { const allDates = Object.keys(state.habitLog).filter(inPlannerRange); const done = allDates.filter(d => state.habitLog[d]?.[habit.id]).length; return <div className="stat-card" key={habit.id}><span>{habit.title}</span><strong>{done}</strong><small>completed days</small></div>; })}</div>
    </div>;
  }

  function JournalView() {
    const journalDates = Object.keys(state.days).filter(iso => (state.days[iso].note ?? "").trim() || state.days[iso].mood).sort().reverse();
    return <div className="page journal-page">
      <section className="page-title-row"><div><span className="eyebrow">Reflection</span><h1>Journal</h1><p>Small notes become a useful record of the year.</p></div></section>
      <div className="journal-layout">
        <section className="journal-editor">
          <div className="journal-date-label">{formatLong(selectedDate)}</div>
          <h2>What is worth remembering?</h2>
          <textarea value={day.note ?? ""} onChange={e => mutateDay(selectedDate, d => ({ ...d, note: e.target.value }))} placeholder="Write freely. This space is yours." />
          <h3>One thing I’m grateful for</h3>
          <textarea className="small" value={day.gratitude ?? ""} onChange={e => mutateDay(selectedDate, d => ({ ...d, gratitude: e.target.value }))} placeholder="A person, moment, lesson or small win..." />
          <div className="journal-mood-inline"><span>Mood</span>{moodFaces.map((face,i)=><button key={i} onClick={()=>setMood(i+1)} className={day.mood===i+1?"selected":""}>{face}</button>)}</div>
        </section>
        <aside className="journal-index"><div className="section-heading"><div><span className="eyebrow">Archive</span><h2>Recent entries</h2></div></div>{journalDates.length ? journalDates.slice(0,20).map(iso => <button key={iso} onClick={()=>setSelectedDate(iso)} className={selectedDate===iso?"active":""}><strong>{fromISO(iso).toLocaleDateString("en-US", {month:"short", day:"numeric"})}</strong><span>{(state.days[iso].note ?? "").slice(0,64) || "Mood check-in"}</span></button>) : <p className="muted-copy">Your written days will appear here.</p>}</aside>
      </div>
    </div>;
  }

  function SettingsView() {
    return <div className="page settings-page">
      <section className="page-title-row"><div><span className="eyebrow">Personalize</span><h1>Settings</h1><p>Keep the system yours without turning it into a control panel.</p></div></section>
      <section className="settings-group"><h2>Profile</h2><label className="setting-row"><div><strong>Your name</strong><span>Used in the daily greeting</span></div><input value={state.name} onChange={e=>setState(s=>({...s,name:e.target.value}))} /></label></section>
      <section className="settings-group"><h2>Appearance</h2><div className="theme-picker">{(["ivory","midnight","sage","rose","titanium"] as PlannerState["theme"][]).map(theme=><button key={theme} onClick={()=>setState(s=>({...s,theme}))} className={`theme-choice ${state.theme===theme?"selected":""}`}><i className={`swatch ${theme}`} /><span>{theme[0].toUpperCase()+theme.slice(1)}</span></button>)}</div></section>
      <section className="settings-group"><h2>Your data</h2><div className="data-actions"><button className="secondary-button" onClick={exportPlanner}><Icon name="export" />Export backup</button><label className="secondary-button file-label">Restore backup<input type="file" accept="application/json" onChange={e=>importPlanner(e.target.files?.[0])} /></label></div><p className="settings-note">This version stores planner data in your browser. Cloud accounts and sync are the next production layer.</p></section>
    </div>;
  }

  function EmptyState({ title, copy, action, onClick }: { title:string; copy:string; action:string; onClick:()=>void }) {
    return <div className="empty-state"><span className="empty-symbol">✦</span><strong>{title}</strong><p>{copy}</p><button className="secondary-button" onClick={onClick}>{action}</button></div>;
  }

  function ModalLayer() {
    return <div className="modal-backdrop" onMouseDown={() => setModal("none")}>
      <div className="sheet" onMouseDown={e=>e.stopPropagation()}>
        <div className="sheet-handle" />
        <button className="sheet-close" onClick={()=>setModal("none")}>×</button>
        {modal === "quick" && <>
          <span className="eyebrow">Quick add</span><h2>What would you like to add?</h2>
          <div className="quick-grid">
            <button onClick={()=>setModal("task")}><span>✓</span><strong>Task</strong><small>Something to do</small></button>
            <button onClick={()=>setModal("block")}><span>◷</span><strong>Time block</strong><small>Reserve your time</small></button>
            <button onClick={()=>setModal("goal")}><span>◎</span><strong>Goal</strong><small>Define an outcome</small></button>
            <button onClick={()=>setModal("habit")}><span>↻</span><strong>Habit</strong><small>Build a rhythm</small></button>
          </div>
        </>}
        {modal === "task" && <>
          <span className="eyebrow">{formatLong(selectedDate)}</span><h2>Add a task</h2><p className="sheet-copy">Keep it actionable. Priorities are limited to one task per rank.</p>
          <label>Task<input autoFocus value={taskDraft.title} onChange={e=>setTaskDraft(d=>({...d,title:e.target.value}))} placeholder="e.g. Finish proposal" /></label>
          <div className="field-grid"><label>Time<input type="time" value={taskDraft.time} onChange={e=>setTaskDraft(d=>({...d,time:e.target.value}))} /></label><label>Priority<select value={taskDraft.priority} onChange={e=>setTaskDraft(d=>({...d,priority:e.target.value}))}><option value="">Normal task</option><option value="1">Priority 1</option><option value="2">Priority 2</option><option value="3">Priority 3</option></select></label></div>
          <button className="primary-button full" onClick={addTask}>Add task</button>
        </>}
        {modal === "block" && <>
          <span className="eyebrow">Time blocking</span><h2>Reserve time</h2>
          <label>What are you doing?<input autoFocus value={blockDraft.title} onChange={e=>setBlockDraft(d=>({...d,title:e.target.value}))} placeholder="Deep work" /></label>
          <div className="field-grid"><label>Start<select value={blockDraft.start} onChange={e=>setBlockDraft(d=>({...d,start:e.target.value}))}>{Array.from({length:13},(_,i)=>`${String(i+7).padStart(2,"0")}:00`).map(t=><option key={t}>{t}</option>)}</select></label><label>End<select value={blockDraft.end} onChange={e=>setBlockDraft(d=>({...d,end:e.target.value}))}>{Array.from({length:14},(_,i)=>`${String(i+8).padStart(2,"0")}:00`).map(t=><option key={t}>{t}</option>)}</select></label></div>
          <label>Category<select value={blockDraft.category} onChange={e=>setBlockDraft(d=>({...d,category:e.target.value as TimeBlock["category"]}))}><option value="focus">Focus</option><option value="meeting">Meeting</option><option value="personal">Personal</option><option value="health">Health</option></select></label>
          <button className="primary-button full" onClick={addBlock}>Add to schedule</button>
        </>}
        {modal === "habit" && <><span className="eyebrow">Build consistency</span><h2>New habit</h2><label>Habit<input autoFocus value={habitDraft} onChange={e=>setHabitDraft(e.target.value)} placeholder="e.g. Walk 30 minutes" /></label><button className="primary-button full" onClick={addHabit}>Create habit</button></>}
        {modal === "goal" && <><span className="eyebrow">Direction</span><h2>New goal</h2><label>Goal<input autoFocus value={goalDraft.title} onChange={e=>setGoalDraft(d=>({...d,title:e.target.value}))} placeholder="What outcome matters?" /></label><div className="field-grid"><label>Category<select value={goalDraft.category} onChange={e=>setGoalDraft(d=>({...d,category:e.target.value as Goal["category"]}))}>{["Personal","Business","Health","Finance","Learning"].map(c=><option key={c}>{c}</option>)}</select></label><label>Target date<input min={PLANNER_START} max={PLANNER_END} type="date" value={goalDraft.targetDate} onChange={e=>setGoalDraft(d=>({...d,targetDate:e.target.value}))} /></label></div><button className="primary-button full" onClick={addGoal}>Create goal</button></>}
      </div>
    </div>;
  }
}
