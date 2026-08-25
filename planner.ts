export const PLANNER_START = "2026-08-01";
export const PLANNER_END = "2027-07-31";

export type Task = {
  id: string;
  title: string;
  completed: boolean;
  priority?: 1 | 2 | 3;
  time?: string;
};

export type TimeBlock = {
  id: string;
  title: string;
  start: string;
  end: string;
  category: "focus" | "meeting" | "personal" | "health";
};

export type DayData = {
  tasks: Task[];
  blocks: TimeBlock[];
  mood?: number;
  note?: string;
  gratitude?: string;
};

export type Habit = {
  id: string;
  title: string;
  icon: string;
  active: boolean;
};

export type Goal = {
  id: string;
  title: string;
  category: "Personal" | "Business" | "Health" | "Finance" | "Learning";
  targetDate: string;
  progress: number;
};

export type PlannerState = {
  days: Record<string, DayData>;
  habits: Habit[];
  habitLog: Record<string, Record<string, boolean>>;
  goals: Goal[];
  theme: "ivory" | "midnight" | "sage" | "rose" | "titanium";
  name: string;
};

export const defaultState: PlannerState = {
  days: {},
  habits: [
    { id: "water", title: "Hydrate", icon: "◌", active: true },
    { id: "move", title: "Move", icon: "↗", active: true },
    { id: "read", title: "Read", icon: "□", active: true },
    { id: "reflect", title: "Reflect", icon: "✦", active: true },
  ],
  habitLog: {},
  goals: [
    { id: "g1", title: "Finish one meaningful project", category: "Business", targetDate: "2026-12-31", progress: 35 },
    { id: "g2", title: "Build a consistent health routine", category: "Health", targetDate: "2027-03-31", progress: 20 },
    { id: "g3", title: "Create a stronger financial buffer", category: "Finance", targetDate: "2027-07-31", progress: 15 },
  ],
  theme: "ivory",
  name: "Haris",
};

export const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function toISO(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatLong(iso: string) {
  return fromISO(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function inPlannerRange(iso: string) {
  return iso >= PLANNER_START && iso <= PLANNER_END;
}
