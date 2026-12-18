import mongoose, { Schema, type Document } from 'mongoose';
import { KNOWLEDGE_TOPICS, type KnowledgeTopic } from '@interviewiq/shared';

export interface IKnowledgeChunk extends Document {
  title: string;
  topic: KnowledgeTopic;
  tags: string[];
  content: string;
  keyPoints: string[];
  embedding: number[];
  source: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeChunkSchema = new Schema<IKnowledgeChunk>(
  {
    title: { type: String, required: true, trim: true },
    topic: { type: String, enum: KNOWLEDGE_TOPICS, required: true, index: true },
    tags: { type: [String], default: [] },
    content: { type: String, required: true },
    keyPoints: { type: [String], default: [] },
    embedding: { type: [Number], default: [] },
    source: { type: String, default: 'InterviewIQ Curated Corpus' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

knowledgeChunkSchema.index({ title: 'text', content: 'text', tags: 'text' });

export const KnowledgeChunk = mongoose.model<IKnowledgeChunk>(
  'KnowledgeChunk',
  knowledgeChunkSchema,
);
