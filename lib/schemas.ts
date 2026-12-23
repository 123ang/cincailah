import { z } from 'zod';
import { FIGHT_EMOJI } from './fight-emoji';

const HttpUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith('http://') || value.startsWith('https://'), {
    message: 'URL must start with http:// or https://',
  });

const RestaurantPhotoUrlSchema = z.union([
  HttpUrlSchema,
  z.string().regex(/^\/uploads\/restaurants\/[A-Za-z0-9._-]+$/, 'Invalid restaurant photo path'),
]);

const GroupCoverUrlSchema = z
  .string()
  .regex(/^\/uploads\/group-covers\/[A-Za-z0-9._-]+$/, 'Invalid group cover path');

const nullableOptional = <T extends z.ZodTypeAny>(schema: T) =>
  z.union([schema, z.null()]).optional();

// Auth
export const RegisterSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  displayName: z.string().min(1, 'Display name required').max(50),
});

export const LoginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password required'),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email('Invalid email'),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'Token required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, 'Token required'),
});

// Groups
export const CreateGroupSchema = z.object({
  name: z.string().min(1, 'Group name required').max(60),
});

export const JoinGroupSchema = z.object({
  makanCode: z.string().min(4, 'Makan Code too short').max(10),
});

export const UpdateGroupSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  noRepeatDays: z.number().int().min(0).max(30).optional(),
  maxReroll: z.number().int().min(3).max(3).optional(),
  decisionModeDefault: z.enum(['you_pick', 'we_fight']).optional(),
  coverUrl: z.union([GroupCoverUrlSchema, z.null()]).optional(),
});

export const TransferAdminSchema = z.object({
  newAdminUserId: z.string().uuid('Invalid user ID'),
});

// Restaurants
const RestaurantFieldsSchema = z.object({
  name: z.string().min(1, 'Restaurant name required').max(100),
  cuisineTags: z.array(z.string()).min(1, 'Choose at least one cuisine tag'),
  vibeTags: z.array(z.string()).min(1, 'Choose at least one vibe tag'),
  priceMin: z.number().int().min(1).max(500),
  priceMax: z.number().int().min(1).max(500),
  halal: z.boolean().default(false),
  vegOptions: z.boolean().default(false),
  // Legacy (mobile app); the web form sends `area` instead.
  walkMinutes: z.number().int().min(0).max(60).optional(),
  area: z.string().trim().max(60, 'Area is too long').optional(),
  mapsUrl: nullableOptional(HttpUrlSchema),
  photoUrl: nullableOptional(RestaurantPhotoUrlSchema),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const CreateRestaurantSchema = RestaurantFieldsSchema.extend({
  groupId: z.string().uuid(),
}).refine((data) => data.priceMax > data.priceMin, {
  message: 'Price max must be greater than price min',
  path: ['priceMax'],
});

export const UpdateRestaurantSchema = RestaurantFieldsSchema.partial()
  .refine(
    (data) =>
      data.priceMin === undefined ||
      data.priceMax === undefined ||
      data.priceMax > data.priceMin,
    {
      message: 'Price max must be greater than price min',
      path: ['priceMax'],
    }
  );

// Decisions
export const DecisionFiltersSchema = z.object({
  // Web/mobile send '' when no tier is selected; treat as unset.
  budgetFilter: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['kering', 'ok', 'belanja']).optional()
  ),
  cuisineTags: z.array(z.string()).optional(),
  vibeTags: z.array(z.string()).optional(),
  selectedTags: z.array(z.string()).optional(),
  halal: z.boolean().optional(),
  vegOptions: z.boolean().optional(),
  favoritesOnly: z.boolean().optional(),
  /** When true, skip anti-repeat (recent picks) and allow rerolls to pick the same spot again. */
  allowRepeatPicks: z.boolean().optional(),
});

export const DecideSchema = z.object({
  groupId: z.string().uuid(),
  filters: DecisionFiltersSchema.optional(),
  excludeIds: z.array(z.string().uuid()).optional(),
});

export const ConfirmDecisionSchema = z.object({
  decisionId: z.string().uuid(),
});

// Votes
export const StartVoteSchema = z.object({
  groupId: z.string().uuid(),
  filters: DecisionFiltersSchema.optional(),
  /** Voting time; the mobile app does not send it and gets the default. */
  minutes: z.number().int().min(1).max(15).optional(),
});

export const CastVoteSchema = z.object({
  optionId: z.string().uuid(),
  vote: z.enum(['yes', 'no']),
});

export const FightReactionSchema = z.object({
  emoji: z.enum(FIGHT_EMOJI),
});

/** Reads the `?filters=` value of the decide and vote pages; anything malformed means no filters. */
export function parseFiltersParam(raw: string | undefined): z.infer<typeof DecisionFiltersSchema> {
  if (!raw) return {};
  for (const read of [() => raw, () => decodeURIComponent(raw)]) {
    try {
      const parsed = DecisionFiltersSchema.safeParse(JSON.parse(read()));
      if (parsed.success) return parsed.data;
    } catch {
      /* try the next way of reading it */
    }
  }
  return {};
}

// Favorites
export const FavoriteSchema = z.object({
  restaurantId: z.string().uuid(),
});

// Ratings
export const RatingSchema = z.object({
  restaurantId: z.string().uuid(),
  decisionId: z.string().uuid().nullable().optional(),
  thumbs: z.enum(['up', 'down']),
});

// Comments
export const CommentSchema = z.object({
  decisionId: z.string().uuid(),
  body: z.string().min(1, 'Comment cannot be empty').max(500),
});

// Preferences
export const PreferencesSchema = z.object({
  halal: z.boolean().optional(),
  vegOptions: z.boolean().optional(),
  defaultBudget: z.number().int().min(5).max(500).optional(),
});

export const ReminderSchema = z.object({
  enabled: z.boolean(),
  reminderTimeLocal: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format'),
  timezone: z.string().min(1).max(100),
  weekdaysOnly: z.boolean().default(true),
});

// Helper: parse and return validation error response
export function zodError(error: z.ZodError) {
  return {
    error: error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('; '),
    details: error.errors,
  };
}
