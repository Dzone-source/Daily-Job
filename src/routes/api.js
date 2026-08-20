'use strict';

const express = require('express');
const db = require('../db');
const config = require('../config');
const {
  today,
  addDays,
  startOfWeekMonday,
  formatLongDateVi,
  formatTime,
  timeRange,
  computeStreak,
  publicUser,
} = require('../lib/dates');
const { seedNewUser } = require('../lib/seed');

const WEEK_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const EVENT_COLORS = [
  'oklch(0.72 0.1 175)',
  'oklch(0.6 0.1 40)',
  'oklch(0.7 0.08 300)',
  'oklch(0.65 0.09 200)',
];

function mapTask(row) {
  return {
    id: row.id,
    title: row.title,
    emoji: row.emoji,
    date: String(row.task_date).slice(0, 10),
    startTime: formatTime(row.start_time),
    endTime: formatTime(row.end_time),
    time: timeRange(row.start_time, row.end_time) || 'Cả ngày',
    done: Boolean(row.done),
    checkmark: row.done ? '✓' : '',
    strike: row.done ? 'line-through' : 'none',
  };
}

function mapEvent(row) {
  const date = String(row.event_date).slice(0, 10);
  let time = row.all_day ? `Cả ngày · ${formatLongDateVi(date)}` : `${timeRange(row.start_time, row.end_time)} · ${formatLongDateVi(date)}`;
  if (!row.all_day && !row.start_time) time = formatLongDateVi(date);
  return {
    id: row.id,
    title: row.title,
    date,
    startTime: formatTime(row.start_time),
    endTime: formatTime(row.end_time),
    allDay: Boolean(row.all_day),
    color: row.color,
    time,
  };
}

function mapNote(row) {
  return {
    id: row.id,
    text: row.text,
    createdAt: row.created_at,
  };
}

async function userDatesWithDone(userId) {
  const rows = await db.query(
    `SELECT DISTINCT DATE_FORMAT(task_date, '%Y-%m-%d') AS d
     FROM tasks WHERE user_id = ? AND done = 1`,
    [userId]
  );
  return rows.map((r) => r.d);
}

async function awardPoints(userId, amount) {
  await db.query('UPDATE users SET points = points + ? WHERE id = ?', [amount, userId]);
}

