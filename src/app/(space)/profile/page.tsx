"use client";

import { Eye, EyeOff, Mail, Phone, Save, ShieldCheck, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import type { Member } from "@/types";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SecureUpload } from "@/components/shared/SecureUpload";
import { useToast } from "@/components/shared/Toast";
import { useCommunity } from "@/components/community/CommunityContext";

type ProfileForm = Pick<
  Member,
  "firstName" | "lastName" | "email" | "phone" | "showEmail" | "showPhone"
>;

export default function ProfilePage() {
  const { currentUser: profile, updateCurrentUser } = useCommunity();
  const [form, setForm] = useState<ProfileForm>(() => ({
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    phone: profile.phone,
    showEmail: profile.showEmail,
    showPhone: profile.showPhone,
  }));
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { showToast } = useToast();

  async function savePhoto(file: { key: string }) {
    try {
      const { avatarUrl } = await api.updateAvatar(file.key);
      updateCurrentUser({ ...profile, avatarUrl });
      showToast(fr.profile.photoSaved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  async function removePhoto() {
    try {
      await api.removeAvatar();
      updateCurrentUser({ ...profile, avatarUrl: undefined });
      showToast(fr.profile.photoRemoved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  function update<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      const updated = await api.updateProfile(form);
      updateCurrentUser(updated);
      setForm({
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
        phone: updated.phone,
        showEmail: updated.showEmail,
        showPhone: updated.showPhone,
      });
      showToast(fr.profile.saved);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const publicPreview: Member = {
    ...profile,
    ...form,
    name: `${form.firstName} ${form.lastName}`.trim(),
    initials: `${form.firstName[0] ?? ""}${form.lastName[0] ?? ""}`.toUpperCase(),
  };

  return (
    <section className="profile-page">
      <div className="standard-page-heading">
        <div className="page-icon">
          <UserRound size={23} />
        </div>
        <div>
          <p className="eyebrow">{fr.profile.account}</p>
          <h1>{fr.profile.title}</h1>
          <p>{fr.profile.subtitle}</p>
        </div>
      </div>

      <div className="profile-grid">
        <div className="profile-main">
          <form onSubmit={save}>
            <Card className="profile-card linkup-card">
              <div className="profile-form-heading">
                <span className="profile-form-icon">
                  <UserRound size={18} />
                </span>
                <div>
                  <h2>{fr.profile.identity}</h2>
                  <p>{fr.profile.identityHint}</p>
                </div>
              </div>
              <div className="profile-avatar-upload">
                <Avatar member={publicPreview} size="xl" />
                <div>
                  <strong>{fr.profile.photo}</strong>
                  <p>{fr.profile.photoHint}</p>
                  <div className="profile-avatar-actions">
                    <SecureUpload kind="user-avatar" label={fr.profile.changePhoto} onUploaded={savePhoto} />
                    {profile.avatarUrl ? (
                      <Button variant="ghost" onClick={() => void removePhoto()}>{fr.profile.removePhoto}</Button>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="profile-fields two-columns">
                <label>
                  {fr.profile.firstName}
                  <input
                    required
                    autoComplete="given-name"
                    value={form.firstName}
                    onChange={(event) => update("firstName", event.target.value)}
                  />
                </label>
                <label>
                  {fr.profile.lastName}
                  <input
                    required
                    autoComplete="family-name"
                    value={form.lastName}
                    onChange={(event) => update("lastName", event.target.value)}
                  />
                </label>
              </div>
            </Card>

            <Card className="profile-card linkup-card">
              <div className="profile-form-heading">
                <span className="profile-form-icon">
                  <Mail size={18} />
                </span>
                <div>
                  <h2>{fr.profile.contact}</h2>
                  <p>{fr.profile.contactHint}</p>
                </div>
              </div>
              <div className="profile-fields">
                <div className="profile-contact-field">
                  <label>
                    {fr.profile.email}
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={form.email ?? ""}
                      onChange={(event) => update("email", event.target.value)}
                      aria-describedby="email-visibility-status"
                    />
                  </label>
                  <label className="visibility-switch">
                    <input
                      type="checkbox"
                      checked={form.showEmail}
                      onChange={(event) => update("showEmail", event.target.checked)}
                    />
                    <span aria-hidden="true" />
                    <strong>{fr.profile.showEmail}</strong>
                  </label>
                  <small
                    id="email-visibility-status"
                    className={form.showEmail ? "visibility-visible" : "visibility-hidden"}
                  >
                    {form.showEmail ? <Eye size={13} /> : <EyeOff size={13} />}
                    {form.showEmail ? fr.profile.visible : fr.profile.hidden}
                  </small>
                </div>
                <div className="profile-contact-field">
                  <label>
                    {fr.profile.phone}
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={form.phone ?? ""}
                      onChange={(event) => update("phone", event.target.value)}
                      aria-describedby="phone-hint phone-visibility-status"
                      placeholder={fr.profile.phonePlaceholder}
                    />
                  </label>
                  <label className="visibility-switch">
                    <input
                      type="checkbox"
                      checked={form.showPhone}
                      onChange={(event) => update("showPhone", event.target.checked)}
                    />
                    <span aria-hidden="true" />
                    <strong>{fr.profile.showPhone}</strong>
                  </label>
                  <small id="phone-hint">{fr.profile.phoneOptional}</small>
                  <small
                    id="phone-visibility-status"
                    className={form.showPhone ? "visibility-visible" : "visibility-hidden"}
                  >
                    {form.showPhone ? <Eye size={13} /> : <EyeOff size={13} />}
                    {form.showPhone ? fr.profile.visible : fr.profile.hidden}
                  </small>
                </div>
              </div>
            </Card>

            {saveFailed ? (
              <p className="profile-save-error" role="alert">
                {fr.profile.saveFailed}
              </p>
            ) : null}
            <div className="profile-save-bar">
              <Button type="submit" disabled={saving}>
                <Save size={16} />
                {saving ? fr.profile.saving : fr.profile.save}
              </Button>
            </div>
          </form>
        </div>

        <aside className="profile-side">
          <Card className="profile-preview-card">
            <p className="eyebrow">{fr.profile.preview}</p>
            <Avatar member={publicPreview} size="xl" />
            <h2>{publicPreview.name || profile.name}</h2>
            <span className={`role-badge role-${profile.role}`}>{fr.members[profile.role]}</span>
            <div className="profile-preview-data">
              {form.showEmail && form.email ? (
                <span>
                  <Mail size={15} />
                  {form.email}
                </span>
              ) : null}
              {form.showPhone && form.phone ? (
                <span>
                  <Phone size={15} />
                  {form.phone}
                </span>
              ) : null}
              {!form.showEmail && !form.showPhone ? (
                <span>
                  <EyeOff size={15} />
                  {fr.profile.hidden}
                </span>
              ) : null}
            </div>
          </Card>
          <Card className="privacy-note linkup-card">
            <span>
              <ShieldCheck size={20} />
            </span>
            <h2>{fr.profile.privacyTitle}</h2>
            <p>{fr.profile.privacyDescription}</p>
          </Card>
        </aside>
      </div>
    </section>
  );
}
