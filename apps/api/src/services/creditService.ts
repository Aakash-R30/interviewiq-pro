import { User } from '../models/User.js';
import { CreditLedger, type LedgerReason } from '../models/CreditLedger.js';
import { Errors } from '../utils/errors.js';

export async function deductCreditsAtomic(params: {
  userId: string;
  amount: number;
  reason: LedgerReason;
  refId: string;
  note?: string;
}): Promise<{ balanceAfter: number }> {
  if (params.amount <= 0) {
    throw Errors.badRequest('Deduction amount must be positive');
  }

  const updated = await User.findOneAndUpdate(
    {
      _id: params.userId,
      credits: { $gte: params.amount },
      deletedAt: { $exists: false },
    },
    { $inc: { credits: -params.amount } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    const existing = await User.findById(params.userId).select('credits').lean();
    if (!existing) {
      throw Errors.unauthorized('User account not found');
    }
    throw Errors.insufficientCredits(params.amount, existing.credits);
  }

  await CreditLedger.create({
    userId: params.userId,
    delta: -params.amount,
    balanceAfter: updated.credits,
    reason: params.reason,
    refId: params.refId,
    note: params.note,
  });

  if (updated.credits < 50) {
    await User.updateOne(
      { _id: params.userId },
      {
        $push: {
          notifications: {
            $each: [
              {
                title: 'Low Credits Alert',
                message: `You have ${updated.credits} credits remaining. Top up in Billing to avoid interruptions.`,
                type: 'warning',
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

  return { balanceAfter: updated.credits };
}

export async function creditAccountIdempotent(params: {
  userId: string;
  amount: number;
  reason: LedgerReason;
  refId: string;
  note?: string;
}): Promise<{ applied: boolean; balanceAfter: number }> {
  if (params.amount <= 0) {
    throw Errors.badRequest('Credit amount must be positive');
  }

  const existingLedger = await CreditLedger.findOne({
    userId: params.userId,
    reason: params.reason,
    refId: params.refId,
  }).lean();

  if (existingLedger) {
    return { applied: false, balanceAfter: existingLedger.balanceAfter };
  }

  let ledgerDoc;
  try {
    ledgerDoc = await CreditLedger.create({
      userId: params.userId,
      delta: params.amount,
      balanceAfter: 0,
      reason: params.reason,
      refId: params.refId,
      note: params.note,
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
      const user = await User.findById(params.userId).select('credits').lean();
      return { applied: false, balanceAfter: user?.credits ?? 0 };
    }
    throw err;
  }

  const updated = await User.findByIdAndUpdate(
    params.userId,
    { $inc: { credits: params.amount } },
    { returnDocument: 'after' },
  );

  const balanceAfter = updated?.credits ?? 0;
  await CreditLedger.updateOne({ _id: ledgerDoc._id }, { $set: { balanceAfter } });

  return { applied: true, balanceAfter };
}

export async function adjustCreditsAdmin(params: {
  userId: string;
  delta: number;
  refId: string;
  note: string;
}): Promise<{ balanceAfter: number }> {
  if (params.delta < 0) {
    const absDelta = Math.abs(params.delta);
    const updated = await User.findOneAndUpdate(
      { _id: params.userId, credits: { $gte: absDelta } },
      { $inc: { credits: -absDelta } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      throw Errors.badRequest('Cannot reduce user credits below zero');
    }
    await CreditLedger.create({
      userId: params.userId,
      delta: params.delta,
      balanceAfter: updated.credits,
      reason: 'admin_adjustment',
      refId: params.refId,
      note: params.note,
    });
    return { balanceAfter: updated.credits };
  }

  const res = await creditAccountIdempotent({
    userId: params.userId,
    amount: params.delta,
    reason: 'admin_adjustment',
    refId: params.refId,
    note: params.note,
  });
  return { balanceAfter: res.balanceAfter };
}
