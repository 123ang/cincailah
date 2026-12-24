/**
 * Tapping Exit leaves one fight, on this device. It is kept in a cookie because two sides
 * need to know: the server, which holds people at a live fight, and the page, which pulls
 * them back to it. The next fight pulls everyone in again.
 */
const LONGER_THAN_ANY_FIGHT_S = 30 * 60;

export function leftFightCookie(decisionId: string) {
  return `left-fight-${decisionId}`;
}

export function leaveFight(decisionId: string) {
  document.cookie = `${leftFightCookie(decisionId)}=1; path=/; max-age=${LONGER_THAN_ANY_FIGHT_S}; samesite=lax`;
}

export function rejoinFight(decisionId: string) {
  document.cookie = `${leftFightCookie(decisionId)}=; path=/; max-age=0; samesite=lax`;
}

export function hasLeftFight(decisionId: string) {
  return document.cookie.includes(`${leftFightCookie(decisionId)}=1`);
}
