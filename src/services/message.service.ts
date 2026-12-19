import { FieldPath } from 'firebase-admin/firestore';
import { firestore, FieldValue } from '../config/firebase';
import { chatRepository } from '../repositories/chat.repository';
import { LastSeen, Message, MessageDoc } from '../types';
import { HttpError } from '../utils/httpError';
import { toIso } from '../utils/firestore';
import { chatService } from './chat.service';

/*
 * Firestore layout
 *   chats/{chatId}                         -> { lastSeq, lastMessageId, updatedAt }
 *   chats/{chatId}/messages/{messageId}    -> MessageDoc
 *   chats/{chatId}/lastSeen/{userId}       -> { messageId, seq, updatedAt }
 *
 * Every message gets a per-chat `seq` assigned inside a transaction. Ordering by
 * seq is deterministic even when two messages land in the same millisecond, and it
 * gives us a cheap way to compare positions for last-seen.
 */

const chatRef = (chatId: string) => firestore.collection('chats').doc(chatId);
const messagesCol = (chatId: string) => chatRef(chatId).collection('messages');
const lastSeenCol = (chatId: string) => chatRef(chatId).collection('lastSeen');

function toMessage(chatId: string, id: string, d: MessageDoc): Message {
  const readBy: Record<string, string> = {};
  for (const [uid, ts] of Object.entries(d.readBy ?? {})) {
    readBy[uid] = toIso(ts)!;
  }

  return {
    id,
    chatId,
    senderId: d.senderId,
    text: d.deleted ? '' : d.text,
    seq: d.seq,
    createdAt: toIso(d.createdAt) ?? new Date().toISOString(),
    editedAt: toIso(d.editedAt),
    deleted: d.deleted,
    readBy,
  };
}

async function getMessageOrFail(chatId: string, messageId: string) {
  const snap = await messagesCol(chatId).doc(messageId).get();
  if (!snap.exists) throw HttpError.notFound('Message not found');
  return { ref: snap.ref, data: snap.data() as MessageDoc };
}

export const messageService = {
  async send(chatId: string, senderId: string, text: string): Promise<Message> {
    await chatService.assertMember(chatId, senderId);

    const msgRef = messagesCol(chatId).doc();

    await firestore.runTransaction(async (tx) => {
      const chatSnap = await tx.get(chatRef(chatId));
      const seq = ((chatSnap.get('lastSeq') as number | undefined) ?? 0) + 1;

      tx.set(
        chatRef(chatId),
        { lastSeq: seq, lastMessageId: msgRef.id, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      tx.create(msgRef, {
        senderId,
        text,
        seq,
        createdAt: FieldValue.serverTimestamp(),
        editedAt: null,
        deleted: false,
        readBy: {},
      });
    });

    // not critical for the request, chat list ordering will just lag if this fails
    chatRepository.touchLastMessage(chatId).catch((err) => console.error('touchLastMessage failed', err));

    const saved = await msgRef.get();
    return toMessage(chatId, saved.id, saved.data() as MessageDoc);
  },

  async list(chatId: string, opts: { limit: number; before?: number; userId?: string }) {
    if (opts.userId) {
      await chatService.assertMember(chatId, opts.userId);
    } else {
      await chatService.assertChatExists(chatId);
    }

    let query = messagesCol(chatId).orderBy('seq', 'desc');
    if (opts.before) query = query.where('seq', '<', opts.before);

    const snap = await query.limit(opts.limit).get();

    // fetched newest-first for the limit, return oldest-first for display
    const messages = snap.docs.map((d) => toMessage(chatId, d.id, d.data() as MessageDoc)).reverse();
    const hasMore = snap.size === opts.limit;

    return {
      messages,
      nextCursor: hasMore && messages.length ? messages[0].seq : null,
    };
  },

  async markRead(chatId: string, messageId: string, userId: string): Promise<Message> {
    await chatService.assertMember(chatId, userId);

    const ref = messagesCol(chatId).doc(messageId);

    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw HttpError.notFound('Message not found');

      const data = snap.data() as MessageDoc;
      // sender doesn't need a receipt, and we keep the first read time
      if (data.senderId === userId || data.readBy?.[userId]) return;

      tx.update(ref, new FieldPath('readBy', userId), FieldValue.serverTimestamp());
    });

    const updated = await ref.get();
    return toMessage(chatId, updated.id, updated.data() as MessageDoc);
  },

  async updateLastSeen(chatId: string, userId: string, messageId: string): Promise<LastSeen> {
    await chatService.assertMember(chatId, userId);

    const msgRef = messagesCol(chatId).doc(messageId);
    const seenRef = lastSeenCol(chatId).doc(userId);

    await firestore.runTransaction(async (tx) => {
      const [msgSnap, seenSnap] = await Promise.all([tx.get(msgRef), tx.get(seenRef)]);
      if (!msgSnap.exists) throw HttpError.notFound('Message not found');

      const seq = (msgSnap.data() as MessageDoc).seq;
      const currentSeq = seenSnap.exists ? (seenSnap.get('seq') as number) : 0;

      // out-of-order requests from the client shouldn't move the pointer backwards
      if (seq <= currentSeq) return;

      tx.set(seenRef, { messageId, seq, updatedAt: FieldValue.serverTimestamp() });
    });

    const snap = await seenRef.get();
    return {
      userId,
      messageId: snap.get('messageId'),
      seq: snap.get('seq'),
      updatedAt: toIso(snap.get('updatedAt'))!,
    };
  },

  async getLastSeen(chatId: string): Promise<LastSeen[]> {
    await chatService.assertChatExists(chatId);
    const snap = await lastSeenCol(chatId).get();
    return snap.docs.map((d) => ({
      userId: d.id,
      messageId: d.get('messageId'),
      seq: d.get('seq'),
      updatedAt: toIso(d.get('updatedAt'))!,
    }));
  },

  async edit(chatId: string, messageId: string, senderId: string, text: string): Promise<Message> {
    await chatService.assertMember(chatId, senderId);
    const { ref, data } = await getMessageOrFail(chatId, messageId);

    if (data.senderId !== senderId) throw HttpError.forbidden('You can only edit your own messages');
    if (data.deleted) throw HttpError.badRequest('Cannot edit a deleted message');

    await ref.update({ text, editedAt: FieldValue.serverTimestamp() });

    const updated = await ref.get();
    return toMessage(chatId, updated.id, updated.data() as MessageDoc);
  },

  async remove(chatId: string, messageId: string, senderId: string): Promise<Message> {
    await chatService.assertMember(chatId, senderId);
    const { ref, data } = await getMessageOrFail(chatId, messageId);

    if (data.senderId !== senderId) throw HttpError.forbidden('You can only delete your own messages');

    // soft delete so seq ordering, receipts and last-seen pointers stay valid
    if (!data.deleted) {
      await ref.update({ text: '', deleted: true, deletedAt: FieldValue.serverTimestamp() });
    }

    const updated = await ref.get();
    return toMessage(chatId, updated.id, updated.data() as MessageDoc);
  },
};
