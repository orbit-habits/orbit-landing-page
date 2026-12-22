/** The habits done and due on each of the last seven days of the example. */
export const exampleDays = [
  { done: 5, total: 5 },
  { done: 4, total: 5 },
  { done: 2, total: 3 },
  { done: 0, total: 3 },
  { done: 3, total: 3 },
  { done: 4, total: 4 },
  { done: 5, total: 5 },
];

export type ExampleDay = (typeof exampleDays)[number];

const earlierDays: ExampleDay[] = [
  { done: 5, total: 5 },
  { done: 3, total: 4 },
  { done: 4, total: 4 },
  { done: 2, total: 3 },
  { done: 3, total: 3 },
  { done: 0, total: 2 },
  { done: 4, total: 5 },
];

export const exampleGoal = { target: 30, progress: 9, linkedHabitCount: 3 };

export const exampleBreakdown = [
  { habit: "dishes", cadence: "daily" },
  { habit: "laundry", cadence: "weekly" },
  { habit: "bathroom", cadence: "weekly" },
] as const;

/** The habits of the day `offset` days from today. The last seven days are `exampleDays`. Future days have none. */
export function exampleDay(offset: number): ExampleDay | undefined {
  if (offset > 0) return undefined;
  if (offset >= -6) return exampleDays[6 + offset];
  return earlierDays[-offset % earlierDays.length];
}

/** The calendar events of the day `offset` days from today with local weekday `weekday` (0 is Sunday). */
export function exampleEvents(offset: number, weekday: number) {
  const events: { name: "orbit.teamMeeting" | "orbit.dentist"; time: string }[] = [];
  if (weekday > 0 && weekday < 6) events.push({ name: "orbit.teamMeeting", time: "10:00" });
  if ((((offset + 2) % 9) + 9) % 9 === 0) events.push({ name: "orbit.dentist", time: "15:30" });
  return events;
}