function apiRouter() {
  const router = express.Router();

  router.get('/me', async (req, res, next) => {
    try {
      res.json({
        user: publicUser(req.user),
        googleEnabled: config.google.enabled,
        demoEnabled: config.allowDemoLogin,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me', async (req, res, next) => {
    try {
      const { name, role, avatarEmoji, onboarded } = req.body || {};
      const fields = [];
      const params = [];
      if (typeof name === 'string' && name.trim()) {
        fields.push('name = ?');
        params.push(name.trim().slice(0, 120));
      }
      if (role === 'student' || role === 'worker') {
        fields.push('role = ?');
        params.push(role);
      }
      if (typeof avatarEmoji === 'string' && avatarEmoji.trim()) {
        fields.push('avatar_emoji = ?');
        params.push(avatarEmoji.trim().slice(0, 8));
      }
      if (onboarded === true || onboarded === 1) {
        fields.push('onboarded = 1');
      }
      if (!fields.length) {
        return res.json({ user: publicUser(req.user) });
      }
      params.push(req.user.id);
      await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
      const rows = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
      req.user = rows[0];
      res.json({ user: publicUser(rows[0]) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/dashboard', async (req, res, next) => {
    try {
      const tz = config.tz;
      const day = today(tz);
      const weekStart = startOfWeekMonday(day);
      const weekEnd = addDays(weekStart, 6);
      const userId = req.user.id;

      const [todayTasks, weekTasks, weekEvents, notes, focusToday, doneDates] = await Promise.all([
        db.query('SELECT * FROM tasks WHERE user_id = ? AND task_date = ? ORDER BY start_time IS NULL, start_time, id', [
          userId,
          day,
        ]),
        db.query(
          'SELECT * FROM tasks WHERE user_id = ? AND task_date BETWEEN ? AND ?',
          [userId, weekStart, weekEnd]
        ),
        db.query(
          'SELECT * FROM events WHERE user_id = ? AND event_date BETWEEN ? AND ? ORDER BY event_date, start_time IS NULL, start_time',
          [userId, weekStart, weekEnd]
        ),
        db.query('SELECT * FROM notes WHERE user_id = ? ORDER BY created_at DESC LIMIT 12', [userId]),
        db.query(
          `SELECT COUNT(*) AS n FROM pomodoro_sessions
           WHERE user_id = ? AND kind = 'focus' AND completed = 1
             AND DATE(started_at) = ?`,
          [userId, day]
        ),
        userDatesWithDone(userId),
      ]);

      const weekDays = WEEK_LABELS.map((label, i) => {
        const date = addDays(weekStart, i);
        const isToday = date === day;
        const hasDone = doneDates.includes(date);
        return {
          label,
          num: Number(date.slice(8, 10)),
          date,
          isToday,
          bg: isToday ? 'oklch(0.72 0.1 175)' : 'oklch(0.97 0.01 175)',
          textColor: isToday ? '#fff' : 'oklch(0.45 0.03 175)',
          dotColor: hasDone ? 'oklch(0.6 0.1 40)' : 'oklch(0.9 0.02 175)',
        };
      });

      const doneWeek = weekTasks.filter((t) => t.done).length;
      const totalWeek = weekTasks.length;
      const remainingWeek = totalWeek - doneWeek;
      const percent = totalWeek ? Math.round((doneWeek / totalWeek) * 100) : 0;
      const doneToday = todayTasks.filter((t) => t.done).length;

      res.json({
        user: publicUser(req.user),
        greeting: `Chào ${req.user.name.split(' ').slice(-2).join(' ') || req.user.name} 👋`,
        subtitle: `${formatLongDateVi(day)} · Hôm nay bạn có ${todayTasks.length} việc cần làm`,
        today: day,
        weekStart,
        streak: computeStreak(doneDates, day),
        points: req.user.points,
        todayTasks: todayTasks.map(mapTask),
        doneToday,
        totalToday: todayTasks.length,
        weekDays,
        events: weekEvents.map(mapEvent),
        notes: notes.map(mapNote),
        stats: {
          percent,
          doneWeek,
          remainingWeek,
          totalWeek,
          focusToday: Number(focusToday[0]?.n || 0),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/tasks', async (req, res, next) => {
    try {
      const date = req.query.date || today(config.tz);
      const rows = await db.query(
        'SELECT * FROM tasks WHERE user_id = ? AND task_date = ? ORDER BY start_time IS NULL, start_time, id',
        [req.user.id, date]
      );
      res.json({ date, tasks: rows.map(mapTask) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/tasks', async (req, res, next) => {
    try {
      const { title, emoji, date, startTime, endTime } = req.body || {};
      if (!title || !String(title).trim()) {
        return res.status(400).json({ error: 'Thiếu tiêu đề công việc' });
      }
      const result = await db.query(
        `INSERT INTO tasks (user_id, title, emoji, task_date, start_time, end_time)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          String(title).trim().slice(0, 255),
          (emoji && String(emoji).trim().slice(0, 8)) || '📌',
          date || today(config.tz),
          startTime || null,
          endTime || null,
        ]
      );
      const rows = await db.query('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
      res.status(201).json({ task: mapTask(rows[0]) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/tasks/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const rows = await db.query('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (!rows[0]) return res.status(404).json({ error: 'Không tìm thấy công việc' });
      const current = rows[0];
      const { title, emoji, date, startTime, endTime, done } = req.body || {};
      let nextDone = current.done;
      let doneAt = current.done_at;
      if (typeof done === 'boolean') {
        nextDone = done ? 1 : 0;
        doneAt = done ? new Date() : null;
        if (done && !current.done) await awardPoints(req.user.id, 10);
        if (!done && current.done) await awardPoints(req.user.id, -10);
      }
      await db.query(
        `UPDATE tasks SET
           title = ?, emoji = ?, task_date = ?, start_time = ?, end_time = ?, done = ?, done_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          title != null ? String(title).trim().slice(0, 255) : current.title,
          emoji != null ? String(emoji).trim().slice(0, 8) : current.emoji,
          date || current.task_date,
          startTime !== undefined ? startTime || null : current.start_time,
          endTime !== undefined ? endTime || null : current.end_time,
          nextDone,
          doneAt,
          id,
          req.user.id,
        ]
      );
      const updated = await db.query('SELECT * FROM tasks WHERE id = ?', [id]);
      const user = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
      req.user = user[0];
      res.json({ task: mapTask(updated[0]), points: user[0].points });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/tasks/:id', async (req, res, next) => {
    try {
      const result = await db.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [
        Number(req.params.id),
        req.user.id,
      ]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Không tìm thấy công việc' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/events', async (req, res, next) => {
    try {
      const from = req.query.from || startOfWeekMonday(today(config.tz));
      const to = req.query.to || addDays(from, 6);
      const rows = await db.query(
        'SELECT * FROM events WHERE user_id = ? AND event_date BETWEEN ? AND ? ORDER BY event_date, start_time IS NULL, start_time',
        [req.user.id, from, to]
      );
      res.json({ from, to, events: rows.map(mapEvent) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/events', async (req, res, next) => {
    try {
      const { title, date, startTime, endTime, allDay, color } = req.body || {};
      if (!title || !String(title).trim()) {
        return res.status(400).json({ error: 'Thiếu tiêu đề sự kiện' });
      }
      const result = await db.query(
        `INSERT INTO events (user_id, title, event_date, start_time, end_time, all_day, color)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          String(title).trim().slice(0, 255),
          date || today(config.tz),
          allDay ? null : startTime || null,
          allDay ? null : endTime || null,
          allDay ? 1 : 0,
          color || EVENT_COLORS[Math.floor(Math.random() * EVENT_COLORS.length)],
        ]
      );
      const rows = await db.query('SELECT * FROM events WHERE id = ?', [result.insertId]);
      res.status(201).json({ event: mapEvent(rows[0]) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/events/:id', async (req, res, next) => {
    try {
      const result = await db.query('DELETE FROM events WHERE id = ? AND user_id = ?', [
        Number(req.params.id),
        req.user.id,
      ]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Không tìm thấy sự kiện' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/notes', async (req, res, next) => {
    try {
      const rows = await db.query('SELECT * FROM notes WHERE user_id = ? ORDER BY created_at DESC', [
        req.user.id,
      ]);
      res.json({ notes: rows.map(mapNote) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/notes', async (req, res, next) => {
    try {
      const text = String(req.body?.text || '').trim();
      if (!text) return res.status(400).json({ error: 'Ghi chú trống' });
      const result = await db.query('INSERT INTO notes (user_id, text) VALUES (?, ?)', [
        req.user.id,
        text.slice(0, 500),
      ]);
      const rows = await db.query('SELECT * FROM notes WHERE id = ?', [result.insertId]);
      res.status(201).json({ note: mapNote(rows[0]) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/notes/:id', async (req, res, next) => {
    try {
      const result = await db.query('DELETE FROM notes WHERE id = ? AND user_id = ?', [
        Number(req.params.id),
        req.user.id,
      ]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Không tìm thấy ghi chú' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/pomodoro', async (req, res, next) => {
    try {
      const kind = ['focus', 'short_break', 'long_break'].includes(req.body?.kind)
        ? req.body.kind
        : 'focus';
      const duration = Number(req.body?.durationSeconds) || (kind === 'focus' ? 1500 : kind === 'long_break' ? 900 : 300);
      const completed = req.body?.completed ? 1 : 0;
      const result = await db.query(
        `INSERT INTO pomodoro_sessions (user_id, kind, duration_seconds, completed, started_at, ended_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, kind, duration, completed, new Date(), completed ? new Date() : null]
      );
      if (completed && kind === 'focus') {
        await awardPoints(req.user.id, 5);
      }
      const user = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
      req.user = user[0];
      res.status(201).json({ id: result.insertId, points: user[0].points });
    } catch (err) {
      next(err);
    }
  });

  router.get('/stats', async (req, res, next) => {
    try {
      const day = today(config.tz);
      const weekStart = startOfWeekMonday(day);
      const weekEnd = addDays(weekStart, 6);
      const monthStart = `${day.slice(0, 8)}01`;
      const userId = req.user.id;

      const [weekTasks, monthTasks, focusWeek, doneDates] = await Promise.all([
        db.query('SELECT done FROM tasks WHERE user_id = ? AND task_date BETWEEN ? AND ?', [
          userId,
          weekStart,
          weekEnd,
        ]),
        db.query('SELECT done, DATE_FORMAT(task_date, "%Y-%m-%d") AS d FROM tasks WHERE user_id = ? AND task_date >= ?', [
          userId,
          monthStart,
        ]),
        db.query(
          `SELECT COUNT(*) AS n FROM pomodoro_sessions
           WHERE user_id = ? AND kind = 'focus' AND completed = 1 AND started_at >= ?`,
          [userId, weekStart]
        ),
        userDatesWithDone(userId),
      ]);

      const byDay = {};
      for (let i = 0; i < 7; i += 1) {
        byDay[addDays(weekStart, i)] = { total: 0, done: 0 };
      }
      // week task counts need actual dates — fetch again with dates
      const weekDetail = await db.query(
        'SELECT done, DATE_FORMAT(task_date, "%Y-%m-%d") AS d FROM tasks WHERE user_id = ? AND task_date BETWEEN ? AND ?',
        [userId, weekStart, weekEnd]
      );
      for (const row of weekDetail) {
        if (!byDay[row.d]) byDay[row.d] = { total: 0, done: 0 };
        byDay[row.d].total += 1;
        if (row.done) byDay[row.d].done += 1;
      }

      res.json({
        streak: computeStreak(doneDates, day),
        points: req.user.points,
        week: {
          total: weekTasks.length,
          done: weekTasks.filter((t) => t.done).length,
          byDay,
          focusSessions: Number(focusWeek[0]?.n || 0),
        },
        month: {
          total: monthTasks.length,
          done: monthTasks.filter((t) => t.done).length,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset-demo', async (req, res, next) => {
    try {
      if (!config.allowDemoLogin) return res.status(403).json({ error: 'Không cho phép' });
      const userId = req.user.id;
      await db.query('DELETE FROM tasks WHERE user_id = ?', [userId]);
      await db.query('DELETE FROM events WHERE user_id = ?', [userId]);
      await db.query('DELETE FROM notes WHERE user_id = ?', [userId]);
      await db.query('DELETE FROM pomodoro_sessions WHERE user_id = ?', [userId]);
      await db.query('UPDATE users SET points = 0 WHERE id = ?', [userId]);
      await seedNewUser(db, userId, req.user.role, config.tz);
      const user = await db.query('SELECT * FROM users WHERE id = ?', [userId]);
      req.user = user[0];
      res.json({ ok: true, user: publicUser(user[0]) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { apiRouter, mapTask };
