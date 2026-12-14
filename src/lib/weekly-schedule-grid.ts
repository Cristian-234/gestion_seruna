import { weekdays, type WeeklyClass } from '@/lib/school-schedule';

type DaySlot = { start: string; end: string; classes: WeeklyClass[] };
type Cell = { kind: 'empty' } | { kind: 'covered' } | { kind: 'class'; rowSpan: number; classes: WeeklyClass[] };

function daySlots(classes: WeeklyClass[]) {
  const slots: DaySlot[] = [];
  for (const block of classes.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio) || a.id - b.id)) {
    const previous = slots.at(-1);
    // Keep all classes visible if imported data contains a conflict.
    if (previous && block.hora_inicio < previous.end) {
      previous.classes.push(block);
      if (block.hora_fin > previous.end) previous.end = block.hora_fin;
    } else {
      slots.push({ start: block.hora_inicio, end: block.hora_fin, classes: [block] });
    }
  }
  return slots;
}

export function weeklyScheduleGrid(classes: WeeklyClass[]) {
  const days = weekdays.map((label, index) => ({
    label, day: index + 1, slots: daySlots(classes.filter((block) => block.dia === index + 1)),
  })).filter(({ day, slots }) => day <= 5 || slots.length > 0);

  const times = [...new Set(classes.flatMap((block) => [block.hora_inicio, block.hora_fin]))].sort();
  const positions = new Map(times.map((time, index) => [time, index]));
  const rows = times.slice(0, -1).map((start, index) => ({
    start,
    end: times[index + 1],
    cells: days.map(({ slots }): Cell => {
      const slot = slots.find((candidate) => candidate.start <= start && start < candidate.end);
      if (!slot) return { kind: 'empty' };
      if (slot.start !== start) return { kind: 'covered' };
      return { kind: 'class', rowSpan: positions.get(slot.end)! - index, classes: slot.classes };
    }),
  }));
  return { days: days.map(({ day, label }) => ({ day, label })), rows };
}
