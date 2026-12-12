
import { open } from '@op-engineering/op-sqlite';
import type { Alarm, Day, ActivityType } from '../types/alarm';

export interface RegisteredObject {
  id: number;
  name: string;
  imagePath: string;
  createdAt: string;
  embedding: number[] | null;
}

export const db = open({ name: 'smartalarm.sqlite' });

export async function initializeDatabase() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS alarms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      time TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      repeat_days TEXT NOT NULL,
      wallpaper TEXT NOT NULL,
      sound_name TEXT NOT NULL,
      sound_uri TEXT,
      activity TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS registered_objects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      image_path TEXT NOT NULL,
      embedding TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migration: add embedding column to existing databases
  const columns = await db.execute(
    'PRAGMA table_info(registered_objects)'
  );

  const embeddingColumnExists = columns.rows.some(
    (column: any) => column.name === 'embedding'
  );

  if (!embeddingColumnExists) {
    await db.execute(
      'ALTER TABLE registered_objects ADD COLUMN embedding TEXT'
    );
  }
}

export async function getAlarms(): Promise<Alarm[]> {
  const result = await db.execute(
    'SELECT * FROM alarms ORDER BY time ASC'
  );

  return result.rows.map((row: any) => ({
    id: row.id,
    time: row.time,
    enabled: Boolean(row.enabled),
    repeatDays: JSON.parse(row.repeat_days) as Day[],
    wallpaper: row.wallpaper,
    soundName: row.sound_name,
    soundUri: row.sound_uri,
    activity: row.activity as ActivityType,
  }));
}

export async function addAlarm(
  alarm: Omit<Alarm, 'id'>
): Promise<number> {
  await db.execute(
    `INSERT INTO alarms
    (time, enabled, repeat_days, wallpaper,
     sound_name, sound_uri, activity)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      alarm.time,
      alarm.enabled ? 1 : 0,
      JSON.stringify(alarm.repeatDays),
      alarm.wallpaper,
      alarm.soundName,
      alarm.soundUri,
      alarm.activity,
    ]
  );

  const result = await db.execute(
    'SELECT last_insert_rowid() AS id'
  );

  return Number(result.rows[0].id);
}

export async function updateAlarm(alarm: Alarm) {
  await db.execute(
    `UPDATE alarms SET
      time = ?,
      enabled = ?,
      repeat_days = ?,
      wallpaper = ?,
      sound_name = ?,
      sound_uri = ?,
      activity = ?
     WHERE id = ?`,
    [
      alarm.time,
      alarm.enabled ? 1 : 0,
      JSON.stringify(alarm.repeatDays),
      alarm.wallpaper,
      alarm.soundName,
      alarm.soundUri,
      alarm.activity,
      alarm.id,
    ]
  );
}

export async function deleteAlarm(id: number) {
  await db.execute(
    'DELETE FROM alarms WHERE id = ?',
    [id]
  );
}

// Object registration

export async function addRegisteredObject(
  name: string,
  imagePath: string,
  embedding: number[] | null = null
): Promise<number> {
  await db.execute(
    `INSERT INTO registered_objects
     (name, image_path, embedding)
     VALUES (?, ?, ?)`,
    [
      name,
      imagePath,
      embedding ? JSON.stringify(embedding) : null,
    ]
  );

  const result = await db.execute(
    'SELECT last_insert_rowid() AS id'
  );

  return Number(result.rows[0].id);
}

export async function getRegisteredObjects(): Promise<RegisteredObject[]> {
  const result = await db.execute(
    'SELECT * FROM registered_objects ORDER BY created_at DESC'
  );

  return result.rows.map((row: any) => ({
    id: Number(row.id),
    name: row.name,
    imagePath: row.image_path,
    createdAt: row.created_at,
    embedding: row.embedding
      ? JSON.parse(row.embedding) as number[]
      : null,
  }));
}

export async function updateRegisteredObjectEmbedding(
  id: number,
  embedding: number[]
) {
  await db.execute(
    'UPDATE registered_objects SET embedding = ? WHERE id = ?',
    [JSON.stringify(embedding), id]
  );
}

export async function deleteRegisteredObject(id: number) {
  await db.execute(
    'DELETE FROM registered_objects WHERE id = ?',
    [id]
  );
}
