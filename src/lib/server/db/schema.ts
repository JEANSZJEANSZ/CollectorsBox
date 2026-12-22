import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
	id: text('id').primaryKey(),
	googleSub: text('google_sub').notNull().unique(),
	email: text('email').notNull(),
	displayName: text('display_name').notNull(),
	avatarUrl: text('avatar_url'),
	timezone: text('timezone').notNull().default('UTC'),
	longestStreak: integer('longest_streak').notNull().default(0),
	createdAt: integer('created_at').notNull()
});

export const sessions = sqliteTable('sessions', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	expiresAt: integer('expires_at').notNull()
});

export const items = sqliteTable(
	'items',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		itemDate: text('item_date').notNull(),
		monthKey: text('month_key').notNull(),
		kind: text('kind').notNull(),
		title: text('title'),
		note: text('note'),
		tag: text('tag').notNull(),
		isPrivate: integer('is_private', { mode: 'boolean' }).notNull().default(false),
		frontKey: text('front_key').notNull(),
		backKey: text('back_key'),
		thumbKey: text('thumb_key').notNull(),
		outline: text('outline'),
		widthMm: integer('width_mm').notNull(),
		heightMm: integer('height_mm').notNull(),
		capturedAt: integer('captured_at').notNull(),
		capturedDay: text('captured_day').notNull(),
		createdAt: integer('created_at').notNull(),
		location: text('location').notNull().default('box'),
		posX: real('pos_x'),
		posY: real('pos_y'),
		posZ: real('pos_z'),
		rot: text('rot'),
		layoutUpdatedAt: integer('layout_updated_at'),
		deletedAt: integer('deleted_at')
	},
	(t) => [
		index('items_user_month_idx').on(t.userId, t.monthKey),
		index('items_user_day_idx').on(t.userId, t.capturedDay),
		index('items_user_deleted_idx').on(t.userId, t.deletedAt)
	]
);

/** Accepted friendships only. Always stored with userA < userB. */
export const friendships = sqliteTable(
	'friendships',
	{
		userA: text('user_a')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		userB: text('user_b')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: integer('created_at').notNull()
	},
	(t) => [primaryKey({ columns: [t.userA, t.userB] })]
);

export const invites = sqliteTable('invites', {
	code: text('code').primaryKey(),
	createdBy: text('created_by')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	usedBy: text('used_by'),
	expiresAt: integer('expires_at').notNull()
});

/** How each person has decorated their desk. No row means the default look. */
export const decors = sqliteTable('decors', {
	userId: text('user_id')
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	/** A Decor as JSON. Always read through normalizeDecor. */
	data: text('data').notNull(),
	updatedAt: integer('updated_at').notNull()
});
