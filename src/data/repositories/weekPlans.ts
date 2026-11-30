import type { PlanDay } from '../../domain/models/plan';
import { db } from '../db';
import { requireUserId } from '../session';

export async function listPlan(from: string, to: string): Promise<PlanDay[]> {
  const uid = requireUserId();
  const rows = await db.weekPlans.where('[userId+date]').between([uid, from], [uid, to], true, true).toArray();
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getPlanDay(date: string): Promise<PlanDay | undefined> {
  return db.weekPlans.where('[userId+date]').equals([requireUserId(), date]).first();
}

export type PlanDayChange = Partial<Omit<PlanDay, 'id' | 'userId' | 'date'>>;

/** Crea o actualiza el día. */
export async function savePlanDay(date: string, change: PlanDayChange): Promise<void> {
  const uid = requireUserId();
  await db.transaction('rw', db.weekPlans, async () => {
    const current = await db.weekPlans.where('[userId+date]').equals([uid, date]).first();
    if (current) {
      await db.weekPlans.update(current.id, { ...change, updatedAt: Date.now() });
    } else {
      await db.weekPlans.add({
        userId: uid,
        date,
        garmentIds: null,
        occasion: 'casual',
        climate: null,
        locked: 0,
        repeatedMain: false,
        reason: null,
        ...change,
        updatedAt: Date.now(),
      } as PlanDay);
    }
  });
}

export async function savePlanDays(days: Array<{ date: string; change: PlanDayChange }>): Promise<void> {
  for (const d of days) await savePlanDay(d.date, d.change);
}
