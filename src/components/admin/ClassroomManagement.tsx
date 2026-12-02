"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GraduationCap, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { Panel, SearchField, SectionTabs } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { classroomApi } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";
import type { Classroom, ClassroomInput } from "@/types/classroom";
import "@/components/classroom/classroom.css";

const text = fr.classroom.admin;
const ui = fr.classroom.adminUi;
const emptyDraft: ClassroomInput = { name: "", description: "", level: "", teacherId: "", moduleIds: [], studentIds: [] };

const toDraft = (classroom: Classroom): ClassroomInput => ({
  name: classroom.name,
  description: classroom.description,
  level: classroom.level,
  teacherId: classroom.teacher.id,
  moduleIds: classroom.moduleIds,
  studentIds: classroom.studentIds,
});

function ClassroomForm({ initial, editingId, onDone }: { initial: ClassroomInput; editingId: string | null; onDone: () => void }) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const [draft, setDraft] = useState(initial);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"info" | "modules" | "students">("info");
  const library = useQuery(classroomQueries.allModules());
  const people = useQuery(classroomQueries.enrollable());
  const save = useMutation({
    mutationFn: () => editingId ? classroomApi.updateClassroom(editingId, draft) : classroomApi.createClassroom(draft),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["classrooms"] }),
        client.invalidateQueries({ queryKey: ["classroom"] }),
      ]);
      showToast(editingId ? text.updated : text.created);
      onDone();
    },
    onError: (error) => showToast(error instanceof Error ? error.message : fr.state.error),
  });

  const update = <K extends keyof ClassroomInput>(key: K, value: ClassroomInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggle = (key: "moduleIds" | "studentIds", id: string) =>
    update(key, draft[key].includes(id) ? draft[key].filter((item) => item !== id) : [...draft[key], id]);
  const move = (index: number, direction: -1 | 1) => {
    const next = [...draft.moduleIds];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update("moduleIds", next);
  };

  const everyone = people.data ?? [];
  const needle = search.trim().toLocaleLowerCase("fr");
  const visible = everyone.filter((member) => member.name.toLocaleLowerCase("fr").includes(needle));
  const titleOf = (id: string) => library.data?.find((item) => item.id === id)?.title ?? id;
  const unselected = (library.data ?? []).filter((item) => !draft.moduleIds.includes(item.id));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim() || !draft.level.trim() || !draft.teacherId) {
      setTab("info");
      showToast(fr.state.error);
      return;
    }
    save.mutate();
  }

  return (
    <Card className="settings-card classroom-admin-form">
      <h2>{editingId ? text.editTitle : text.newTitle}</h2>
      <form className="settings-form" onSubmit={submit} noValidate>
        <SectionTabs
          label={ui.sections}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "info", label: ui.infoTab },
            { id: "modules", label: ui.modulesTab, count: draft.moduleIds.length },
            { id: "students", label: ui.studentsTab, count: draft.studentIds.length },
          ]}
        />
        <Panel id={tab}>
        {tab === "info" ? (<>
        <label>
          {text.name}
          <input value={draft.name} maxLength={80} required onChange={(event) => update("name", event.target.value)} />
        </label>
        <label>
          {text.level}
          <input value={draft.level} maxLength={40} required onChange={(event) => update("level", event.target.value)} />
        </label>
        <label>
          {text.description}
          <textarea value={draft.description} maxLength={500} rows={3} onChange={(event) => update("description", event.target.value)} />
        </label>
        <label>
          {text.teacher}
          <select value={draft.teacherId} required onChange={(event) => update("teacherId", event.target.value)}>
            <option value="">{text.chooseTeacher}</option>
            {everyone.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </label>

        </>) : null}
        {tab === "modules" ? (
        <fieldset className="picker">
          <legend>{text.modules}</legend>
          <p className="forum-muted">{text.modulesHint}</p>
          {library.isPending ? <Loader /> : (
            <>
              {draft.moduleIds.length ? (
                <ol className="picker-list">
                  {draft.moduleIds.map((id, index) => (
                    <li key={id}>
                      <span className="module-index" aria-hidden="true">{index + 1}</span>
                      <span className="truncate">{titleOf(id)}</span>
                      <button type="button" className="icon-action" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`${text.moveUp} : ${titleOf(id)}`}><ArrowUp size={16} /></button>
                      <button type="button" className="icon-action" onClick={() => move(index, 1)} disabled={index === draft.moduleIds.length - 1} aria-label={`${text.moveDown} : ${titleOf(id)}`}><ArrowDown size={16} /></button>
                      <button type="button" className="icon-action" onClick={() => toggle("moduleIds", id)} aria-label={`${fr.common.remove} : ${titleOf(id)}`}><Trash2 size={16} /></button>
                    </li>
                  ))}
                </ol>
              ) : null}
              {unselected.length ? (
                <ul className="picker-list">
                  {unselected.map((item) => (
                    <li key={item.id}>
                      <label className="picker-check">
                        <input type="checkbox" checked={false} onChange={() => toggle("moduleIds", item.id)} />
                        <span className="truncate">{item.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
          <small>{text.selectedModules.replace("{count}", String(draft.moduleIds.length))}</small>

        </fieldset>) : null}
        {tab === "students" ? (
        <fieldset className="picker">
          <legend>{text.students}</legend>
          <div className="picker-tools">
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.searchStudents} aria-label={text.searchStudents} />
            <Button variant="secondary" size="sm" onClick={() => update("studentIds", [...new Set([...draft.studentIds, ...visible.map((member) => member.id)])])}>{text.selectAll}</Button>
            <Button variant="secondary" size="sm" onClick={() => update("studentIds", draft.studentIds.filter((id) => !visible.some((member) => member.id === id)))}>{text.selectNone}</Button>
          </div>
          {people.isPending ? <Loader /> : (
            <ul className="picker-list scroll">
              {visible.map((member) => (
                <li key={member.id}>
                  <label className="picker-check">
                    <input type="checkbox" checked={draft.studentIds.includes(member.id)} onChange={() => toggle("studentIds", member.id)} />
                    <span className="truncate">{member.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <small>{text.selectedStudents.replace("{count}", String(draft.studentIds.length))}</small>
        </fieldset>) : null}
        </Panel>

        <div className="form-actions sticky-actions">
          <Button variant="secondary" onClick={onDone}>{fr.actions.cancel}</Button>
          <Button type="submit" disabled={save.isPending}><Save size={16} />{fr.actions.save}</Button>
        </div>
      </form>
    </Card>
  );
}

export function ClassroomManagement() {
  const client = useQueryClient();
  const { showToast } = useToast();
  const list = useQuery(classroomQueries.list());
  const [form, setForm] = useState<{ id: string | null; draft: ClassroomInput } | null>(null);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    return (list.data ?? []).filter((room) => !needle || `${room.name} ${room.level} ${room.teacher.name}`.toLocaleLowerCase("fr").includes(needle));
  }, [list.data, query]);
  const remove = useMutation({
    mutationFn: (id: string) => classroomApi.deleteClassroom(id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["classrooms"] }),
        client.invalidateQueries({ queryKey: ["classroom"] }),
      ]);
      showToast(text.deleted);
    },
    onError: (error) => showToast(error instanceof Error ? error.message : fr.state.error),
  });

  if (form) {
    return <ClassroomForm key={form.id ?? "new"} initial={form.draft} editingId={form.id} onDone={() => setForm(null)} />;
  }

  return (
    <Card id="admin-classrooms" className="settings-card classroom-admin">
      <div className="settings-card-heading">
        <span><GraduationCap size={18} /></span>
        <div>
          <h2>{fr.settings.classrooms}</h2>
          <p>{text.subtitle}</p>
        </div>
        <Button onClick={() => setForm({ id: null, draft: emptyDraft })}><Plus size={16} />{text.add}</Button>
      </div>
      {list.isPending ? <Loader /> : list.isError ? (
        <div role="alert">{fr.state.error} <Button variant="secondary" onClick={() => void list.refetch()}>{fr.actions.retry}</Button></div>
      ) : list.data.length ? (
        <>
        <SearchField value={query} onChange={setQuery} label={ui.searchClassrooms} />
        {shown.length ? <ul className="classroom-admin-list">
          {shown.map((classroom) => (
            <li key={classroom.id}>
              <div className="classroom-admin-main">
                <strong className="truncate">{classroom.name}</strong>
                <small>{classroom.level} · {classroom.teacher.name}</small>
                <small>{classroom.moduleIds.length} {fr.classroom.modules.toLocaleLowerCase("fr")} · {classroom.studentCount} {fr.classroom.students.toLocaleLowerCase("fr")}</small>
              </div>
              <Link className="button button-secondary button-sm" href={`/classroom/${classroom.id}`}>{text.open}</Link>
              <Button variant="secondary" size="sm" onClick={() => setForm({ id: classroom.id, draft: toDraft(classroom) })}><Pencil size={14} />{text.edit}</Button>
              <Button
                variant="danger"
                size="sm"
                disabled={remove.isPending}
                aria-label={`${fr.actions.delete} : ${classroom.name}`}
                onClick={() => { if (window.confirm(text.confirmDelete.replace("{name}", classroom.name))) remove.mutate(classroom.id); }}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul> : <p className="forum-muted">{ui.noResults}</p>}
        </>
      ) : <EmptyState title={text.empty} />}
    </Card>
  );
}
