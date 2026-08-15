import { type User } from 'wasp/entities';
import { prisma } from 'wasp/server';
import { HttpError } from 'wasp/server';

// ============================================================================
// Shared Utilities for AI Content Platform
// ============================================================================

/**
 * Check if user has an active subscription
 * Subscribed users get unlimited AI credits
 */
export function isUserSubscribed(user: User): boolean {
  return (
    user.subscriptionStatus === 'active' ||
    user.subscriptionStatus === 'cancel_at_period_end'
  );
}

/**
 * Check user credits and decrement atomically
 * Throws 402 if insufficient credits
 */
export async function checkAndDecrementCredits(
  userId: string,
  creditsNeeded: number
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new HttpError(401, 'User not found');
  }

  // Subscribed users have unlimited credits
  if (isUserSubscribed(user)) {
    return;
  }

  // Check if user has enough credits
  if (user.credits < creditsNeeded) {
    throw new HttpError(402, 'Insufficient credits. Please upgrade your plan or purchase more credits.');
  }

  // Decrement credits atomically
  await prisma.user.update({
    where: { id: userId },
    data: { credits: { decrement: creditsNeeded } },
  });
}

/**
 * Log AI operation for auditing and cost tracking
 */
export async function logAIOperation(params: {
  userId: string;
  operation: string;
  status: 'success' | 'failed';
  creditsUsed: number;
  duration: number;
  errorMessage?: string;
  metadata?: unknown;
}): Promise<void> {
  await prisma.aIOperationLog.create({
    data: {
      userId: params.userId,
      operation: params.operation,
      status: params.status,
      creditsUsed: params.creditsUsed,
      duration: params.duration,
      errorMessage: params.errorMessage,
      metadata: params.metadata,
    },
  });
}

/**
 * Check concurrency limit for video conversion tasks
 * Each user can have at most 3 concurrent tasks
 */
export async function checkVideoTaskLimit(userId: string): Promise<void> {
  const activeTasks = await prisma.animationToVideoTask.count({
    where: {
      userId,
      status: { in: ['pending', 'processing'] },
    },
  });

  const MAX_CONCURRENT_TASKS = 3;
  if (activeTasks >= MAX_CONCURRENT_TASKS) {
    throw new HttpError(
      429,
      `Too many concurrent video conversion tasks (max ${MAX_CONCURRENT_TASKS}). Please wait for existing tasks to complete.`
    );
  }
}

/**
 * Get user's current credit balance
 */
export async function getUserCredits(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { credits: true },
  });

  if (!user) {
    throw new HttpError(401, 'User not found');
  }

  return user.credits;
}

/**
 * Format duration in milliseconds to human-readable string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

/**
 * Truncate text to specified length with ellipsis
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}
