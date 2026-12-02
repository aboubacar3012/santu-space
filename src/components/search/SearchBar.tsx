"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";

export function SearchBar() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setExpanded(true);
        inputRef.current?.focus();
        setOpen(true);
      } else if (event.key === "Escape") {
        setOpen(false);
        setExpanded(false);
        if (expanded && wrapperRef.current?.contains(document.activeElement) &&
            toggleRef.current?.getClientRects().length) toggleRef.current.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [expanded]);
  const results = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => api.search(debounced),
    enabled: debounced.length >= 2 && debounced.length <= 100,
  });
  const visible = open && query.trim().length >= 2;
  const data = debounced === query.trim() ? results.data : undefined;
  return (
    <div ref={wrapperRef} className={`search-wrapper${expanded ? " search-expanded" : ""}`} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        ref={toggleRef}
        type="button"
        className="icon-button search-toggle"
        aria-label={expanded ? fr.search.close : fr.search.open}
        aria-expanded={expanded}
        aria-controls="global-search"
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? <X size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
      </button>
      <label className="search-bar">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">{fr.community.search}</span>
        <input id="global-search" ref={inputRef} type="search" maxLength={100} value={query} onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          placeholder={fr.community.search} aria-controls={visible ? "global-search-results" : undefined} />
        <kbd aria-label={fr.common.keyboardSearch}>⌘ / Ctrl K</kbd>
      </label>
      {visible ? <div id="global-search-results" className="search-results" role="region" aria-label={fr.search.results}>
        {!data && !results.isError ? <p role="status">{fr.state.loading}</p> : null}
        {results.isError && !data ? <p role="alert">{fr.state.error}</p> : null}
        {data ? <>
          {data.posts.map((post) => <Link key={post.id} href={`/posts/${post.id}`} onClick={() => setOpen(false)}><small>{fr.search.post}</small>{post.title}</Link>)}
          {data.comments.map((comment) => <Link key={comment.id} href={`/posts/${comment.postId}#comment-${comment.id}`} onClick={() => setOpen(false)}><small>{fr.search.comment}</small>{comment.content}</Link>)}
          {data.members.map((member) => <Link key={member.id} href={`/members#member-${member.id}`} onClick={() => setOpen(false)}><small>{fr.search.member}</small>{member.name}</Link>)}
          {!data.posts.length && !data.comments.length && !data.members.length ? <p>{fr.search.empty}</p> : null}
        </> : null}
      </div> : null}
    </div>
  );
}
