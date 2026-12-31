import { lineCode } from "./prefix.ts";
import type { Job, PartsOrder, PurchaseOrder } from "./types.ts";

export const DAY_GOAL = 8;
export const WEEK_GOAL = 40;

export type DayBar = { key: string; label: string; hours: number; billed: number; warranty: number; afterHours: number; nonBillable: number };

export type TechHours = {
  userId: string;
  name: string;
  code: string;
  today: number;
  week: number;
  total: number;
  warranty: number;
  afterHours: number;
  nonBillable: number;
  pending: number;
  closed: number;
  days: DayBar[];
};

export type DeskCounts = {
  userId: string;
  name: string;
  code: string;
  created: number;
  linked: number;
  parts: number;
  purchaseOrders: number;
  todayTasks: number;
  typicalDay: number;
};

type Person = { userId: string; name: string; role: string; shortCode: string };

const LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function weekBars(now: Date): DayBar[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = start.getDay();
  start.setDate(start.getDate() + (weekday === 0 ? -6 : 1 - weekday));
  return LABELS.map((label, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { key: dayKey(date), label, hours: 0, billed: 0, warranty: 0, afterHours: 0, nonBillable: 0 };
  });
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function laborHoursFor(member: Person, jobs: Job[], days: DayBar[], todayKey: string, weekKeys: Set<string>): TechHours {
  const code = lineCode(member.shortCode);
  const bars = days.map((day) => ({ ...day, hours: 0, billed: 0, warranty: 0, afterHours: 0, nonBillable: 0 }));
  let total = 0;
  let warranty = 0;
  let afterHours = 0;
  for (const job of jobs) {
    if (job.status === "void") continue;
    for (const line of job.labor) {
      if (lineCode(line.addedBy) !== code || !line.description.trim() || line.hours <= 0) continue;
      const stamp = line.addedAt || job.startedAt || job.createdAt;
      const date = new Date(stamp);
      if (Number.isNaN(date.getTime())) continue;
      total += line.hours;
      if (line.warranty) warranty += line.hours;
      if (line.afterHours) afterHours += line.hours;
      const key = dayKey(date);
      const bar = bars.find((item) => item.key === key);
      if (bar && weekKeys.has(key)) {
        bar.hours = round1(bar.hours + line.hours);
        if (line.warranty) bar.warranty = round1(bar.warranty + line.hours);
        else if (line.afterHours) bar.afterHours = round1(bar.afterHours + line.hours);
        else bar.billed = round1(bar.billed + line.hours);
      }
    }
  }
  return {
    userId: member.userId,
    name: member.name || code,
    code,
    today: bars.find((day) => day.key === todayKey)?.hours ?? 0,
    week: round1(bars.reduce((sum, day) => sum + day.hours, 0)),
    total: round1(total),
    warranty: round1(warranty),
    afterHours: round1(afterHours),
    pending: jobs.filter((job) => job.assignedUserId === member.userId && job.status === "pending").length,
    closed: jobs.filter((job) => job.assignedUserId === member.userId && job.status === "completed").length,
    days: bars,
  };
}

export function hoursBoard(jobs: Job[], partsOrders: PartsOrder[], purchaseOrders: PurchaseOrder[], members: Person[], nonBillable: { userId: string; day: string; hours: number }[] = [], now = new Date()): { techs: TechHours[]; admins: TechHours[]; dispatcherHours: TechHours[]; dispatchers: DeskCounts[]; todayKey: string } {
  const days = weekBars(now);
  const todayKey = dayKey(now);
  const weekKeys = new Set(days.map((day) => day.key));
  const techs = members
    .filter((member) => member.role === "tech" && lineCode(member.shortCode))
    .map((member) => laborHoursFor(member, jobs, days, todayKey, weekKeys));
  const admins = members
    .filter((member) => member.role === "owner" && lineCode(member.shortCode))
    .map((member) => laborHoursFor(member, jobs, days, todayKey, weekKeys));
  const dispatcherHours = members
    .filter((member) => member.role === "dispatcher" && lineCode(member.shortCode))
    .map((member) => laborHoursFor(member, jobs, days, todayKey, weekKeys));
  const dispatchers = members
    .filter((member) => member.role === "dispatcher" && lineCode(member.shortCode))
    .map((member) => {
      const code = lineCode(member.shortCode);
      const dayTotals = new Map<string, number>();
      const bump = (stamp: string | null | undefined) => {
        if (!stamp) return;
        const date = new Date(stamp);
        if (Number.isNaN(date.getTime())) return;
        const key = dayKey(date);
        dayTotals.set(key, (dayTotals.get(key) ?? 0) + 1);
      };
      for (const job of jobs) {
        if (lineCode(job.creatorInitials) === code) bump(job.createdAt);
        if (lineCode(job.linkedBy) === code && job.assignedUserId) bump(job.createdAt);
      }
      for (const order of partsOrders) if (lineCode(order.creatorInitials) === code) bump(order.createdAt);
      for (const order of purchaseOrders) if (lineCode(order.creatorInitials) === code) bump(order.createdAt);
      const past = [];
      for (let i = 1; i <= 7; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        past.push(dayTotals.get(dayKey(d)) ?? 0);
      }
      const typical = past.length ? Math.round((past.reduce((a, b) => a + b, 0) / past.length) * 10) / 10 : 0;
      return {
        userId: member.userId,
        name: member.name || code,
        code,
        created: jobs.filter((job) => lineCode(job.creatorInitials) === code).length,
        linked: jobs.filter((job) => lineCode(job.linkedBy) === code && job.assignedUserId).length,
        parts: partsOrders.filter((order) => lineCode(order.creatorInitials) === code).length,
        purchaseOrders: purchaseOrders.filter((order) => lineCode(order.creatorInitials) === code).length,
        todayTasks: dayTotals.get(todayKey) ?? 0,
        typicalDay: typical,
      };
    });
  for (const list of [techs, admins, dispatcherHours]) {
    for (const person of list) {
      const mine = nonBillable.filter((entry) => entry.userId === person.userId);
      let extra = 0;
      for (const entry of mine) {
        extra += entry.hours;
        const bar = person.days.find((day) => day.key === entry.day);
        if (bar) {
          bar.nonBillable = round1(bar.nonBillable + entry.hours);
          bar.hours = round1(bar.hours + entry.hours);
        }
      }
      person.nonBillable = round1(extra);
      person.today = round1((person.days.find((day) => day.key === todayKey)?.hours ?? 0));
      person.week = round1(person.days.reduce((sum, day) => sum + day.hours, 0));
      person.total = round1(person.total + extra);
    }
  }
  return { techs, admins, dispatcherHours, dispatchers, todayKey };
}

export type DayLine = {
  jobId: string;
  number: number;
  initials: string;
  company: string;
  hours: number;
  description: string;
  nonBillableId?: string;
};

export type TechDay = {
  userId: string;
  name: string;
  code: string;
  hours: number;
  nonBillable: number;
  lines: DayLine[];
};

export function hoursOnDay(jobs: Job[], members: Person[], day: string, nonBillable: { id: string; userId: string; day: string; hours: number; description: string }[] = []): TechDay[] {
  return members
    .filter((member) => (member.role === "tech" || member.role === "owner") && lineCode(member.shortCode))
    .map((member) => {
      const code = lineCode(member.shortCode);
      const lines: DayLine[] = [];
      for (const job of jobs) {
        if (job.status === "void") continue;
        for (const line of job.labor) {
          if (lineCode(line.addedBy) !== code || !line.description.trim() || line.hours <= 0) continue;
          const stamp = line.addedAt || job.startedAt || job.createdAt;
          const date = new Date(stamp);
          if (Number.isNaN(date.getTime()) || dayKey(date) !== day) continue;
          lines.push({
            jobId: job.id,
            number: job.number,
            initials: job.creatorInitials,
            company: job.company || job.customerName,
            hours: line.hours,
            description: line.description.trim(),
          });
        }
      }
      const extras = nonBillable.filter((entry) => entry.userId === member.userId && entry.day === day);
      for (const entry of extras) {
        lines.push({
          jobId: "",
          number: 0,
          initials: "",
          company: "Non-billable",
          hours: entry.hours,
          description: entry.description,
          nonBillableId: entry.id,
        });
      }
      return {
        userId: member.userId,
        name: member.name || code,
        code,
        hours: round1(lines.reduce((sum, line) => sum + line.hours, 0)),
        nonBillable: round1(extras.reduce((sum, entry) => sum + entry.hours, 0)),
        lines,
      };
    });
}

export function hoursFor(board: ReturnType<typeof hoursBoard>, userId: string, code: string): TechHours | null {
  return board.techs.find((person) => person.userId === userId) ?? board.admins.find((person) => person.userId === userId) ?? board.techs.find((person) => person.code === lineCode(code)) ?? board.admins.find((person) => person.code === lineCode(code)) ?? null;
}
