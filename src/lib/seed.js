'use strict';

const { today, addDays } = require('./dates');

const STUDENT_SEED = {
  tasks: [
    { title: 'Ôn tập chương 3 Giải tích', emoji: '📚', start: '08:00', end: '09:30', done: 1 },
    { title: 'Nộp bài tập nhóm Marketing', emoji: '👥', start: '10:00', end: '11:00', done: 1 },
    { title: 'Đọc 20 trang sách "Tư duy nhanh và chậm"', emoji: '📖', start: '14:00', end: '15:00', done: 0 },
    { title: 'Tập gym buổi chiều', emoji: '🏋️', start: '17:30', end: '18:30', done: 0 },
    { title: 'Chuẩn bị slide thuyết trình', emoji: '💻', start: '20:00', end: '21:30', done: 0 },
  ],
  notes: [
    'Nhớ mua sổ tay mới cho học kỳ sau 🛍️',
    'Hỏi cô Lan về hạn nộp báo cáo thực tập',
    'Ý tưởng đồ án: app học từ vựng bằng flashcard',
  ],
  events: [
    { title: 'Họp nhóm đồ án', offset: 1, start: '15:00', end: '16:30', color: 'oklch(0.72 0.1 175)' },
    { title: 'Kiểm tra giữa kỳ Toán', offset: 4, start: '09:00', end: '10:30', color: 'oklch(0.6 0.1 40)' },
    { title: 'Sinh nhật bạn cùng lớp', offset: 3, allDay: 1, color: 'oklch(0.7 0.08 300)' },
  ],
};

const WORKER_SEED = {
  tasks: [
    { title: 'Stand-up team buổi sáng', emoji: '☕', start: '09:00', end: '09:15', done: 1 },
    { title: 'Review pull request sprint', emoji: '💻', start: '10:00', end: '11:30', done: 1 },
    { title: 'Gửi báo cáo tuần cho quản lý', emoji: '📊', start: '14:00', end: '15:00', done: 0 },
    { title: 'Gọi khách hàng A — follow up', emoji: '📞', start: '16:00', end: '16:30', done: 0 },
    { title: 'Đi bộ giải lao 20 phút', emoji: '🚶', start: '17:30', end: '17:50', done: 0 },
  ],
  notes: [
    'Chuẩn bị agenda họp Monday sync',
    'Nhắc kế toán về hóa đơn tháng này',
    'Ý tưởng: checklist onboard nhân sự mới',
  ],
  events: [
    { title: 'Họp sprint planning', offset: 1, start: '15:00', end: '16:30', color: 'oklch(0.72 0.1 175)' },
    { title: 'Deadline báo cáo Q3', offset: 2, start: '17:00', end: '17:00', color: 'oklch(0.6 0.1 40)' },
    { title: 'Team building', offset: 3, allDay: 1, color: 'oklch(0.7 0.08 300)' },
  ],
};

async function seedNewUser(db, userId, role, tz) {
  const pack = role === 'worker' ? WORKER_SEED : STUDENT_SEED;
  const day = today(tz);

  for (const task of pack.tasks) {
    await db.query(
      `INSERT INTO tasks (user_id, title, emoji, task_date, start_time, end_time, done, done_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        task.title,
        task.emoji,
        day,
        task.start,
        task.end,
        task.done,
        task.done ? new Date() : null,
      ]
    );
  }

  for (const text of pack.notes) {
    await db.query('INSERT INTO notes (user_id, text) VALUES (?, ?)', [userId, text]);
  }

  for (const ev of pack.events) {
    await db.query(
      `INSERT INTO events (user_id, title, event_date, start_time, end_time, all_day, color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        ev.title,
        addDays(day, ev.offset || 0),
        ev.start || null,
        ev.end || null,
        ev.allDay ? 1 : 0,
        ev.color,
      ]
    );
  }

  // A few completed days so the streak widget is not empty.
  await db.query('UPDATE users SET points = 62 WHERE id = ? AND points = 0', [userId]);
}

module.exports = { seedNewUser };
