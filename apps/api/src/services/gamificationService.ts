import { BADGE_DEFINITIONS, type InterviewMode } from '@interviewiq/shared';
import { Badge, UserBadge } from '../models/Badge.js';
import { Interview } from '../models/Interview.js';
import { User } from '../models/User.js';

export async function ensureBadgesSeeded(): Promise<void> {
  for (const def of BADGE_DEFINITIONS) {
    await Badge.updateOne({ slug: def.slug }, { $setOnInsert: def }, { upsert: true });
  }
}

async function awardBadgeIfMissing(userId: string, badgeSlug: string): Promise<boolean> {
  try {
    await UserBadge.create({ userId, badgeSlug });
    return true;
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
      return false;
    }
    throw err;
  }
}

function isSameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function isYesterdayUtc(prev: Date, today: Date): boolean {
  const yesterday = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 1),
  );
  return isSameUtcDay(prev, yesterday);
}

export async function updateStreakAndAwardBadges(params: {
  userId: string;
  finalScore: number;
  mode: InterviewMode;
}): Promise<{ streakCount: number; newlyAwardedBadges: string[] }> {
  await ensureBadgesSeeded();

  const user = await User.findById(params.userId);
  if (!user) return { streakCount: 0, newlyAwardedBadges: [] };

  const now = new Date();
  let newStreak = user.streakCount || 0;

  if (!user.lastPracticeDate) {
    newStreak = 1;
  } else if (isSameUtcDay(user.lastPracticeDate, now)) {
    newStreak = Math.max(1, newStreak);
  } else if (isYesterdayUtc(user.lastPracticeDate, now)) {
    newStreak += 1;
  } else {
    newStreak = 1;
  }

  user.streakCount = newStreak;
  user.lastPracticeDate = now;
  await user.save();

  const completedCount = await Interview.countDocuments({
    userId: params.userId,
    status: 'completed',
  });

  const newlyAwarded: string[] = [];

  if (completedCount >= 1 && (await awardBadgeIfMissing(params.userId, 'first_interview'))) {
    newlyAwarded.push('first_interview');
  }
  if (completedCount >= 5 && (await awardBadgeIfMissing(params.userId, 'five_sessions'))) {
    newlyAwarded.push('five_sessions');
  }
  if (params.finalScore >= 8.0 && (await awardBadgeIfMissing(params.userId, 'high_scorer'))) {
    newlyAwarded.push('high_scorer');
  }
  if (newStreak >= 7 && (await awardBadgeIfMissing(params.userId, 'streak_7'))) {
    newlyAwarded.push('streak_7');
  }
  if (params.mode === 'coding' && (await awardBadgeIfMissing(params.userId, 'coder_ace'))) {
    newlyAwarded.push('coder_ace');
  }

  if (newlyAwarded.length > 0) {
    await User.updateOne(
      { _id: params.userId },
      {
        $push: {
          notifications: {
            $each: [
              {
                title: 'New Badge Unlocked!',
                message: `Congratulations — you unlocked ${newlyAwarded.join(', ').replace(/_/g, ' ')}.`,
                type: 'success',
                read: false,
                createdAt: new Date(),
              },
            ],
            $slice: -20,
          },
        },
      },
    );
  }

  return { streakCount: newStreak, newlyAwardedBadges: newlyAwarded };
}
