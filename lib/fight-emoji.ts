/** What people can throw at each other during a fight. */
export const FIGHT_EMOJI = ['🔥', '😂', '👊', '🤤', '💀', '🙏'] as const;
export type FightEmoji = (typeof FIGHT_EMOJI)[number];
