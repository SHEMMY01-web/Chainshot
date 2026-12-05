import { context, reddit, redis } from '@devvit/web/server';
import type {
  ShareCommentPayload,
  ShareCommentResponse,
} from '../../shared/types.js';
import { REDIS_KEYS } from './redisKeys.js';

function formatShots(n: number): string {
  return n === 1 ? '1 shot' : `${n} shots`;
}

function formatBounces(n: number): string {
  return n === 1 ? '1 bounce' : `${n} bounces`;
}

/**
 * Generates a spoiler-free 3-stage visual scorecard comment.
 */
export function formatScoreComment(
  payload: ShareCommentPayload,
  _username: string
): string {
  const [s1, s2, s3] = payload.stageShots;
  const [b1, b2, b3] = payload.stageBounces;
  const pureAimSuffix = payload.pureAim ? ' | 🎯 Pure Aim' : '';
  const streakLabel = `${payload.streak}-Day Streak`;
  const timeStr = `${(payload.elapsedMs / 1000).toFixed(1)}s`;
  const swiftBadge = payload.swiftClear ? ' | ⚡ Swift Clear' : '';
  const percentileStr = payload.percentile ? ` | 🏆 Top ${payload.percentile}%` : '';

  return [
    `CHAINSHOT #${payload.dayIndex} — 3/3 Cleared! 🎯`,
    `🟦 Stage 1: ${formatShots(s1)} (${formatBounces(b1)})`,
    `🟧 Stage 2: ${formatShots(s2)} (${formatBounces(b2)})`,
    `🟪 Stage 3: ${formatShots(s3)} (${formatBounces(b3)})`,
    `⏱️ ${timeStr} | ⚡ ${payload.totalShots} Shots${pureAimSuffix}${swiftBadge}${percentileStr} | 🔥 ${streakLabel}`,
  ].join('\n');
}

/**
 * Posts the player's scorecard comment to the current Reddit post.
 * Enforces 1 share per user per UTC day via Redis TTL (86400s).
 */
export async function shareScoreComment(
  payload: ShareCommentPayload,
  username: string,
  todayIndex: number
): Promise<ShareCommentResponse> {
  const postId = context.postId;
  if (!postId) {
    return {
      success: false,
      message: 'postId is not available in context',
    };
  }

  const shareKey = REDIS_KEYS.userCommentShare(username, todayIndex);
  const alreadyShared = await redis.get(shareKey);
  if (alreadyShared) {
    return {
      success: false,
      message: 'You have already shared your scorecard today!',
    };
  }

  const commentBody = formatScoreComment(payload, username);

  try {
    const comment = await reddit.submitComment({
      id: postId,
      text: commentBody,
    });

    await redis.set(shareKey, '1', {
      expiration: new Date(Date.now() + 86400 * 1000),
    });

    return {
      success: true,
      commentId: comment.id,
      message: 'Scorecard shared to comments!',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[CommentShare] Failed to submit comment for u/${username}:`,
      message
    );
    return {
      success: false,
      message: `Failed to post comment: ${message}`,
    };
  }
}
