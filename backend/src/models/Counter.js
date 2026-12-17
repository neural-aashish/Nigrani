import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

export const Counter = mongoose.model('Counter', counterSchema);

export async function generateNextProjectId(state = 'Rajasthan') {
  const year = new Date().getFullYear();
  const stateCode = (state || 'RJ').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'IN';
  const counterKey = `project_${stateCode}_${year}`;

  const counter = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const padded = String(counter.seq).padStart(4, '0');
  return `NGR-${stateCode}-${year}-${padded}`;
}
