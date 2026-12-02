"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpen, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { FileText, Film, Link2 } from "lucide-react";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import { SecureUpload } from "@/components/shared/SecureUpload";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { formatFileSize } from "@/lib/utils";
import { classroomApi } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";
import { videoOptions } from "@/mocks/classroom";
import type { CourseModule, LessonInput, ModuleInput } from "@/types/classroom";
import "@/components/classroom/classroom.css";

const text = fr.classroom.modulesAdmin;
type DraftLesson = LessonInput & { key: string; source: "url" | "upload" };
type Draft = { title: string; description: string; lessons: DraftLesson[] };

let counter = 0;
const nextKey = () => `draft-${(counter += 1)}`;
const newLesson = (): DraftLesson => ({
  key: nextKey(), id: null, title: "", description: "", durationMin: 10,
  videoUrl: videoOptions[0].url, videoCredit: videoOptions[0].credit, content: "", resources: [], source: "url",
});
const toDraft = (item: CourseModule): Draft => ({
  title: item.title,
  description: item.description,
  lessons: item.lessons.map((lesson) => ({
    key: lesson.id, id: lesson.id, title: lesson.title, description: lesson.description,
    durationMin: lesson.durationMin, videoUrl: lesson.videoUrl, videoKey: lesson.videoKey, videoName: lesson.videoName,
    videoCredit: lesson.videoCredit, content: lesson.content, resources: lesson.resources,
    source: lesson.videoKey ? "upload" : "url",
  })),
});
const toInput = (draft: Draft): ModuleInput => ({
  title: draft.title,
  description: draft.description,
  lessons: draft.lessons.map((lesson) => ({
    id: lesson.id, title: lesson.title, description: lesson.description,
    durationMin: lesson.durationMin, videoUrl: lesson.source === "upload" ? "" : lesson.videoUrl,
    videoKey: lesson.source === "upload" ? lesson.videoKey : undefined, videoName: lesson.source === "upload" ? lesson.videoName : undefined,
    videoCredit: lesson.videoCredit, content: lesson.content, resources: lesson.resources,
  })),
});

