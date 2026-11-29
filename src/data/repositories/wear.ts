import type { WearLog } from '../../domain/models/outfit';
import { localISODate } from '../../domain/usage';
import { db } from '../db';

export async function listWearLogs(): Promise<WearLog[]> {
  return db.wearLog.toArray();
}

/** Registro de hoy de un outfit, si existe. */
export async function todayLogFor(outfitId: number, today = localISODate()): Promise<WearLog | null> {
  const logs = await db.wearLog.toArray();
  return logs.find((l) => l.outfitId === outfitId && l.date === today) ?? null;
}

/** "Lo usé hoy": registra el outfit con sus prendas. No duplica si ya estaba registrado hoy. */
export async function logOutfitWorn(outfitId: number, garmentIds: number[], today = localISODate()): Promise<void> {
  const existing = await todayLogFor(outfitId, today);
  if (existing) return;
  await db.wearLog.add({ date: today, outfitId, garmentIds: [...new Set(garmentIds)] } as WearLog);
}

export async function undoWearLog(id: number): Promise<void> {
  await db.wearLog.delete(id);
}
