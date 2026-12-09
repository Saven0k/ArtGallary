import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';

export function canRestoreAccount(deletedAt: Date | null): boolean {
  const cutoff = new Date();
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 5);
  return !!deletedAt && deletedAt >= cutoff;
}

const ownedRows = [
  ['subscription_history', 'subscription_id IN (SELECT id FROM subscriptions WHERE author_id = $1)'],
  ['subscriptions', 'author_id = $1'],
  ['art_views', 'user_id = $1 OR art_id IN (SELECT id FROM arts WHERE author_id = $1)'],
  ['art_likes', 'user_id = $1 OR art_id IN (SELECT id FROM arts WHERE author_id = $1)'],
  ['art_tags', 'art_id IN (SELECT id FROM arts WHERE author_id = $1)'],
  ['arts', 'author_id = $1'],
  ['author_views', 'user_id = $1 OR author_id = $1'],
  ['author_likes', 'user_id = $1 OR author_id = $1'],
  ['author_follows', 'user_id = $1 OR author_id = $1'],
  ['artist_likes', 'user_id = $1'],
  ['artist_views', 'user_id = $1'],
  ['author_profiles', 'user_id = $1'],
  ['artist_profiles', 'user_id = $1'],
  ['cart_history', 'user_id = $1'],
  ['carts', 'user_id = $1'],
  ['moderators', 'user_id = $1'],
  ['notifications', 'user_id = $1'],
  ['notification_settings', 'user_id = $1'],
  ['push_subscriptions', 'user_id = $1'],
  ['password_reset_codes', 'user_id = $1'],
  ['email_change_codes', 'user_id = $1'],
  ['account_deletion_codes', 'user_id = $1'],
  ['refresh_tokens', '"userId" = $1'],
  ['site_ratings', 'user_id = $1'],
  ['site_visits', 'user_id = $1'],
  ['telegram_accounts', 'user_id = $1'],
] as const;

export async function deleteAccountData(
  sequelize: Sequelize,
  userId: number,
  transaction: Transaction,
) {
  const tables = await sequelize.query<{ name: string }>(
    'SELECT name FROM unnest($1::text[]) AS names(name) WHERE to_regclass(name) IS NOT NULL',
    {
      bind: [ownedRows.map(([table]) => table)],
      type: QueryTypes.SELECT,
      transaction,
    },
  );
  const existing = new Set(tables.map(({ name }) => name));
  for (const [table, condition] of ownedRows) {
    if (!existing.has(table)) continue;
    await sequelize.query(`DELETE FROM "${table}" WHERE ${condition}`, {
      bind: [userId],
      transaction,
    });
  }
}
