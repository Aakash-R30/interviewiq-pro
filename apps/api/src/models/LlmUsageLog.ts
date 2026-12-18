import mongoose, { Schema, type Document } from 'mongoose';

export interface ILlmUsageLog extends Omit<Document, 'model'> {
  userId?: mongoose.Types.ObjectId;
  interviewId?: mongoose.Types.ObjectId;
  task: string;
  provider: string;
  model: string;
  promptVersion: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  success: boolean;
  createdAt: Date;
}

const llmUsageLogSchema = new Schema<ILlmUsageLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    interviewId: { type: Schema.Types.ObjectId, ref: 'Interview' },
    task: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    estimatedCostUsd: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    success: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

llmUsageLogSchema.index({ createdAt: -1 });

export const LlmUsageLog = mongoose.model<ILlmUsageLog>('LlmUsageLog', llmUsageLogSchema);
