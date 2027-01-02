// Made-up bookings for ?mockuser=… on a developer's computer. Never loaded in
// production.
import { addDays, iso, tbilisiNow } from '@/lib/season';

export function mockBookings() {
  const at = (n) => iso(addDays(tbilisiNow().today, n));
  const row = (id, day, time, hours, people, total, who, extra = {}) => ({
    id: `0000000${id}-0000-4000-8000-000000000000`,
    tour_slug: 'gudauri-lessons', tour_title: 'Gudauri Ski & Snowboard Lessons', kind: 'lesson', status: 'confirmed',
    wanted_date: at(day), lesson_time: time, people, total,
    answers: { Hours: String(hours), Days: '1', 'End date': at(day), 'Your level': 'Beginner', 'SKI OR SNOWBOARD': 'SKI', 'Meeting spot': 'Bottom of Gondola 1' },
    name: `Test Guest ${id}`, phone: '+995 555 00 00 00',
    instructor_id: who, instructor_name: who, mine: who === 'Sandro', paid_at: null, ...extra,
  });
  return [
    row(1, 0, '10:00', 2, 4, 520, 'Saba', { paid_at: new Date().toISOString() }),
    row(7, -1, '13:00', 2, 1, 260, 'Gio', { no_show_at: new Date().toISOString() }),
    row(2, 0, '11:00', 3, 2, 525, 'Saba'),
    row(3, 0, '13:00', 2, 1, 260, 'Sandro'),
    row(4, 0, '15:00', 2, 3, 440, 'Luka', { status: 'new' }),
    row(5, 2, '11:00', 2, 3, 880, null, {
      tour_slug: 'bakuriani-lessons', tour_title: 'Bakuriani Ski & Snowboard Lessons',
      answers: { Hours: '2', Days: '2', 'End date': at(3), 'Your level': 'First time', 'SKI OR SNOWBOARD': 'SKI', 'Meeting spot': 'Didveli', 'Anything we should know': 'Two children, ages 8 and 11.' },
    }),
    row(6, 4, null, 1, 2, 600, null, { kind: 'trip', tour_title: 'Freeride day', answers: {} }),
  ];
}