function ModuleForm({ initial, editingId, onDone }: { initial: Draft; editingId: string | null; onDone: () => void }) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const [draft, setDraft] = useState(initial);
  const save = useMutation({
    mutationFn: () => editingId ? classroomApi.updateModule(editingId, toInput(draft)) : classroomApi.createModule(toInput(draft)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["classroom"] });
      await client.invalidateQueries({ queryKey: ["classrooms"] });
      showToast(editingId ? text.updated : text.created);
      onDone();
    },
    onError: (error) => showToast(error instanceof Error ? error.message : fr.state.error),
  });

  const patchLesson = (key: string, patch: Partial<DraftLesson>) =>
    setDraft((current) => ({ ...current, lessons: current.lessons.map((item) => item.key === key ? { ...item, ...patch } : item) }));
  const move = (index: number, direction: -1 | 1) =>
    setDraft((current) => {
      const lessons = [...current.lessons];
      const target = index + direction;
      if (target < 0 || target >= lessons.length) return current;
      [lessons[index], lessons[target]] = [lessons[target], lessons[index]];
      return { ...current, lessons };
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card className="settings-card classroom-admin-form">
      <h2>{editingId ? text.editTitle : text.newTitle}</h2>
      <form className="settings-form" onSubmit={submit}>
        <label>
          {text.title}
          <input value={draft.title} maxLength={80} required onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label>
          {text.description}
          <textarea value={draft.description} maxLength={500} rows={3} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        </label>

        <fieldset className="picker">
          <legend>{text.lessons}</legend>
          {draft.lessons.length ? (
            <ol className="lesson-editor-list">
              {draft.lessons.map((item, index) => (
                <li key={item.key} className="lesson-editor">
                  <div className="lesson-editor-head">
                    <span className="module-index" aria-hidden="true">{index + 1}</span>
                    <span className="truncate">{item.title || text.lessonTitle}</span>
                    <button type="button" className="icon-action" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`${text.moveUp} : ${item.title}`}><ArrowUp size={16} /></button>
                    <button type="button" className="icon-action" onClick={() => move(index, 1)} disabled={index === draft.lessons.length - 1} aria-label={`${text.moveDown} : ${item.title}`}><ArrowDown size={16} /></button>
                    <button type="button" className="icon-action" onClick={() => setDraft({ ...draft, lessons: draft.lessons.filter((other) => other.key !== item.key) })} aria-label={`${text.removeLesson} : ${item.title}`}><Trash2 size={16} /></button>
                  </div>
                  <label>
                    {text.lessonTitle}
                    <input value={item.title} required maxLength={120} onChange={(event) => patchLesson(item.key, { title: event.target.value })} />
                  </label>
                  <label>
                    {text.lessonDescription}
                    <textarea value={item.description} rows={2} maxLength={500} onChange={(event) => patchLesson(item.key, { description: event.target.value })} />
                  </label>
                  <fieldset className="lesson-video-field">
                    <legend>{text.video}</legend>
                    <div className="source-toggle" role="group" aria-label={text.video}>
                      <button type="button" aria-pressed={item.source === "url"} onClick={() => patchLesson(item.key, { source: "url" })}><Link2 size={15} />{text.sourceUrl}</button>
                      <button type="button" aria-pressed={item.source === "upload"} onClick={() => patchLesson(item.key, { source: "upload" })}><Film size={15} />{text.sourceUpload}</button>
                    </div>
                    {item.source === "url" ? (
                      <>
                        <label>
                          {text.videoUrl}
                          <input type="url" inputMode="url" value={item.videoUrl} list="video-examples" placeholder="https://…" required onChange={(event) => patchLesson(item.key, { videoUrl: event.target.value })} />
                        </label>
                        <label>
                          {text.videoCredit}
                          <input value={item.videoCredit} maxLength={200} onChange={(event) => patchLesson(item.key, { videoCredit: event.target.value })} />
                        </label>
                      </>
                    ) : (
                      <SecureUpload
                        kind="lesson-video"
                        label={item.videoKey ? text.replaceVideo : text.uploadVideo}
                        icon={<Film size={16} />}
                        value={item.videoKey ? { key: item.videoKey, name: item.videoName ?? item.videoKey, size: 0, type: "video" } : null}
                        onUploaded={(file) => patchLesson(item.key, { videoKey: file.key, videoName: file.name, videoUrl: "" })}
                        onRemove={() => patchLesson(item.key, { videoKey: undefined, videoName: undefined })}
                      />
                    )}
                    <small>{item.source === "upload" ? text.uploadVideoHint : text.videoHint}</small>
                  </fieldset>
                  <div className="lesson-editor-row">
                    <label>
                      {text.duration}
                      <input type="number" inputMode="numeric" min={1} max={600} value={item.durationMin} required onChange={(event) => patchLesson(item.key, { durationMin: Number(event.target.value) })} />
                    </label>
                  </div>
                  <MarkdownEditor value={item.content} onChange={(content) => patchLesson(item.key, { content })} />
                  <div className="lesson-resources">
                    <strong>{text.resources}</strong>
                    {item.resources.length ? (
                      <ul className="forum-docs">
                        {item.resources.map((file, fileIndex) => (
                          <li key={`${file.key ?? file.name}-${fileIndex}`} className="attachment-chip">
                            <FileText size={14} />
                            <span className="truncate">{file.name} · {formatFileSize(file.size)}</span>
                            <button type="button" className="secure-upload-remove" aria-label={`${text.removeResource} : ${file.name}`} onClick={() => patchLesson(item.key, { resources: item.resources.filter((_, other) => other !== fileIndex) })}>
                              <Trash2 size={14} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <SecureUpload
                      kind="lesson-resource"
                      label={text.addResource}
                      icon={<Plus size={16} />}
                      disabled={item.resources.length >= 20}
                      onUploaded={(file) => patchLesson(item.key, { resources: [...item.resources, { name: file.name, size: file.size, type: file.type, key: file.key }] })}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="forum-muted">{text.noLessons}</p>}
          <datalist id="video-examples">
            {videoOptions.map((option) => <option key={option.id} value={option.url}>{option.label}</option>)}
          </datalist>
          <Button variant="secondary" onClick={() => setDraft({ ...draft, lessons: [...draft.lessons, newLesson()] })}><Plus size={16} />{text.addLesson}</Button>
        </fieldset>

        <div className="form-actions">
          <Button variant="secondary" onClick={onDone}>{fr.actions.cancel}</Button>
          <Button type="submit" disabled={save.isPending}><Save size={16} />{fr.actions.save}</Button>
        </div>
      </form>
    </Card>
  );
}

export function ModuleManagement() {
  const client = useQueryClient();
  const { showToast } = useToast();
  const library = useQuery(classroomQueries.allModules());
  const rooms = useQuery(classroomQueries.list());
  const [form, setForm] = useState<{ id: string | null; draft: Draft } | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => classroomApi.deleteModule(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["classroom"] });
      await client.invalidateQueries({ queryKey: ["classrooms"] });
      showToast(text.deleted);
    },
    onError: (error) => showToast(error instanceof Error ? error.message : fr.state.error),
  });
  const usage = (id: string) => (rooms.data ?? []).filter((room) => room.moduleIds.includes(id)).length;

  if (form) return <ModuleForm key={form.id ?? "new"} initial={form.draft} editingId={form.id} onDone={() => setForm(null)} />;

  return (
    <Card id="admin-modules" className="settings-card classroom-admin">
      <div className="settings-card-heading">
        <span><BookOpen size={18} /></span>
        <div>
          <h2>{fr.settings.modules}</h2>
          <p>{text.subtitle}</p>
        </div>
        <Button onClick={() => setForm({ id: null, draft: { title: "", description: "", lessons: [newLesson()] } })}><Plus size={16} />{text.add}</Button>
      </div>
      {library.isPending ? <Loader /> : library.isError ? (
        <div role="alert">{fr.state.error} <Button variant="secondary" onClick={() => void library.refetch()}>{fr.actions.retry}</Button></div>
      ) : library.data.length ? (
        <ul className="classroom-admin-list">
          {library.data.map((item) => (
            <li key={item.id}>
              <div className="classroom-admin-main">
                <strong className="truncate">{item.title}</strong>
                <small>{item.lessons.length} {fr.classroom.lessons} · {text.usedBy.replace("{count}", String(usage(item.id)))}</small>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setForm({ id: item.id, draft: toDraft(item) })}><Pencil size={14} />{text.edit}</Button>
              <Button
                variant="danger"
                size="sm"
                disabled={remove.isPending}
                aria-label={`${fr.actions.delete} : ${item.title}`}
                onClick={() => { if (window.confirm(text.confirmDelete.replace("{title}", item.title).replace("{count}", String(usage(item.id))))) remove.mutate(item.id); }}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={text.empty} />}
    </Card>
  );
}
