/** Fired just before someone is taken to a fight, so forms can keep what was typed. */
export const FIGHT_PULL_EVENT = 'cincailah:fight-pull';

/** Fired by the page that starts a fight, so the starter gets the same entrance as everyone else. */
export const FIGHT_ENTER_EVENT = 'cincailah:fight-enter';

export type LiveFight = {
  decisionId: string;
  groupId: string;
  groupName: string;
  startedBy: { id: string; displayName: string };
  /** Voting time left when the server answered; phones' clocks disagree. */
  msLeft: number;
};

export function fightPath(fight: Pick<LiveFight, 'groupId' | 'decisionId'>) {
  return `/group/${fight.groupId}/vote/${fight.decisionId}`;
}
