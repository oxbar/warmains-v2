import bcrypt from 'bcryptjs';
import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const SALT_ROUNDS = 12;

const refreshSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    userAgent: { type: String },
  },
  { _id: true, timestamps: { createdAt: true, updatedAt: false } },
);

const userSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_]+$/,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 40 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, select: false },
    roles: { type: [String], default: ['user'] },
    sessions: { type: [refreshSessionSchema], default: [], select: false },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, unknown>) {
        delete ret['password'];
        delete ret['sessions'];
        delete ret['__v'];
        ret['id'] = String(ret['_id']);
        delete ret['_id'];
        return ret;
      },
    },
  },
);

userSchema.pre('save', async function hashPassword(this: UserDocument) {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

userSchema.methods['verifyPassword'] = function verifyPassword(this: UserDocument, candidate: string) {
  return bcrypt.compare(candidate, this.password);
};

export type UserAttributes = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<UserAttributes, { verifyPassword(candidate: string): Promise<boolean> }>;

export const User = model<UserAttributes>('User', userSchema);
