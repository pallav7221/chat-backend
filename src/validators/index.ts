import { z, ZodTypeAny } from 'zod';
import { HttpError } from '../utils/httpError';

const id = z.string().uuid({ message: 'must be a valid uuid' });
// firestore auto ids are 20 chars, alphanumeric
const docId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'invalid message id');

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw HttpError.badRequest('Validation failed', result.error.flatten().fieldErrors);
  }
  return result.data;
}

export const chatIdParams = z.object({ chatId: id });
export const messageParams = z.object({ chatId: id, messageId: docId });
export const userIdParams = z.object({ userId: id });
export const memberParams = z.object({ chatId: id, userId: id });

export const createUserBody = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
});

export const createChatBody = z.object({
  userAId: id,
  userBId: id,
});

export const createGroupBody = z.object({
  name: z.string().trim().min(1).max(100),
  createdBy: id,
  memberIds: z.array(id).min(1).max(255),
});

export const renameGroupBody = z.object({
  requestedBy: id,
  name: z.string().trim().min(1).max(100),
});

export const addMembersBody = z.object({
  requestedBy: id,
  userIds: z.array(id).min(1).max(100),
});

export const requestedByBody = z.object({ requestedBy: id });

export const sendMessageBody = z.object({
  senderId: id,
  text: z.string().trim().min(1, 'text cannot be empty').max(4000),
});

export const editMessageBody = sendMessageBody;

export const deleteMessageBody = z.object({ senderId: id });

export const getMessagesQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.number().int().positive().optional(),
  userId: id.optional(),
});

export const markReadBody = z.object({ userId: id });

export const lastSeenBody = z.object({
  userId: id,
  messageId: docId,
});
