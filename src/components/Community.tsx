import { useFeedback } from "./feedbackContext";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Building2, LogOut, Plus, RefreshCw, Search, UsersRound } from "lucide-react";
import { Button } from "./ui/button";
import { HoldToConfirmButton } from "./ui/HoldToConfirmButton";
import { Card } from "./ui/card";
import { InviteFriendsButton } from './InviteFriendsButton';
import * as api from "../data/community";
import { FEED_PAGE_SIZE, type Club, type ClubPost, type FeedSport } from "../domain/community";
import { calculateScore } from "../domain/scoring";
import { CLASS_LABELS, isTimeResult } from "../domain/disciplines";
import type { CompetitionResult } from "../domain/types";
import { SharePublicationPreview } from "./SharePublicationPreview";

const date = (value: string) =>
  new Date(
    value.length === 10 ? `${value}T12:00:00` : value,
  ).toLocaleDateString("de-DE");
export function Community({
  userId,
  results,
  refreshVersion,
  suggestedClubs,
  createResult,
  discoverClubs = false,
}: {
  refreshVersion: number;
  userId: string;
  results: CompetitionResult[];
  suggestedClubs: string[];
  createResult: () => void;
  discoverClubs?: boolean;
}) {
  const { notify } = useFeedback();
  const [pending, setPending] = useState<string | null>(null);
  const [tab, setTab] = useState<"feed" | "clubs">(discoverClubs ? "clubs" : "feed");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [found, setFound] = useState<Club[]>([]);
  const [posts, setPosts] = useState<ClubPost[]>([]);
  const [feedSport, setFeedSport] = useState<FeedSport>("all");
  const [feedRevision, setFeedRevision] = useState(0);
  const [selected, setSelected] = useState<Club | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadedFeed, setLoadedFeed] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [more, setMore] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");
  const [clubId, setClubId] = useState("");
  const [resultId, setResultId] = useState("");
  const [caption, setCaption] = useState("");
  const [approved, setApproved] = useState("");
  const complete = useMemo(
    () =>
      results
        .filter((r) => calculateScore(r).complete)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [results],
  );
  const chosen = complete.find((r) => r.id === resultId);
  const targetClub = clubs.find(club => club.id === clubId);
  const consentKey = chosen && targetClub
    ? JSON.stringify([clubId, chosen.id, chosen.updatedAt, caption.trim()])
    : "";
  const consent = consentKey !== "" && approved === consentKey;
  const member = selected ? clubs.some((c) => c.id === selected.id) : false;
  const ids = selected ? (member ? [selected.id] : []) : clubs.map((c) => c.id);
  const visiblePosts = posts.filter((p) => ids.includes(p.club_id) && pending !== p.id);
  const refresh = useCallback(async () => {
    const memberships = await api.myMemberships(userId);
    const own = await api.myClubs(memberships.map((m) => m.club_id));
    setClubs(own);
    return own;
  }, [userId]);
  useEffect(() => {
    let active = true;
    api
      .myMemberships(userId)
      .then((m) => api.myClubs(m.map((v) => v.club_id)))
      .then((data) => {
        if (active) {
          setClubs(data);
          setError("");
        }
      })
      .catch(() => {
        if (active) setError("Community nicht erreichbar. Bitte erneut laden.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, refreshVersion]);
  const clubKey = ids.join(",");
  const feedKey = JSON.stringify([clubKey, feedSport, refreshVersion, feedRevision]);
  const activeFeed = useRef(feedKey);
  useLayoutEffect(() => { activeFeed.current = feedKey; }, [feedKey]);
  useEffect(() => {
    let active = true;
    api
      .loadFeed(clubKey ? clubKey.split(",") : [], feedSport)
      .then((data) => {
        if (active) {
          setPosts(data);
          setMore(data.length === FEED_PAGE_SIZE);
        }
      })
      .catch(() => {
        if (active) {
          setPosts([]);
          setMore(false);
          setError("Feed konnte nicht geladen werden. Bitte erneut laden.");
        }
      })
      .finally(() => { if (active) setLoadedFeed(feedKey); });
    return () => {
      active = false;
    };
  }, [clubKey, feedSport, feedKey]);
  useEffect(() => {
    let active = true;
    if (tab !== "clubs") return;
    const timer = window.setTimeout(() => {
      api
        .searchClubs(search)
        .then((data) => {
          if (active) setFound(data);
        })
        .catch(() => {
          if (active) setError("Vereinssuche nicht erreichbar.");
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      active = false;
    };
  }, [tab, search, refreshVersion]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Aktion fehlgeschlagen. Bitte erneut versuchen.",
      );
    } finally {
      setBusy(false);
    }
  }
  // Server deletion also removes linked posts. Keep it cancellable without
  // re-publishing anyone's content or changing the original membership.
  function deferRemoval(id: string, title: string, remove: () => Promise<void>) {
    setPending(id);
    setMessage("");
    setError("");
    notify({
      kind: "cleared", title,
      message: "Wird in 8 Sekunden ausgeführt.",
      undo: () => setPending(null),
      onExpire: async () => {
        setBusy(true);
        try {
          await remove();
          window.dispatchEvent(new Event("dogsports-feed-refresh"));
        } finally {
          setPending(null);
          setBusy(false);
        }
      },
    });
  }
  return (
    <section className="space-y-4" data-no-app-swipe={tab === "clubs" || selected ? true : undefined}>
      <div className="dashboard-heading">
        <h1>{tab === "feed" ? "Vereinsfeed" : "Vereine entdecken"}</h1>
        <div className="flex items-center gap-2">
          {tab === "clubs" ? (
            <Button variant="secondary" data-screen-back onClick={() => setTab("feed")}>
              <ArrowLeft size={18} /> Zum Vereinsfeed
            </Button>
          ) : !selected && clubs.length > 0 && (
            <Button variant="secondary" onClick={() => setTab("clubs")}>
              <Search size={18} /> Vereine entdecken
            </Button>
          )}
          <Button
            variant="secondary"
            size="icon"
            aria-label="Aktualisieren"
            title="Aktualisieren"
            disabled={busy || pending !== null}
            onClick={() =>
              void run(async () => {
                await refresh();
                if (tab === "clubs") setFound(await api.searchClubs(search));
                else setFeedRevision(current => current + 1);
                setMessage("Aktualisiert.");
              })
            }
          >
            <RefreshCw className={busy ? "animate-spin" : ""} size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>
      {error ? (
        <Card role="alert">
          <p>{error}</p>
          <p className="text-sm text-muted">
            Deine gespeicherten Leistungen findest du weiterhin unter „Ergebnisse“.
          </p>
        </Card>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      {loading ? <p role="status">Vereine werden geladen …</p> : null}
      {selected ? (
        <Card className="space-y-3">
          <Button variant="ghost" data-screen-back onClick={() => setSelected(null)}>
            <ArrowLeft aria-hidden="true" size={18} /> Zurück zur Übersicht
          </Button>
          <p className="eyebrow text-teal">
            VEREINSSEITE · OFFENE COMMUNITY-GRUPPE
          </p>
          <h2>{selected.name}</h2>
          <p className="text-sm text-muted">Vereins-ID: {selected.public_id}</p>
          <p>{selected.city || "Kein Ort angegeben"}</p>
          <p className="whitespace-pre-wrap break-words">
            {selected.description || "Noch keine Beschreibung."}
          </p>
          <p className="text-sm text-muted">
            In der App angelegte Gruppe; keine Bestätigung einer offiziellen
            Vereinsmitgliedschaft.
          </p>
          {member ? (
            <>
              <p>
                ✓ Du bist beigetreten. Beiträge sind nur für Mitglieder
                sichtbar.
              </p>
              <p className="text-sm text-muted">
                Beim Austritt werden deine Beiträge in diesem Verein entfernt.
                Deine privaten Ergebnisse bleiben erhalten.
              </p>
              <HoldToConfirmButton
                key={selected.id}
                label="Verein verlassen"
                confirmText={`Den Verein „${selected.name}“ verlassen? Deine Beiträge in diesem Verein werden entfernt.`}
                icon={LogOut}
                disabled={busy || pending !== null}
                onConfirm={() => deferRemoval(selected.id, "Vereinsaustritt vorgemerkt", async () => {
                  await api.leaveClub(selected.id, userId);
                  setClubs(current => current.filter(c => c.id !== selected.id));
                  setMessage("Verein verlassen.");
                })}
              />
            </>
          ) : (
            <Button
              disabled={busy || pending !== null}
              onClick={() =>
                void run(async () => {
                  await api.joinClub(selected.id, userId);
                  await refresh();
                  setMessage("Du bist dem Verein beigetreten.");
                })
              }
            >
              Verein beitreten
            </Button>
          )}
        </Card>
      ) : null}
      {tab === "clubs" && !selected ? (
        <>
          <Card className="space-y-3">
            <h2>Vereine suchen</h2>
            <label className="field club-search">
              <Search size={18} aria-hidden="true" /> Vereinsname oder Vereins-ID
              <input
                type="search"
                maxLength={100}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Verein suchen …"
              />
            </label>
            {suggestedClubs.length ? (
              <div className="flex flex-wrap gap-2">
                {suggestedClubs.map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant="secondary"
                    onClick={() => setSearch(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            ) : null}
            <p className="text-sm text-muted">
              Bis zu 50 Treffer. Deine Profilangabe ist ein Suchvorschlag; der
              Beitritt erfolgt hier separat.
            </p>
            {found.length ? (
              found.map((c) => (
                <button
                  key={c.id}
                  className="community-club"
                  onClick={() => {
                    setSelected(c);
                    setTab("feed");
                  }}
                >
                  <Building2 aria-hidden="true" />
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.public_id}</small>
                    <small>
                      {c.city || "Ohne Ortsangabe"}
                      {clubs.some((m) => m.id === c.id) ? " · Beigetreten" : ""}
                    </small>
                  </span>
                  <ChevronRight aria-hidden="true" />
                </button>
              ))
            ) : (
              <p>
                Keine passenden Vereine gefunden. Suche anders oder lege deinen
                Verein an.
              </p>
            )}
          </Card>
          <Card>
            <details>
              <summary className="cursor-pointer font-bold">
                Neuen Verein anlegen
              </summary>
              <form
                className="space-y-3 mt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const id = await api.createClub(name, city, description);
                    const own = await refresh();
                    setSelected(own.find((c) => c.id === id) ?? null);
                    setTab("feed");
                    setName("");
                    setCity("");
                    setDescription("");
                    setMessage("Verein angelegt. Du bist das erste Mitglied.");
                  });
                }}
              >
                <label className="field">
                  Vereinsname
                  <input
                    required
                    minLength={3}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="field">
                  Ort
                  <input
                    maxLength={100}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </label>
                <label className="field">
                  Beschreibung
                  <textarea
                    maxLength={1500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>
                <p className="text-sm text-muted">
                  Name, Ort und Beschreibung sind für angemeldete Nutzer
                  sichtbar. Jeder kann der Gruppe beitreten.
                </p>
                <Button disabled={busy || name.trim().length < 3}>
                  Verein anlegen und beitreten
                </Button>
              </form>
            </details>
          </Card>
        </>
      ) : null}
      {tab === "feed" && !loading && !error && !selected && !clubs.length && (
        <Card className="feed-welcome">
          <img src={`${import.meta.env.BASE_URL}jump.webp`}
            srcSet={`${import.meta.env.BASE_URL}jump-720.webp 720w, ${import.meta.env.BASE_URL}jump.webp 1122w`}
            sizes="(max-width: 720px) 100vw, 560px" alt="" />
          <div>
            <h2>Finde deinen Verein</h2>
            <p className="text-muted">Tritt einem Verein bei, um die Ergebnisse anderer Mitglieder zu sehen und eigene Erfolge zu teilen.</p>
            <Button onClick={() => setTab("clubs")}><Search size={18} /> Verein finden</Button>
            {!results.length && <Button type="button" variant="secondary" onClick={createResult}><Plus size={18} /> Erstes Ergebnis erfassen</Button>}
            <InviteFriendsButton />
          </div>
        </Card>
      )}
      {tab === "feed" && clubs.length > 0 && (!selected || member) && (
        <div className="feed-layout">
          <div className="space-y-4 min-w-0">
            <h2 className="sr-only">Neuigkeiten aus deinen Vereinen</h2>
            <div className="community-tabs feed-sport-filter" role="group" aria-label="Vereinsfeed nach Sportart filtern">
              {([["all", "Alle Beiträge"], ["ths", "THS"], ["ibgh", "IBGH"]] as const).map(([key, label]) => (
                <button key={key} type="button" className={feedSport === key ? "active" : ""}
                  aria-pressed={feedSport === key} onClick={() => setFeedSport(key)}>{label}</button>
              ))}
            </div>
            {loadedFeed !== feedKey ? <p role="status">Beiträge werden geladen …</p> : !visiblePosts.length ? (
              !error && <Card>
                <h3>{feedSport === "all" ? "Noch keine Beiträge" : "Keine Beiträge für diese Sportart"}</h3>
                <p className="mt-2 text-muted">{feedSport === "all" ? "Sobald ein Mitglied ein Ergebnis teilt, erscheint es hier." : "Unter „Alle Beiträge“ findest du die Ergebnisse beider Sportarten."}</p>
              </Card>
            ) : (
              visiblePosts.map((p) => (
                <Card key={p.id} className="feed-post min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-teal">
                      {clubs.find((c) => c.id === p.club_id)?.name}
                    </p>
                    <time className="text-xs text-muted" dateTime={p.created_at}>{date(p.created_at)}</time>
                  </div>
                  <h3>{p.author_name} mit {p.dog_name}</h3>
                  {p.caption && <p className="whitespace-pre-wrap">{p.caption}</p>}
                  <div className="glass-inset p-4">
                    <p>
                      {CLASS_LABELS[p.discipline]} · {p.event_name}
                    </p>
                    <p className="text-2xl font-black">
                      {Number(p.total).toLocaleString("de-DE", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      {isTimeResult(p.discipline) ? "Sekunden" : "Punkte"}
                    </p>
                    <p className="text-sm">
                      Ergebnis vom {date(p.result_date)}
                    </p>
                  </div>
                  <p className="flex items-center gap-2 text-xs text-muted">
                    <UsersRound size={16} aria-hidden="true" /> Nur für Vereinsmitglieder sichtbar
                  </p>
                  {p.user_id === userId ? (
                    <HoldToConfirmButton
                      label="Beitrag zurückziehen"
                      confirmText={`Den Beitrag „${p.event_name}“ aus dem Vereinsfeed zurückziehen?`}
                      disabled={busy || pending !== null}
                      onConfirm={() => deferRemoval(p.id, "Beitrag ausgeblendet", async () => {
                        await api.withdrawPost(p.id, userId);
                        setPosts(current => current.filter(post => post.id !== p.id));
                        setMessage("Beitrag zurückgezogen.");
                      })}
                    />
                  ) : null}
                </Card>
              ))
            )}
            {loadedFeed === feedKey && more && posts.length ? (
              <Button
                disabled={busy || pending !== null}
                variant="secondary"
                onClick={() =>
                  void run(async () => {
                    const next = await api.loadFeed(ids, feedSport, posts.at(-1));
                    if (activeFeed.current !== feedKey) return;
                    setPosts((old) => [
                      ...old,
                      ...next.filter((n) => !old.some((p) => p.id === n.id)),
                    ]);
                    setMore(next.length === FEED_PAGE_SIZE);
                  })
                }
              >
                Weitere Beiträge laden
              </Button>
            ) : null}
          </div>
          <aside className="space-y-4 min-w-0">
            {!selected && (
              <Card className="space-y-3">
                <h2>Meine Vereine</h2>
                {clubs.map((c) => (
                  <button
                    key={c.id}
                    className="community-club"
                    onClick={() => setSelected(c)}
                  >
                    <UsersRound aria-hidden="true" />
                    <span>
                      <strong>{c.name}</strong>
                      <small>{c.public_id}</small>
                      <small>{c.city}</small>
                    </span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </Card>
            )}
            <Card>
              <details>
                <summary className="cursor-pointer font-bold">
                  Ergebnis im Verein teilen
                </summary>
                <form
                  className="space-y-3 mt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      !chosen ||
                      !consent ||
                      !targetClub
                    )
                      return;
                    void run(async () => {
                      await api.publishResult(clubId, userId, chosen, caption);
                      setCaption("");
                      setApproved("");
                      setResultId("");
                      setFeedRevision(current => current + 1);
                      setMessage(
                        "Ergebnis geteilt. Es ist für Mitglieder des gewählten Vereins sichtbar.",
                      );
                    });
                  }}
                >
                  <label className="field">
                    Verein
                    <select
                      aria-label="Verein"
                      required
                      value={clubId}
                      onChange={(e) => {
                        setClubId(e.target.value);
                        setApproved("");
                      }}
                    >
                      <option value="">Bitte auswählen</option>
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Vollständiges Ergebnis
                    <select
                      aria-label="Vollständiges Ergebnis"
                      required
                      value={resultId}
                      onChange={(e) => {
                        setResultId(e.target.value);
                        setApproved("");
                      }}
                    >
                      <option value="">Bitte auswählen</option>
                      {complete.map((r) => (
                        <option key={r.id} value={r.id}>
                          {CLASS_LABELS[r.className]} · {date(r.date)} · {r.event} · {r.dog}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!complete.length ? (
                    <p>
                      Im Vereinsfeed kannst du vollständige Ergebnisse aus THS und IBGH teilen.
                    </p>
                  ) : null}
                  <label className="field">
                    Dein Beitrag (optional)
                    <textarea
                      maxLength={1000}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                    />
                  </label>
                  {chosen && <SharePublicationPreview clubName={targetClub?.name} result={chosen} caption={caption} />}
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      disabled={!consentKey}
                      checked={consent}
                      onChange={event => setApproved(event.target.checked ? consentKey : "")}
                    />
                    <span>
                      Ich möchte diese Zusammenfassung mit allen aktuellen und
                      künftigen Mitgliedern des gewählten Vereins teilen und
                      darf die genannten Personen veröffentlichen.
                    </span>
                  </label>
                  <p className="text-sm text-muted">
                    Geteilt wird der angezeigte Stand. Spätere Änderungen am
                    privaten Ergebnis aktualisieren den Beitrag nicht. Du kannst
                    ihn zurückziehen und erneut teilen.
                  </p>
                  <Button disabled={busy || !chosen || !consent || !clubId}>
                    Im Vereinsfeed veröffentlichen
                  </Button>
                </form>
              </details>
            </Card>
            <InviteFriendsButton />
          </aside>
        </div>
      )}
    </section>
  );
}
