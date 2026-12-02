"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  FolderKanban,
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  ListTree,
  Plus,
  Save,
  Settings2,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { useCommunity } from "@/components/community/CommunityContext";
import { fr } from "@/i18n/fr";
import type { Category } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/shared/Toast";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { Upcoming } from "@/components/shared/Upcoming";
import { ModuleManagement } from "@/components/admin/ModuleManagement";
import { ClassroomManagement } from "@/components/admin/ClassroomManagement";
import { AdminManagement } from "@/components/admin/AdminManagement";
import { CommunityBannerField } from "@/components/admin/CommunityBannerField";
import { CommunityIdentity } from "@/components/admin/CommunityIdentity";
import { InvitationLink } from "@/components/admin/InvitationLink";

const sections = ["admin-overview", "admin-members", "admin-general", "admin-categories", "admin-classrooms", "admin-modules", "admin-reports"] as const;

function subscribeSection(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function selectedSection() {
  const hash = window.location.hash.slice(1);
  return sections.find((item) => item === hash) ?? "admin-overview";
}

export default function SettingsPage() {
  const {
    community: initialCommunity,
    currentUser,
    updateCommunity,
    categories: initialCategories,
  } = useCommunity();
  const client = useQueryClient();
  const reportsQuery = useQuery({ ...queries.reports(), enabled: currentUser.role === "admin" });
  const reports = reportsQuery.data ?? [];
  const [name, setName] = useState(initialCommunity.name);
  const [description, setDescription] = useState(initialCommunity.description);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const loading = reportsQuery.isPending;
  const [saving, setSaving] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [destinationCategory, setDestinationCategory] = useState("");
  const section = useSyncExternalStore(subscribeSection, selectedSection, () => "admin-overview");
  const navRef = useRef<HTMLElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !window.matchMedia("(max-width: 820px)").matches) return;
    const active = nav.querySelector<HTMLElement>('[aria-current="location"]');
    if (!active) return;
    const bounds = nav.getBoundingClientRect();
    const link = active.getBoundingClientRect();
    if (link.left < bounds.left) nav.scrollLeft += link.left - bounds.left;
    else if (link.right > bounds.right) nav.scrollLeft += link.right - bounds.right;
  }, [section]);

  if (currentUser.role !== "admin") return <EmptyState title={fr.settings.adminOnly} />;

  function applyCategories(items: Category[]) {
    setCategories(items);
    void client.cancelQueries({ queryKey: queries.community().queryKey });
    client.setQueryData(
      queries.community().queryKey,
      (community) => community && { ...community, categories: items },
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.updateCommunity({ name, description });
      updateCommunity({ name, description });
      showToast(fr.settings.saved);
    } catch {
      showToast(fr.state.error);
    } finally {
      setSaving(false);
    }
  }

  async function addCategory() {
    if (!categoryName.trim()) return;
    const next = [
      ...categories,
      { id: "", name: categoryName.trim(), color: "green", order: categories.length },
    ];
    try {
      applyCategories(await api.saveCategories(next));
      setCategoryName("");
      showToast(fr.settings.categoryAdded);
    } catch {
      showToast(fr.state.error);
    }
  }

  async function removeCategory(id: string) {
    const next = categories
      .filter((category) => category.id !== id)
      .map((category, order) => ({ ...category, order }));
    try {
      applyCategories(
        await api.saveCategories(
          next,
          destinationCategory ? [{ fromId: id, toId: destinationCategory }] : [],
          [id],
        ),
      );
      setDeletingCategory(null);
      setDestinationCategory("");
      void client.invalidateQueries({ queryKey: ["posts"] });
      void client.invalidateQueries({ queryKey: ["post"] });
      showToast(fr.settings.categoryDeleted);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  function moveCategory(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    [next[index], next[target]] = [next[target], next[index]];
    void api
      .saveCategories(next.map((category, order) => ({ ...category, order })))
      .then(applyCategories)
      .catch(() => showToast(fr.state.error));
  }

  function renameCategory(id: string, name: string) {
    const next = categories.map((category) =>
      category.id === id ? { ...category, name } : category,
    );
    setCategories(next);
  }

  async function resolveReport(id: string) {
    try {
      await api.resolveReport(id);
      await client.cancelQueries({ queryKey: queries.reports().queryKey });
      client.setQueryData(queries.reports().queryKey, (items) =>
        items?.map((item) => (item.id === id ? { ...item, status: "reviewed" } : item)),
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "posts"] }),
        client.invalidateQueries({ queryKey: ["admin", "comments"] }),
        client.invalidateQueries({ queryKey: ["post"] }),
        client.invalidateQueries({ queryKey: ["comments"] }),
      ]);
      showToast(fr.settings.reportResolved);
    } catch {
      showToast(fr.state.error);
    }
  }

  return (
    <section className="settings-page">
      <div className="standard-page-heading">
        <div className="page-icon">
          <ShieldAlert size={23} />
        </div>
        <div>
          <p className="eyebrow">{initialCommunity.name}</p>
          <h1>{fr.settings.title}</h1>
          <p>{fr.settings.subtitle}</p>
        </div>
      </div>
      <div className="admin-dashboard">
        <aside className="admin-nav card">
          <div className="admin-nav-brand">
            <span>
              <Settings2 size={18} />
            </span>
            <div>
              <strong>{fr.community.settings}</strong>
              <small>{fr.settings.adminArea}</small>
            </div>
          </div>
          <nav ref={navRef} aria-label={fr.settings.navigation}>
            <a
              href="#admin-overview"
              className={section === "admin-overview" ? "active" : undefined}
              aria-current={section === "admin-overview" ? "location" : undefined}
            >
              <LayoutDashboard size={17} />
              {fr.settings.dashboard}
            </a>
            <a
              href="#admin-members"
              className={section === "admin-members" ? "active" : undefined}
              aria-current={section === "admin-members" ? "location" : undefined}
            >
              <Users size={17} />
              {fr.admin.members}
            </a>
            <a
              href="#admin-general"
              className={section === "admin-general" ? "active" : undefined}
              aria-current={section === "admin-general" ? "location" : undefined}
            >
              <Settings2 size={17} />
              {fr.settings.general}
            </a>
            <a
              href="#admin-categories"
              className={section === "admin-categories" ? "active" : undefined}
              aria-current={section === "admin-categories" ? "location" : undefined}
            >
              <ListTree size={17} />
              {fr.settings.categories}
            </a>
            <a
              href="#admin-classrooms"
              className={section === "admin-classrooms" ? "active" : undefined}
              aria-current={section === "admin-classrooms" ? "location" : undefined}
            >
              <GraduationCap size={17} />
              {fr.settings.classrooms}
            </a>
            <a
              href="#admin-modules"
              className={section === "admin-modules" ? "active" : undefined}
              aria-current={section === "admin-modules" ? "location" : undefined}
            >
              <BookOpen size={17} />
              {fr.settings.modules}
            </a>
            <a
              href="#admin-reports"
              className={section === "admin-reports" ? "active" : undefined}
              aria-current={section === "admin-reports" ? "location" : undefined}
            >
              <ShieldAlert size={17} />
              {fr.settings.reports}
              {reportsQuery.data ? (
                <span>{reports.filter((report) => report.status === "pending").length}</span>
              ) : null}
            </a>
          </nav>
          <div className="admin-nav-account">
            <strong>{currentUser.name}</strong>
            <small>{fr.members.admin}</small>
          </div>
        </aside>
        <div className="settings-main admin-main">
          {section === "admin-overview" ? <section id="admin-overview" className="admin-overview">
            <Card>
              <span className="admin-stat-icon">
                <Users size={19} />
              </span>
              <div>
                <strong>{initialCommunity.memberCount.toLocaleString("fr-FR")}</strong>
                <small>{fr.settings.memberCount}</small>
              </div>
            </Card>
            <Card>
              <span className="admin-stat-icon secondary">
                <FolderKanban size={19} />
              </span>
              <div>
                <strong>{categories.length}</strong>
                <small>{fr.settings.categoryCount}</small>
              </div>
            </Card>
            <Card>
              <span className="admin-stat-icon warning">
                <ShieldAlert size={19} />
              </span>
              <div>
                <strong>
                  {reportsQuery.data
                    ? reports.filter((report) => report.status === "pending").length
                    : "—"}
                </strong>
                <small>{fr.settings.pendingReports}</small>
              </div>
            </Card>
          </section> : null}
          {section === "admin-members" ? <AdminManagement currentUserId={currentUser.id} /> : null}
          {section === "admin-general" ? <Card id="admin-general" className="settings-card linkup-card">
            <div className="settings-card-heading">
              <span>
                <Settings2 size={18} />
              </span>
              <div>
                <h2>{fr.settings.general}</h2>
                <p>{fr.settings.subtitle}</p>
              </div>
            </div>
            <CommunityIdentity />
            <form onSubmit={(event) => void save(event)} className="settings-form community-settings-form">
              <div className="community-settings-field">
                <label htmlFor="community-name">{fr.settings.name}</label>
                <input
                  id="community-name"
                  aria-describedby="community-name-count"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                <small id="community-name-count">{name.length} / 120</small>
              </div>
              <div className="community-settings-field">
                <label htmlFor="community-description">{fr.settings.description}</label>
                <textarea
                  id="community-description"
                  aria-describedby="community-description-count"
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
                <small id="community-description-count">{description.length} / 1000</small>
              </div>
              <CommunityBannerField />
              <Button type="submit" disabled={saving}>
                <Save size={16} />
                {saving ? fr.post.sending : fr.actions.save}
              </Button>
            </form>
            <InvitationLink />
          </Card> : null}
          {section === "admin-categories" ? <Card id="admin-categories" className="settings-card linkup-card">
            <div className="settings-card-heading">
              <span>
                <ListTree size={18} />
              </span>
              <div>
                <h2>{fr.settings.categories}</h2>
                <p>{fr.settings.manageContent}</p>
              </div>
            </div>
            <div className="category-manager">
              {categories.map((category, index) => (
                <div key={category.id}>
                  <div className="category-manager-row">
                    <i className={`category-dot category-${category.color}`} />
                    <input
                      value={category.name}
                      onChange={(event) => renameCategory(category.id, event.target.value)}
                      onBlur={() =>
                        void api
                          .saveCategories(categories)
                          .then(applyCategories)
                          .catch(() => showToast(fr.state.error))
                      }
                    />
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveCategory(index, -1)}
                      aria-label={fr.common.moveUp}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={index === categories.length - 1}
                      onClick={() => moveCategory(index, 1)}
                      aria-label={fr.common.moveDown}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeletingCategory(category.id);
                        setDestinationCategory("");
                      }}
                      aria-label={fr.common.remove}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {deletingCategory === category.id ? (
                    <div className="category-delete">
                      <label>
                        {fr.settings.moveCategoryPosts}
                        <select
                          value={destinationCategory}
                          onChange={(event) => setDestinationCategory(event.target.value)}
                        >
                          <option value="">{fr.settings.deleteEmptyCategory}</option>
                          {categories
                            .filter((item) => item.id !== category.id)
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <Button variant="secondary" onClick={() => setDeletingCategory(null)}>
                        {fr.actions.cancel}
                      </Button>
                      <Button variant="danger" onClick={() => void removeCategory(category.id)}>
                        {fr.actions.delete}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="add-category">
              <input
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                placeholder={fr.settings.categoryName}
              />
              <Button variant="secondary" onClick={() => void addCategory()}>
                <Plus size={16} />
                {fr.actions.add}
              </Button>
            </div>
          </Card> : null}
          {section === "admin-classrooms" ? <ClassroomManagement /> : null}
          {section === "admin-modules" ? <ModuleManagement /> : null}
          {section === "admin-reports" ? <Card id="admin-reports" className="reports-card linkup-card">
            <div className="settings-card-heading">
              <span>
                <BarChart3 size={18} />
              </span>
              <div>
                <h2>{fr.settings.reports}</h2>
                <p>{fr.settings.recentActivity}</p>
              </div>
            </div>
            {loading ? (
              <Loader />
            ) : reportsQuery.isError && !reportsQuery.data ? (
              <div role="alert">
                {fr.state.error}{" "}
                <Button variant="secondary" onClick={() => void reportsQuery.refetch()}>
                  {fr.actions.retry}
                </Button>
              </div>
            ) : reports.filter((report) => report.status === "pending").length ? (
              reports
                .filter((report) => report.status === "pending")
                .map((report) => (
                  <div className="report-item" key={report.id}>
                    <strong>{report.reason}</strong>
                    <Link className="report-link" href={`/posts/${report.postId}${report.commentId ? `#comment-${report.commentId}` : ""}`}>
                      {report.commentId ? fr.settings.viewComment : fr.settings.viewPost}
                    </Link>
                    <small>
                      {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(
                        new Date(report.createdAt),
                      )}
                    </small>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void resolveReport(report.id)}
                    >
                      <Check size={14} />
                      {fr.settings.resolve}
                    </Button>
                  </div>
                ))
            ) : (
              <p className="report-empty">{fr.settings.noReports}</p>
            )}
          </Card> : null}
        </div>
      </div>
    </section>
  );
}
