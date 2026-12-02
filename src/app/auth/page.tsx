"use client";

import { useState, type FormEvent } from "react";
import { School } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { fr } from "@/i18n/fr";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export default function AuthPage() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = signup
        ? await authClient.signUp.email({
            email,
            password,
            name: `${firstName.trim()} ${lastName.trim()}`,
            firstName,
            lastName,
          })
        : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(signup ? fr.auth.signUpError : fr.auth.signInError);
        return;
      }
      const returnTo = new URLSearchParams(window.location.search).get("returnTo");
      router.replace(returnTo && /^\/invite\/[A-Za-z0-9_-]{43}$/.test(returnTo) ? returnTo : "/");
      router.refresh();
    } catch {
      setError(signup ? fr.auth.signUpError : fr.auth.signInError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">
            <School size={22} aria-hidden="true" />
          </span>
          <span>{fr.brand}</span>
        </div>
        <h1>{signup ? fr.auth.signUp : fr.auth.signInTitle}</h1>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {signup ? (
            <>
              <label>
                {fr.auth.firstName}
                <input
                  autoComplete="given-name"
                  required
                  maxLength={60}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </label>
              <label>
                {fr.auth.lastName}
                <input
                  autoComplete="family-name"
                  required
                  maxLength={60}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </label>
            </>
          ) : null}
          <label>
            {fr.auth.email}
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={180}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            {fr.auth.password}
            <input
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 12 : undefined}
              maxLength={128}
              aria-describedby={signup ? "password-hint" : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {signup ? <small id="password-hint">{fr.auth.passwordHint}</small> : null}
          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={loading}>
            {loading ? fr.auth.loading : signup ? fr.auth.signUp : fr.auth.signIn}
          </Button>
        </form>
        <p>
          {signup ? fr.auth.hasAccount : fr.auth.noAccount}{" "}
          <button
            type="button"
            className="auth-switch"
            onClick={() => {
              setSignup(!signup);
              setError("");
              setPassword("");
            }}
          >
            {signup ? fr.auth.signIn : fr.auth.signUp}
          </button>
        </p>
      </section>
    </main>
  );
}
