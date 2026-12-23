/** Casting for the fight: which food stands in for which shop, stall colours and time of day. */

export const SPRITES = ['nasi', 'noodles', 'burger', 'pizza', 'sushi', 'boba'] as const;
export type Sprite = (typeof SPRITES)[number];

const BY_NAME: [RegExp, Sprite][] = [
  [/sushi|sashimi|don\b|japan|jepun|寿司|日本/i, 'sushi'],
  [/pizza|domino|披萨/i, 'pizza'],
  [/burger|mcd|mcdonald|kfc|ayam gunting|汉堡/i, 'burger'],
  [/boba|tea|teh|kopi|cafe|café|coffee|dessert|cendol|ais|奶茶|茶|咖啡/i, 'boba'],
  [/mee|mi\b|laksa|noodle|ramen|udon|pho|pasta|teow|yong tau|面|粉|叻沙/i, 'noodles'],
  [/nasi|rice|kandar|lemak|briyani|biryani|pelita|饭/i, 'nasi'],
];

const BY_TAG: Record<string, Sprite[]> = {
  Mamak: ['nasi', 'noodles'],
  Malaysian: ['nasi', 'noodles'],
  Indian: ['nasi'],
  Chicken: ['burger', 'nasi'],
  Japanese: ['sushi', 'noodles'],
  Seafood: ['sushi', 'noodles'],
  Western: ['burger', 'pizza'],
  'Fast Food': ['burger', 'pizza'],
  Burgers: ['burger'],
  Chinese: ['noodles', 'nasi'],
  Thai: ['noodles', 'nasi'],
  Cafe: ['boba', 'pizza'],
  Desserts: ['boba'],
};

/**
 * Gives every shop its own food. Shops named after a dish choose first, then cuisine,
 * then whatever is left, so everybody in the group sees the same line-up.
 */
export function castFighters(shops: { id: string; name: string; tags: string[] }[]): Record<string, Sprite> {
  const cast: Record<string, Sprite> = {};
  const free = new Set<Sprite>(SPRITES);
  const ordered = [...shops].sort((a, b) => a.id.localeCompare(b.id));

  const offer = (wishes: (shop: (typeof shops)[number]) => Sprite[]) => {
    for (const shop of ordered) {
      if (cast[shop.id]) continue;
      const sprite = wishes(shop).find((wish) => free.has(wish));
      if (!sprite) continue;
      cast[shop.id] = sprite;
      free.delete(sprite);
    }
  };
  offer((shop) => BY_NAME.filter(([pattern]) => pattern.test(shop.name)).map(([, sprite]) => sprite));
  offer((shop) => shop.tags.flatMap((tag) => BY_TAG[tag] ?? []));
  offer(() => [...SPRITES]);
  // More shops than sprites (cannot happen with five fighters): share rather than show nothing.
  ordered.forEach((shop, i) => (cast[shop.id] ??= SPRITES[i % SPRITES.length]));
  return cast;
}

/** Awning colours, taken from the wheel in the logo. */
export const STALL_COLOURS = ['#E8480A', '#0A76B0', '#2F8F0B', '#C98A00', '#6D2CB7'] as const;

export type TimeOfDay = 'morning' | 'day' | 'night';

/** Kopitiam in the morning, hawker centre at lunch, pasar malam after dark (Malaysian time). */
export function timeOfDay(date: Date): TimeOfDay {
  const hour = (date.getUTCHours() + 8) % 24;
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 19) return 'day';
  return 'night';
}
