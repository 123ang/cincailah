import { prisma } from '@/lib/prisma';

export type FightRecord = {
  /** Fights won before this one, by restaurant id. */
  wins: Record<string, number>;
  /** Winner of the fight before this one, back to defend the title. */
  championId: string | null;
};

export async function getFightRecord(groupId: string, before: Date): Promise<FightRecord> {
  const past = {
    groupId,
    modeUsed: 'we_fight',
    chosenRestaurantId: { not: null },
    createdAt: { lt: before },
  };
  const [counts, last] = await Promise.all([
    prisma.lunchDecision.groupBy({ by: ['chosenRestaurantId'], where: past, _count: true }),
    prisma.lunchDecision.findFirst({
      where: past,
      orderBy: { createdAt: 'desc' },
      select: { chosenRestaurantId: true },
    }),
  ]);
  return {
    wins: Object.fromEntries(counts.map((row) => [row.chosenRestaurantId, row._count])),
    championId: last?.chosenRestaurantId ?? null,
  };
}
