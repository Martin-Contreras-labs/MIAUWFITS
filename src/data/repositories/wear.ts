import type { WearLog } from '../../domain/models/outfit';
import { localISODate } from '../../domain/usage';
import { db } from '../db';
import { requireUserId } from '../session';

export async function listWearLogs(): Promise<WearLog[]> {
  return db.wearLog.where('userId').equals(requireUserId()).toArray();
}

/** Registro de hoy de un outfit, si existe. */
export async function todayLogFor(outfitId: number, today = localISODate()): Promise<WearLog | null> {
  const logs = await listWearLogs();
  return logs.find((l) => l.outfitId === outfitId && l.date === today) ?? null;
}

/** "Lo usé hoy": registra el outfit con sus prendas. No duplica si ya estaba registrado hoy. */
export async function logOutfitWorn(outfitId: number, garmentIds: number[], today = localISODate()): Promise<void> {
  const existing = await todayLogFor(outfitId, today);
  if (existing) return;
  await db.wearLog.add({ userId: requireUserId(), date: today, outfitId, garmentIds: [...new Set(garmentIds)] } as WearLog);
}

export async function undoWearLog(id: number): Promise<void> {
  const log = await db.wearLog.get(id);
  if (log?.userId === requireUserId()) await db.wearLog.delete(id);
}
