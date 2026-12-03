"use client";

import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import { ArrowDown, ArrowUp, Loader2, PenLine, Plus, Trash2 } from "lucide-react";
import { GUIDE_LIMITS, type GuideCode, type GuideQuestion } from "@/lib/guide-types";
import { RichContent } from "@/components/rich-content";
import { RichEditor } from "@/components/rich-editor";
import { GuideSectionExtras } from "@/components/guide-section-extras";
import { COURSES } from "@/data/courses";
import { clearDraft, draftAge, readDraft, writeDraft, type StoredDraft } from "@/lib/drafts";

export type GuideDraftSection = {
  title: string;
  body: string;
  code: GuideCode | null;
  videoUrl: string | null;
  questions: GuideQuestion[];
};

export type GuideDraft = {
  title: string;
  topic: string;
  summary: string;
  /** set when the guide is offered as a version of a /learn course */
  courseSlug: string;
  sections: GuideDraftSection[];
};

/** A section keeps a stable local key so reordering does not remount the
 *  editor (and lose its cursor) when the array is shuffled. */
type DraftSection = GuideDraftSection & { key: number };

let nextKey = 1;
const makeSection = (
  title = "",
  body = "",
  code: GuideCode | null = null,
  questions: GuideQuestion[] = [],
  videoUrl: string | null = null
): DraftSection => ({
  key: nextKey++,
  title,
  body,
  code,
  videoUrl,
  questions,
});

const INPUT =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-[14px] outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60";

/** Sections written before the rich editor hold markdown. Convert on open, so
 *  editing one does not drop a wall of backticks into the editor. */
function bodyToHtml(body: string) {
  if (!body.trim()) return "";
  if (/<(p|h[1-6]|ul|ol|li|blockquote|pre|figure|table|div|section)\b[^>]*>/i.test(body)) {
    return body;
  }
  return marked.parse(body, { async: false }) as string;
}

const DRAFT_KEY = "codevit.guide.draft";

type SavedDraft = {
  title: string;
  topic: string;
  summary: string;
  courseSlug: string;
  sections: GuideDraftSection[];
};

function hasText(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim().length > 0;
}

