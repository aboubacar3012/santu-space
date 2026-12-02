"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Copy } from "lucide-react";
import { fr } from "@/i18n/fr";
import { buildLandingContactEmail } from "@/lib/landing-contact";
import "./landing.css";

export function ContactForm() {
  const [prepared, setPrepared] = useState<ReturnType<typeof buildLandingContactEmail> | null>(null);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const previewRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (prepared) previewRef.current?.focus();
  }, [prepared]);

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      project: String(data.get("project") ?? "").trim(),
    };
    if (Object.values(values).some((value) => !value)) {
      setError(fr.landing.requiredError);
      setPrepared(null);
      return;
    }
    setError("");
    setCopyStatus("");
    setPrepared(buildLandingContactEmail(values));
  }

  async function copy() {
    if (!prepared) return;
    try {
      await navigator.clipboard.writeText(prepared.body);
      setCopyStatus(fr.landing.copied);
    } catch {
      setCopyStatus(fr.landing.copyError);
    }
  }

  return (
    <div className="landing-formCard">
      <form className="landing-form" onSubmit={prepare} onChange={() => { setPrepared(null); setError(""); setCopyStatus(""); }}>
        <div className="landing-formRow">
          <label>
            {fr.landing.name}
            <input name="name" autoComplete="name" maxLength={100} required />
          </label>
          <label>
            {fr.landing.email}
            <input name="email" type="email" autoComplete="email" maxLength={180} required />
          </label>
        </div>
        <label>
          {fr.landing.phone}
          <input name="phone" type="tel" autoComplete="tel" maxLength={32} required />
        </label>
        <label>
          {fr.landing.project}
          <textarea name="project" rows={4} maxLength={600} placeholder={fr.landing.projectPlaceholder} required />
        </label>
        {error ? <p className="landing-formError" role="alert">{error}</p> : null}
        <button className="landing-submitButton" type="submit">
          {fr.landing.prepare}<ArrowUpRight size={18} aria-hidden="true" />
        </button>
      </form>
      {prepared ? (
        <section ref={previewRef} tabIndex={-1} className="landing-mailPreview" aria-labelledby="mail-preview-title">
          <h3 id="mail-preview-title">{fr.landing.previewTitleMail}</h3>
          <p>{fr.landing.previewDescription}</p>
          <p><strong>{fr.landing.recipientLabel} :</strong> {fr.landing.mailRecipient}</p>
          <p><strong>{fr.landing.subjectLabel} :</strong> {fr.landing.mailSubject}</p>
          <label htmlFor="mail-preview">{fr.landing.previewLabel}</label>
          <textarea id="mail-preview" value={prepared.body} readOnly rows={9} onFocus={(event) => event.currentTarget.select()} />
          <div className="landing-mailActions">
            <a className="landing-submitButton" href={prepared.href}>{fr.landing.openMail}<ArrowUpRight size={18} aria-hidden="true" /></a>
            <button type="button" className="landing-copyButton" onClick={() => void copy()}><Copy size={17} aria-hidden="true" />{fr.landing.copyMail}</button>
          </div>
          {copyStatus ? <p role="status">{copyStatus}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
