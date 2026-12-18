import {
  DEFAULT_CREDIT_COSTS,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_PRICING_PLANS,
  type FeatureFlags,
  type InterviewMode,
  type PricingPlanConfig,
} from '@interviewiq/shared';
import { Setting } from '../models/Setting.js';

export interface PlatformSettings {
  pricingPlans: PricingPlanConfig[];
  creditCosts: Record<InterviewMode, number>;
  featureFlags: FeatureFlags;
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const docs = await Setting.find({
    key: { $in: ['pricingPlans', 'creditCosts', 'featureFlags'] },
  }).lean();

  const map = new Map<string, unknown>();
  for (const doc of docs) {
    map.set(doc.key, doc.value);
  }

  return {
    pricingPlans:
      (map.get('pricingPlans') as PricingPlanConfig[] | undefined) ?? DEFAULT_PRICING_PLANS,
    creditCosts:
      (map.get('creditCosts') as Record<InterviewMode, number> | undefined) ?? DEFAULT_CREDIT_COSTS,
    featureFlags: (map.get('featureFlags') as FeatureFlags | undefined) ?? DEFAULT_FEATURE_FLAGS,
  };
}

export async function ensureSettingsSeeded(): Promise<void> {
  const defaults: Array<{ key: string; value: unknown; description: string }> = [
    {
      key: 'pricingPlans',
      value: DEFAULT_PRICING_PLANS,
      description: 'Credit packs and pricing configuration',
    },
    {
      key: 'creditCosts',
      value: DEFAULT_CREDIT_COSTS,
      description: 'Credit cost per interview mode',
    },
    {
      key: 'featureFlags',
      value: DEFAULT_FEATURE_FLAGS,
      description: 'Runtime feature toggles',
    },
  ];

  for (const item of defaults) {
    await Setting.updateOne(
      { key: item.key },
      { $setOnInsert: { key: item.key, value: item.value, description: item.description } },
      { upsert: true },
    );
  }
}

export async function updatePlatformSettings(
  updates: {
    pricingPlans?: PricingPlanConfig[];
    creditCosts?: Partial<Record<InterviewMode, number>>;
    featureFlags?: FeatureFlags;
  },
  updatedByUserId: string,
): Promise<PlatformSettings> {
  if (updates.pricingPlans) {
    await Setting.updateOne(
      { key: 'pricingPlans' },
      { $set: { value: updates.pricingPlans, updatedBy: updatedByUserId } },
      { upsert: true },
    );
  }
  if (updates.creditCosts) {
    const current = await getPlatformSettings();
    const mergedCosts = { ...current.creditCosts, ...updates.creditCosts };
    await Setting.updateOne(
      { key: 'creditCosts' },
      { $set: { value: mergedCosts, updatedBy: updatedByUserId } },
      { upsert: true },
    );
  }
  if (updates.featureFlags) {
    await Setting.updateOne(
      { key: 'featureFlags' },
      { $set: { value: updates.featureFlags, updatedBy: updatedByUserId } },
      { upsert: true },
    );
  }
  return getPlatformSettings();
}
