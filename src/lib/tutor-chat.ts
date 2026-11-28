import "server-only";
import { prisma } from "@/lib/db";

/**
 * Saved AI-tutor conversations.
 *
 * The widget is mounted on every page, so a learner's doubts would otherwise
 * vanish when they close the panel. Every answered turn is appended here and
 * the chat list in the panel reads it back, scoped by the session's user id.
 */

export const MAX_TITLE = 80;
export const MAX_CUSTOM_TITLE = 120;
const MAX_TEXT = 4_000;
const MAX_REPLY = 8_000;
const MAX_IMAGES = 2;
const MAX_QUERY = 80;

export type TutorChatSummary = {
  id: string;
  title: string;
  page: string | null;
  updatedAt: string;
  messageCount: number;
  /** the matching line when a search hit inside the thread, not the title */
  snippet?: string;
};

export type TutorChatMessage = {
  id: string;
  role: string;
  content: string;
  images: string[];
  createdAt: string;
};

type ChatRow = {
  id: string;
  title: string;
  page: string | null;
  updatedAt: Date;
  _count: { messages: number };
};

/** A chat is named after its first question — that is what a reader recognises
 *  in a list, not a generated title. */
export function titleForQuestion(text: string, imageCount: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return imageCount ? "Screenshot question" : "New chat";
  return clean.length > MAX_TITLE ? `${clean.slice(0, MAX_TITLE - 1)}…` : clean;
}

function imagesOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((url): url is string => typeof url === "string" && url.startsWith("data:image/")).slice(0, MAX_IMAGES)
    : [];
}

function toSummary({ _count, ...chat }: ChatRow): TutorChatSummary {
  return {
    ...chat,
    updatedAt: chat.updatedAt.toISOString(),
    messageCount: _count.messages,
  };
}

/** A short window around the match, so the row can show why it matched. */
function snippetFor(text: string, query: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  const at = clean.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return clean.slice(0, 90);
  const start = Math.max(0, at - 30);
  const end = Math.min(clean.length, at + query.length + 60);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end)}${end < clean.length ? "…" : ""}`;
}

/**
 * Append one question/answer pair to a chat, creating the chat on the first
 * turn. `chatId` is only honoured when it belongs to this user, so a stale or
 * foreign id starts a fresh chat instead of writing into someone else's thread.
 */
export async function saveTutorTurn(turn: {
  userId: string;
  chatId: string | null;
  page: string;
  text: string;
  images: unknown;
  reply: string;
}): Promise<string | null> {
  const text = turn.text.slice(0, MAX_TEXT);
  const reply = turn.reply.slice(0, MAX_REPLY).trim();
  const images = imagesOf(turn.images);
  if (!reply) return null;

  let chatId = turn.chatId;
  if (chatId) {
    const owned = await prisma.tutorChat.findFirst({
      where: { id: chatId, userId: turn.userId },
      select: { id: true },
    });
    if (!owned) chatId = null;
  }

  if (!chatId) {
    const created = await prisma.tutorChat.create({
      data: {
        userId: turn.userId,
        title: titleForQuestion(text, images.length),
        page: turn.page || null,
      },
      select: { id: true },
    });
    chatId = created.id;
  } else {
    // A retried request must not store the same exchange twice.
    const recent = await prisma.tutorMessage.findMany({
      where: { chatId },
      orderBy: { createdAt: "desc" },
      take: 2,
      select: { role: true, content: true },
    });
    if (
      recent[0]?.role === "assistant" &&
      recent[1]?.role === "user" &&
      recent[1].content === text
    ) {
      return chatId;
    }
  }

  await prisma.tutorMessage.createMany({
    data: [
      {
        chatId,
        role: "user",
        content: text,
        ...(images.length ? { images } : {}),
      },
      { chatId, role: "assistant", content: reply },
    ],
  });

  // @updatedAt only moves when the chat row itself is written.
  await prisma.tutorChat.update({ where: { id: chatId }, data: { updatedAt: new Date() } });

  return chatId;
}

/**
 * Newest first, optionally filtered by a search string. The filter looks at
 * titles *and* message text so an old thread can be found by something said
 * inside it; matching threads come back with a snippet from the hit.
 */
export async function listTutorChats(
  userId: string,
  take = 40,
  search = ""
): Promise<TutorChatSummary[]> {
  const query = search.trim().slice(0, MAX_QUERY);

  const chats = await prisma.tutorChat.findMany({
    where: {
      userId,
      ...(query
        ? {
            OR: [
              { title: { contains: query, mode: "insensitive" as const } },
              {
                messages: {
                  some: { content: { contains: query, mode: "insensitive" as const } },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    take,
    select: {
      id: true,
      title: true,
      page: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });

  const summaries = chats.map(toSummary);
  if (!query) return summaries;

  // Only threads that matched by text need a snippet; title matches are obvious.
  const lower = query.toLowerCase();
  const needSnippet = summaries.filter((chat) => !chat.title.toLowerCase().includes(lower));
  if (!needSnippet.length) return summaries;

  const hits = await prisma.tutorMessage.findMany({
    where: { chatId: { in: needSnippet.map((chat) => chat.id) }, content: { contains: query, mode: "insensitive" } },
    orderBy: { createdAt: "asc" },
    distinct: ["chatId"],
    select: { chatId: true, content: true },
  });
  const snippets = new Map(hits.map((hit) => [hit.chatId, snippetFor(hit.content, query)]));

  return summaries.map((chat) =>
    snippets.has(chat.id) ? { ...chat, snippet: snippets.get(chat.id) } : chat
  );
}

export async function getTutorChat(userId: string, id: string) {
  const chat = await prisma.tutorChat.findFirst({
    where: { id, userId },
    select: {
      id: true,
      title: true,
      page: true,
      updatedAt: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, content: true, images: true, createdAt: true },
      },
    },
  });
  if (!chat) return null;

  return {
    id: chat.id,
    title: chat.title,
    page: chat.page,
    updatedAt: chat.updatedAt.toISOString(),
    messages: chat.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      images: imagesOf(message.images),
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

/** Rename a thread; returns the refreshed summary, or null when it isn't this
 *  user's chat. */
export async function renameTutorChat(userId: string, id: string, title: string) {
  const clean = title.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_TITLE);
  if (!clean) return null;

  const { count } = await prisma.tutorChat.updateMany({ where: { id, userId }, data: { title: clean } });
  if (!count) return null;

  const updated = await prisma.tutorChat.findFirst({
    where: { id, userId },
    select: {
      id: true,
      title: true,
      page: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });
  return updated ? toSummary(updated) : null;
}

export async function deleteTutorChat(userId: string, id: string) {
  const { count } = await prisma.tutorChat.deleteMany({ where: { id, userId } });
  return count > 0;
}