export function GuideEditor({
  initial,
  submitLabel,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  initial: GuideDraft;
  submitLabel: string;
  busy: boolean;
  error: string | null;
  onSubmit: (draft: GuideDraft) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [topic, setTopic] = useState(initial.topic);
  const [summary, setSummary] = useState(initial.summary);
  const [courseSlug, setCourseSlug] = useState(initial.courseSlug);
  const [sections, setSections] = useState<DraftSection[]>(() =>
    initial.sections.length > 0
      ? initial.sections.map((section) =>
          makeSection(
            section.title,
            section.body,
            section.code,
            section.questions,
            section.videoUrl
          )
        )
      : [makeSection()]
  );
  // one editor at a time: a guide can have dozens of sections, and mounting a
  // TipTap instance for each of them would be slow for no gain
  const [editingKey, setEditingKey] = useState<number | null>(() =>
    initial.sections.length > 0 ? null : sections[0].key
  );
  // a closed tab should not cost the writer their guide
  const [restorable, setRestorable] = useState<StoredDraft<SavedDraft> | null>(null);
  const draftTimer = useRef<number | null>(null);

  useEffect(() => {
    const saved = readDraft<SavedDraft>(DRAFT_KEY);
    if (!saved) return;
    const unchanged =
      saved.data.title === initial.title &&
      saved.data.topic === initial.topic &&
      saved.data.summary === initial.summary &&
      (saved.data.courseSlug ?? "") === initial.courseSlug &&
      // a draft that only has section text must still count as a change
      JSON.stringify(saved.data.sections) === JSON.stringify(initial.sections);
    if (!unchanged) setRestorable(saved);
    // only on mount: the draft is compared with what this form started from
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      const empty =
        !title.trim() &&
        !topic.trim() &&
        !summary.trim() &&
        sections.every((section) => !section.title.trim() && !hasText(section.body));
      if (empty) return;
      writeDraft<SavedDraft>(DRAFT_KEY, {
        title,
        topic,
        summary,
        courseSlug,
        sections: sections.map(({ key: _key, ...section }) => section),
      });
    }, 800);
    return () => {
      if (draftTimer.current) window.clearTimeout(draftTimer.current);
    };
  }, [title, topic, summary, courseSlug, sections]);

  const restoreDraft = () => {
    if (!restorable) return;
    const saved = restorable.data;
    setTitle(saved.title);
    setTopic(saved.topic);
    setSummary(saved.summary);
    setCourseSlug(saved.courseSlug ?? "");
    setSections(
      saved.sections.length
        ? saved.sections.map((s) =>
            makeSection(s.title, s.body, s.code ?? null, s.questions ?? [], s.videoUrl ?? null)
          )
        : [makeSection()]
    );
    setEditingKey(null);
    setRestorable(null);
  };

  const discardDraft = () => {
    clearDraft(DRAFT_KEY);
    setRestorable(null);
  };

  const patch = (key: number, update: Partial<DraftSection>) =>
    setSections((list) => list.map((section) => (section.key === key ? { ...section, ...update } : section)));

  const editSection = (section: DraftSection) => {
    // convert legacy markdown before the editor reads it, and keep the state in
    // step so an untouched section is saved in the same shape as the preview
    const html = bodyToHtml(section.body);
    if (html !== section.body) patch(section.key, { body: html });
    setEditingKey(section.key);
  };

  const move = (index: number, delta: number) =>
    setSections((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  const remove = (key: number) =>
    setSections((list) => {
      if (list.length === 1) return list;
      if (editingKey === key) setEditingKey(null);
      return list.filter((section) => section.key !== key);
    });

  const submit = () => {
    clearDraft(DRAFT_KEY);
    onSubmit({
      title: title.trim(),
      topic: topic.trim(),
      summary: summary.trim(),
      courseSlug,
      sections: sections
        .map((section) => ({
          title: section.title.trim(),
          body: section.body.trim(),
          // an empty sample or a half-written question is dropped, not saved
          code: section.code && section.code.source.trim() ? section.code : null,
          videoUrl: section.videoUrl && section.videoUrl.trim() ? section.videoUrl.trim() : null,
          // a half-written question is dropped, not saved: MCQs have `prompt`,
          // challenges the `problem` a lesson challenge uses
          questions: section.questions.filter((question) =>
            question.type === "mcq" ? question.prompt.trim() : question.problem.trim()
          ),
        }))
        .filter(
          (section) =>
            section.title ||
            hasText(section.body) ||
            section.code ||
            section.videoUrl ||
            section.questions.length > 0
        ),
    });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="grid gap-5"
    >
      {restorable && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] px-3.5 py-2.5 text-[12.5px]">
          <span className="font-medium">
            Unsent draft — {draftAge(restorable.savedAt)}
          </span>
          <button type="button" onClick={restoreDraft} className="btn btn-outline !h-7 !px-2.5 !text-[12px]">
            Restore it
          </button>
          <button type="button" onClick={discardDraft} className="text-[12px] font-medium text-muted-foreground underline-offset-2 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="card-surface grid gap-4 p-5 sm:p-6">
        <label className="grid gap-1.5">
          <span className="mono-label">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={GUIDE_LIMITS.title}
            placeholder="Kafka, understood from the log up"
            className={INPUT}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <label className="grid gap-1.5">
            <span className="mono-label">Topic</span>
            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={GUIDE_LIMITS.topic}
              placeholder="Streaming, concurrency, Redis…"
              className={INPUT}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="mono-label">One-line summary</span>
            <input
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              maxLength={GUIDE_LIMITS.summary}
              placeholder="What the reader will be able to do afterwards."
              className={INPUT}
            />
          </label>
        </div>

        {/* A guide can be offered as an alternative way to learn a track, so
            the Learn page can list it beside the CodeVit version. */}
        <label className="grid gap-1.5">
          <span className="mono-label">Version of a course</span>
          <select
            value={courseSlug}
            onChange={(event) => setCourseSlug(event.target.value)}
            className={INPUT}
          >
            <option value="">Not a course version</option>
            {COURSES.map((course) => (
              <option key={course.slug} value={course.slug}>
                {course.title}
              </option>
            ))}
          </select>
          <span className="text-[11.5px] leading-relaxed text-muted-foreground">
            Pick a track to let learners choose your guide as their version of it — read it, run the
            code, answer the questions.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mono-label">Sections</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            The same editor as the blog: headings, lists, tables, images, videos and highlighted
            code blocks. Add a runnable sample and practice questions under the prose. Each section
            becomes a jump link.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const section = makeSection();
            setSections((list) => [...list, section]);
            setEditingKey(section.key);
          }}
          disabled={sections.length >= GUIDE_LIMITS.sections}
          className="btn btn-outline"
        >
          <Plus className="size-4" /> Add section
        </button>
      </div>

      <div className="grid gap-4">
        {sections.map((section, index) => {
          const editing = editingKey === section.key;
          return (
            <div key={section.key} className="card-surface p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="mono-label mt-3 shrink-0 !text-[10px]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <input
                      value={section.title}
                      onChange={(event) => patch(section.key, { title: event.target.value })}
                      onFocus={() => {
                        if (!editing && !section.body) editSection(section);
                      }}
                      maxLength={GUIDE_LIMITS.sectionTitle}
                      placeholder="Section title"
                      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[16px] font-semibold outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-border focus:border-primary/60"
                    />
                    <button
                      type="button"
                      onClick={() => (editing ? setEditingKey(null) : editSection(section))}
                      className="btn btn-outline shrink-0 !px-3 !py-1.5 !text-[12px]"
                    >
                      {editing ? "Done" : <><PenLine className="size-3.5" /> Write</>}
                    </button>
                  </div>

                  <div className="mt-2">
                    {editing ? (
                      <RichEditor
                        key={section.key}
                        value={section.body}
                        onChange={(html) => patch(section.key, { body: html })}
                      />
                    ) : section.body.trim() ? (
                      <button
                        type="button"
                        onClick={() => editSection(section)}
                        className="block w-full cursor-text rounded-xl border border-border bg-background px-3 py-2 text-left transition-colors hover:border-primary/40"
                        aria-label={`Edit section ${index + 1}`}
                      >
                        <div className="pointer-events-none max-h-[168px] overflow-hidden">
                          <RichContent
                            html={section.body}
                            copyable={false}
                            className="medium-article !text-[13.5px]"
                          />
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => editSection(section)}
                        className="w-full rounded-xl border border-dashed border-border px-3 py-6 text-left text-[13px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      >
                        No content yet — click to start writing this section.
                      </button>
                    )}
                  </div>

                  <GuideSectionExtras
                    code={section.code}
                    videoUrl={section.videoUrl}
                    questions={section.questions}
                    onCodeChange={(code) => patch(section.key, { code })}
                    onVideoChange={(videoUrl) => patch(section.key, { videoUrl })}
                    onQuestionsChange={(questions) => patch(section.key, { questions })}
                  />
                </div>

                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label="Move section up"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === sections.length - 1}
                    aria-label="Move section down"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(section.key)}
                    disabled={sections.length === 1}
                    aria-label="Remove section"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/[0.06] px-3.5 py-2.5 text-[13px] text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="btn btn-ink">
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-outline">
          Cancel
        </button>
      </div>
    </form>
  );
}
