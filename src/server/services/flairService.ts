import { context, reddit } from '@devvit/web/server';

export type FlairAwardResult = {
  flairAwarded?: string | undefined;
  appliedToReddit: boolean;
  error?: string | undefined;
};

/**
 * Evaluates Bankshot milestone user flairs:
 * - 7+ days: "Ricochet Master"
 * - 3+ days: "Bankshot Pro"
 * - 1+ days: "Sharp Eye"
 *
 * Wrapped in defensive try/catch so restrictive subreddit settings
 * or non-Reddit test contexts never disrupt run submission.
 */
export async function awardMilestoneFlair(
  username: string,
  streakCount: number
): Promise<FlairAwardResult> {
  let targetFlair: string | undefined;

  if (streakCount >= 7) {
    targetFlair = 'Ricochet Master';
  } else if (streakCount >= 3) {
    targetFlair = 'Bankshot Pro';
  } else if (streakCount >= 1) {
    targetFlair = 'Sharp Eye';
  }

  if (!targetFlair) {
    return { appliedToReddit: false };
  }

  const subredditName = context.subredditName;
  if (!subredditName) {
    return {
      flairAwarded: targetFlair,
      appliedToReddit: false,
      error: 'subredditName not available in context',
    };
  }

  try {
    await reddit.setUserFlair({
      subredditName,
      username,
      text: targetFlair,
    });
    return {
      flairAwarded: targetFlair,
      appliedToReddit: true,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[FlairService] Could not set flair "${targetFlair}" for u/${username}:`,
      message
    );
    return {
      flairAwarded: targetFlair,
      appliedToReddit: false,
      error: message,
    };
  }
}
