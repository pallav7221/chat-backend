export type ChatType = 'direct' | 'group';
export type MemberRole = 'admin' | 'member';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Chat {
  id: string;
  type: ChatType;
  name: string | null;
  createdBy: string;
  lastMessageAt: string | null;
  createdAt: string;
  memberIds: string[];
}

export interface ChatMember {
  userId: string;
  role: MemberRole;
  joinedAt: string;
}

// Shape stored in Firestore: chats/{chatId}/messages/{messageId}
export interface MessageDoc {
  senderId: string;
  text: string;
  seq: number;
  createdAt: FirebaseFirestore.Timestamp;
  editedAt: FirebaseFirestore.Timestamp | null;
  deleted: boolean;
  readBy: Record<string, FirebaseFirestore.Timestamp>;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  seq: number;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  readBy: Record<string, string>;
}

export interface LastSeen {
  userId: string;
  messageId: string;
  seq: number;
  updatedAt: string;
}
