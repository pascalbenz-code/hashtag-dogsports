import {
  lazy,
  Suspense,
  Activity,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  Eraser,
  Medal,
  Plus,
  Save,
  Search,
  Share2,
  Settings,
  UsersRound,
} from "lucide-react";
import {
  db,
  deleteResult,
  importBackup,
  saveResult,
} from "./data/db";
import {
  type Backup,
  readBackupFile,
  serializeBackup,
  toCsv,
} from "./data/backup";
import { calculateScore, getAgeGroup } from "./domain/scoring";
import { bestIds, filterAndSort, type ResultFilters } from "./domain/results";
import { calculateStatistics, type Direction } from "./domain/statistics";
import type {
  CompetitionResult,
  CompetitionType,
  Qualification,
} from "./domain/types";
import { Button } from "./components/ui/button";
import { HoldToConfirmButton } from "./components/ui/HoldToConfirmButton";
import { Card } from "./components/ui/card";
import { LocaleNumberInput } from "./components/LocaleNumberInput";
import { HurdleFaultDetails } from "./components/HurdleFaultDetails";
import { SlalomFaultDetails } from "./components/SlalomFaultDetails";
import { ObstacleFaultDetails } from "./components/ObstacleFaultDetails";
import { ProfilesManager } from "./components/ProfilesManager";
import { ShareResultDialog } from "./components/ShareResultDialog";
import { ModuleNavigation } from "./components/ModuleNavigation";
import { useNotifications } from "./hooks/useNotifications";
import { NotificationBell, Notifications } from "./components/NotificationBell";
import { loadOwnIdentifiers, type DogIdentifier } from "./data/identifiers";
import { DASHBOARD_MODULES, dashboardPreferenceKey, readHiddenModules } from "./domain/dashboardPreferences";
import { CloudSyncPanel } from "./components/CloudSyncPanel";
import { AuthGate } from "./components/AuthGate";
import { DashboardMetric } from "./components/DashboardMetric";
import { BackupImportDialog, type ImportState } from "./components/BackupImportDialog";
import { ResultsTransferActions } from "./components/ResultsTransferActions";
import { StatisticsForecastCard } from "./components/StatisticsForecastCard";
import { ResultEntryProgress } from "./components/ResultEntryProgress";
import { ThemeSettings } from "./components/ThemeSettings";
import { useFeedback, useFormUndo } from "./components/feedbackContext";
import {
  useCloudSync,
  type CloudSyncController,
} from "./hooks/useCloudSync";
import { useStepSwipe } from "./hooks/useStepSwipe";
import { ScreenGestures } from "./components/ScreenGestures";
import { FeedbackProvider } from "./components/FeedbackCenter";
import { useSwipeNavigation } from "./hooks/useSwipeNavigation";
import type { DogProfile, HandlerProfile } from "./domain/profiles";
import {
  formatHurdleFaultDetail,
  hurdleFaultsTotal,
  isValidHurdleFaultDetail,
} from "./domain/hurdleFaults";
import {
  formatSlalomFaultDetail,
  slalomFaultsTotal,
} from "./domain/slalomFaults";
import {
  formatObstacleFaultDetail,
  obstacleFaultsTotal,
} from "./domain/obstacleFaults";
import {
  CLASS_LABELS,
  classesForSport,
  IBGH_MAX_POINTS,
  isIbgh,
  sportForClass,
  hurdleReferenceClass,
  isTimeResult,
  isVierkampf,
  normalizedCrossCountryTime,
} from "./domain/disciplines";
import {
  primaryTab,
  isSportTab,
  PANEL_LABELS,
  type AppPanel,
  getNextSwipeTab,
  getTabTransitionDirection,
  type SportModule,
  type Tab,
} from "./domain/appNavigation";
import {
  clearResultFormStep,
  loadNewResultForm,
  loadResultFormStep,
  resetResultForm,
  draftKey,
  saveResultFormStep,
  type ResultFormStep,
} from "./domain/resultForm";
import { detectResultAchievements } from "./domain/resultAchievements";
import {
  runViewTransition,
  type ViewTransitionDirection,
} from "./lib/viewTransition";

const PerformanceChart = lazy(() => import("./components/PerformanceChart"));
const Community = lazy(() => import("./components/Community").then(({ Community }) => ({ default: Community })));
const JudgeForm = lazy(() =>
  import("./components/JudgeForm").then(({ JudgeForm }) => ({
    default: JudgeForm,
  })),
);
const IbghJudgeForm = lazy(() =>
  import("./components/IbghJudgeForm").then(({ IbghJudgeForm }) => ({
    default: IbghJudgeForm,
  })),
);
interface AppHistoryState {
  dogsportsNavigation: "unified";
  index: number;
  sportModule: SportModule;
  discoverClubs?: boolean;
  tab: Tab;
  panel: AppPanel | null;
  editingId: string | null;
}
const isAppHistoryState = (value: unknown): value is AppHistoryState =>
  Boolean(
    value &&
      typeof value === "object" &&
      (value as Partial<AppHistoryState>).dogsportsNavigation === "unified" &&
      typeof (value as Partial<AppHistoryState>).index === "number",
  );
const EMPTY_RESULTS: CompetitionResult[] = [];
const EMPTY_HANDLERS: HandlerProfile[] = [];
const EMPTY_DOGS: DogProfile[] = [];
const fmt = (v: number | null, digits = 2) =>
  v === null
    ? "–"
    : v.toLocaleString("de-DE", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
const dFmt = (d: string) =>
  d && Number.isFinite(Date.parse(`${d}T12:00:00`))
    ? new Intl.DateTimeFormat("de-DE").format(new Date(`${d}T12:00:00`)) : "–";
const download = (body: string, name: string, type: string) => {
  const url = URL.createObjectURL(new Blob([body], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
export default function App() {
  const cloud = useCloudSync();
  const accessGranted =
    cloud.user && cloud.accessStatus === "ready" && !cloud.recoveryMode;

  if (!accessGranted) return <AuthGate cloud={cloud} />;

  return <FeedbackProvider key={cloud.user!.id}><AuthenticatedApp cloud={cloud} /></FeedbackProvider>;
}

function AuthenticatedApp({ cloud }: { cloud: CloudSyncController }) {
  const accountId = cloud.user!.id;
  const [hiddenModules, setHiddenModules] = useState(() => readHiddenModules(accountId, localStorage));
  const [preferenceError, setPreferenceError] = useState('');
  const [identifiers, setIdentifiers] = useState<{userId?: string; dogs: DogIdentifier[]}>({dogs:[]});
  const [identifierError,setIdentifierError] = useState('');
  useEffect(() => {
    let active=true;
    loadOwnIdentifiers(accountId).then(value => { if(active) { setIdentifiers(value); setIdentifierError(''); } })
      .catch(e => { if(active) setIdentifierError(e instanceof Error ? e.message : 'Kennungen nicht erreichbar.'); });
    return () => { active=false; };
  },[accountId,cloud.lastSyncedAt]);
  const configureModules = (next: SportModule[]) => {
    setHiddenModules(next);
    try { localStorage.setItem(dashboardPreferenceKey(accountId),JSON.stringify(next)); setPreferenceError(''); }
    catch { setPreferenceError('Die Auswahl gilt für diese Sitzung, konnte aber auf diesem Gerät nicht gespeichert werden.'); }
  };
  const results = useLiveQuery(() => db.results.toArray(), []) ?? EMPTY_RESULTS;
  const handlers =
    useLiveQuery(() => db.handlers.orderBy("name").toArray(), []) ??
    EMPTY_HANDLERS;
  const dogs =
    useLiveQuery(() => db.dogs.orderBy("callName").toArray(), []) ?? EMPTY_DOGS;
  const { notify } = useFeedback();
  const [refreshVersion, setRefreshVersion] = useState(0);
  useEffect(() => {
    const refreshFeed = () => setRefreshVersion(n => n + 1);
    window.addEventListener("dogsports-feed-refresh", refreshFeed);
    return () => window.removeEventListener("dogsports-feed-refresh", refreshFeed);
  }, []);
  const notifications = useNotifications(accountId);
  const [shareResult, setShareResult] = useState<CompetitionResult | null>(null);
  const [view, setView] = useState<AppHistoryState>(() => ({
    dogsportsNavigation: "unified",
    index: 0,
    tab: "dashboard",
    panel: null,
    sportModule: hiddenModules.includes("ths") ? "ibgh" : "ths",
    editingId: null,
  }));
  const [transitionDirection, setTransitionDirection] =
    useState<ViewTransitionDirection>("lateral");
  const [homeVersion, setHomeVersion] = useState(0);
  const { tab, panel } = view;
  const available = DASHBOARD_MODULES.filter(m => !hiddenModules.includes(m.id));
  const sport = hiddenModules.includes(view.sportModule)
    ? available[0]?.id : view.sportModule;
  const bySport = useMemo(() => {
    const groups: Record<SportModule, CompetitionResult[]> = { ths: [], ibgh: [] };
    for (const result of results) groups[sportForClass(result.className)].push(result);
    return groups;
  }, [results]);
  const viewIndex = useRef(0);
  const initialView = useRef(view);
  useEffect(() => {
    window.history.replaceState(initialView.current, "");
    const handlePopState = (event: PopStateEvent) => {
      if (!isAppHistoryState(event.state)) return;
      const next = event.state;
      setTransitionDirection(next.index < viewIndex.current ? "backward" : "forward");
      viewIndex.current = next.index;
      setView(next);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const changeView = (
    changes: Partial<Pick<AppHistoryState, "sportModule" | "panel" | "tab" | "editingId" | "discoverClubs">>,
    direction: ViewTransitionDirection,
    replace = false,
  ) => {
    const next = {
      ...view,
      sportModule: sport ?? view.sportModule,
      ...changes,
      index: replace ? view.index : view.index + 1,
    };
    window.history[replace ? "replaceState" : "pushState"](next, "");
    viewIndex.current = next.index;
    runViewTransition(direction, () => {
      setTransitionDirection(direction);
      setView(next);
    });
    if (direction !== "lateral") window.scrollTo({ top: 0, behavior: "instant" });
  };
  const navigate = (
    next: Tab,
    { result, discoverClubs = false, replace = false }: {
      result?: CompetitionResult;
      discoverClubs?: boolean;
      replace?: boolean;
    } = {},
  ) => {
    if (next === "dashboard") setHomeVersion(n => n + 1);
    if (tab === next && !panel && !result && !view.discoverClubs) {
      window.scrollTo({ top: 0 });
      return;
    }
    changeView(
      { tab: next, panel: null, editingId: result?.id ?? null, discoverClubs },
      panel ? "backward" : getTabTransitionDirection(tab, next),
      replace || !!panel,
    );
  };
  const open = (result?: CompetitionResult) => navigate("new", { result });
  const goHome = () => navigate("dashboard");
  const findClub = () => navigate("dashboard", { discoverClubs: true });
  const goBack = () => {
    if (view.index > 0) window.history.back();
    else goHome();
  };
  const togglePanel = (next: AppPanel) => {
    if (next === panel) goBack();
    else changeView({ panel: next }, "forward", !!panel);
  };
  const selectSport = (next: SportModule) => {
    if (next === sport) return;
    // A data filter must not push a new page or animate the whole screen.
    const updated = { ...view, sportModule: next, editingId: null };
    window.history.replaceState(updated, "");
    setView(updated);
  };
  const refresh = async () => {
    setRefreshVersion(n => n + 1);
    window.dispatchEvent(new Event("dogsports-community-changed"));
    const updated = await cloud.syncNow();
    notify(updated ? { kind: "saved", title: "Daten aktualisiert" }
      : { kind: "error", title: navigator.onLine ? "Aktualisierung fehlgeschlagen" : "Offline",
          message: "Die lokalen Daten bleiben verfügbar. Prüfe deine Cloud-Verbindung." });
  };
  const viewKey = panel ?? tab;
  const nextSwipeTab = getNextSwipeTab(tab);
  const swipeHandlers = useSwipeNavigation({
    disabled: !!panel || tab === "profiles",
    viewKey,
    onSwipeLeft: nextSwipeTab ? () => navigate(nextSwipeTab) : undefined,
    onSwipeRight: view.index > 0 ? goBack : undefined,
  });
  const backLabel = panel ? PANEL_LABELS[panel] : null;
  return (
    <div className="app-shell min-h-dvh">
      <ScreenGestures onRefresh={refresh} onBack={goBack} viewKey={viewKey} />
      <header className="app-header">
        {backLabel && (
          <button type="button" className="header-back-button" aria-label={backLabel}
            title={backLabel} onClick={goBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
        )}
        <button type="button" className="header-brand-button" onClick={goHome} aria-label="Zur Startseite">
          <span className="brand"><b>#</b>Dogsports</span>
        </button>
        <ModuleNavigation active={primaryTab(tab)} onNavigate={next => navigate(next)} />
        <div className="header-actions">
          <NotificationBell unread={notifications.data.unread} active={panel === "notifications"}
            onClick={() => togglePanel("notifications")} />
          <button
            type="button"
            className={`header-cloud-button ${panel === "cloud" ? "active" : ""} ${cloud.status}`}
            onClick={() => togglePanel("cloud")}
            aria-pressed={panel === "cloud"}
            aria-label={`Cloud-Sicherung öffnen, ${cloud.pendingCount} Änderung(en) warten`}
            title="Cloud-Sicherung"
          >
            <Cloud aria-hidden="true" />
            <span className="cloud-indicator" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`header-settings-button ${panel === "settings" ? "active" : ""}`}
            onClick={() => togglePanel("settings")}
            aria-pressed={panel === "settings"}
            aria-label="Einstellungen"
            title="Einstellungen"
          >
            <Settings aria-hidden="true" />
            <span>Einstellungen</span>
          </button>
        </div>
      </header>
      {shareResult && (
        <ShareResultDialog result={shareResult} userId={accountId} close={() => setShareResult(null)}
          openCommunity={() => { setShareResult(null); findClub(); }} />
      )}
      <main className="app-content mx-auto max-w-6xl px-4 py-6">
        {panel && (
          <div className={`app-view app-view--${transitionDirection}`} key={panel}>
            {panel === "notifications" && (
              <Notifications notifications={notifications} openFeed={goHome} />
            )}
            {panel === "cloud" && <CloudSyncPanel cloud={cloud} />}
            {panel === "settings" && (
              <ThemeSettings hiddenModules={hiddenModules} configureModules={configureModules}
                preferenceError={preferenceError} userCode={identifiers.userId} identifierError={identifierError} />
            )}
          </div>
        )}
        <Activity mode={panel ? "hidden" : "visible"}>
          <div className="app-swipe-surface" hidden={!!panel} {...swipeHandlers}>
            <div className={`app-view app-view--${transitionDirection}`} key={tab}>
              {tab === "dashboard" && (
                <Suspense fallback={<Card>Vereinsfeed wird geladen …</Card>}>
                  <Community key={homeVersion} refreshVersion={refreshVersion} userId={accountId}
                    discoverClubs={view.discoverClubs} results={results}
                    suggestedClubs={[...new Set(handlers.map(h => h.club.trim()).filter(Boolean))]} />
                </Suspense>
              )}
              {tab === "profiles" && (
                <>
                  <Button variant="secondary" onClick={findClub}><UsersRound /> Verein suchen oder beitreten</Button>
                  <ProfilesManager handlers={handlers} dogs={dogs} userCode={identifiers.userId}
                    dogCodes={identifiers.dogs} identifierError={identifierError} />
                </>
              )}
              {isSportTab(tab) && (sport ? (
                <div className="sport-toolbar">
                  <div className="community-tabs sport-switch" role="group" aria-label="Sportart">
                    {available.map(({ id, label }) => (
                      <button key={id} type="button" className={id === sport ? "active" : ""}
                        aria-pressed={id === sport} onClick={() => selectSport(id)}>{label}</button>
                    ))}
                  </div>
                  {(tab === "results" || tab === "stats") && (
                    <div className="community-tabs" role="group" aria-label="Ergebnisauswertung">
                      <button type="button" className={tab === "results" ? "active" : ""}
                        aria-pressed={tab === "results"} onClick={() => navigate("results")}>Liste</button>
                      <button type="button" className={tab === "stats" ? "active" : ""}
                        aria-pressed={tab === "stats"} onClick={() => navigate("stats")}>Statistik</button>
                    </div>
                  )}
                </div>
              ) : (
                <Card className="space-y-3">
                  <p>Alle Sportarten sind ausgeblendet. Deine Daten bleiben erhalten.</p>
                  <Button onClick={() => configureModules([])}>Alle Sportarten anzeigen</Button>
                </Card>
              ))}
              {sport && tab === "results" && (
                <Results sport={sport} results={bySport[sport]} allResults={results}
                  handlers={handlers} dogs={dogs} open={open} share={setShareResult} create={() => open()} />
              )}
              {sport && tab === "new" && (
                <Editor sport={sport} initial={bySport[sport].find(r => r.id === view.editingId)}
                  close={() => navigate("results", { replace: true })}
                  handlers={handlers} dogs={dogs} results={bySport[sport]}
                  manageProfiles={() => navigate("profiles")}
                  previousPage={() => navigate("judge")}
                  nextPage={() => navigate("results")}
                  share={setShareResult}
                />
              )}
              {sport && tab === "stats" && (
                <Statistics sport={sport} results={bySport[sport]} />
              )}
              {sport && tab === "judge" && (
                <div>
                  {available.map(({ id }) => (
                    <Activity key={id} mode={sport === id ? "visible" : "hidden"}>
                      <Suspense fallback={<Hint text="Leistungsrichter wird geladen …" />}>
                        {id === "ths" ? <JudgeForm /> : <IbghJudgeForm />}
                      </Suspense>
                    </Activity>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Activity>
      </main>
    </div>
  );
}

function ResultOverview({
  sport,
  results,
  open,
  share,
}: {
  sport: SportModule;
  results: CompetitionResult[];
  open: (r?: CompetitionResult) => void;
  share: (r: CompetitionResult) => void;
}) {
  const complete = results.filter((r) => calculateScore(r).complete),
    drafts = results.length - complete.length,
    latest = [...complete].sort((a, b) => b.date.localeCompare(a.date))[0],
    comparable = latest
      ? complete.filter((result) => result.className === latest.className)
      : [],
    bests = bestIds(comparable),
    q = complete.reduce(
      (n, r) => n + calculateScore(r).qualifications.length,
      0,
    ),
    series = comparable
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        date: dFmt(r.date),
        value: calculateScore(r).total,
        name: r.event,
      }));
  const metric = (
    ids: Set<string>,
    get: (r: CompetitionResult) => number | null,
  ) => {
    const id = [...ids][0],
      r = results.find((x) => x.id === id);
    return r ? fmt(get(r)) : "–";
  };
  return (
    <>
      <Button type="button" onClick={() => open()}><Plus /> Ergebnis erfassen</Button>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <DashboardMetric value={String(results.length)} label="Turniere" />
        <DashboardMetric value={String(complete.length)} label="Vollständig" />
        <DashboardMetric value={String(drafts)} label="Entwürfe" />
        {sport === "ibgh"
          ? <DashboardMetric value={String(new Set(complete.map(r => r.className)).size)} label="Stufen" accent />
          : <DashboardMetric value={String(q)} label="Qualifikationen" accent />}
      </div>
      {latest && <section>
        <Title
          text={`Bestleistungen${latest ? ` · ${CLASS_LABELS[latest.className]}` : ""}`}
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Mini
            label="Gesamt"
            value={metric(bests.total, (r) => calculateScore(r).total)}
            unit={latest && isTimeResult(latest.className) ? "s" : undefined}
          />
          {!isIbgh(latest.className) && <>
          <Mini
            label="Unterordnung"
            value={metric(bests.obedience, (r) => r.obedience)}
          />
          <Mini
            label="Hürden"
            value={metric(bests.hurdles, (r) => r.hurdles.time)}
            unit="s"
          />
          <Mini
            label="Slalom"
            value={metric(bests.slalom, (r) => r.slalom.time)}
            unit="s"
          />
          <Mini
            label="Hindernis"
            value={metric(bests.obstacle, (r) => r.obstacle.time)}
            unit="s"
          />
          </>}
        </div>
      </section>}
      <Card>
        <Title
          text={`${latest && isTimeResult(latest.className) ? "Gesamtzeit" : "Gesamtpunkte"}-Entwicklung${latest ? ` · ${CLASS_LABELS[latest.className]}` : ""}`}
        />
        {series.length ? (
          <Chart
            data={series}
            mean={
              series.reduce((s, x) => s + (x.value ?? 0), 0) / series.length
            }
          />
        ) : (
          <Hint text="Tippe auf „Erstellen“ und speichere dein erstes vollständiges Ergebnis. Hier siehst du dann deinen Verlauf." />
        )}
      </Card>
      {latest && (
        <>
          <Title text="Letztes vollständiges Ergebnis" />
          <ResultCard
            result={latest}
            onClick={() => open(latest)}
            onShare={() => share(latest)}
            best={bests.total.has(latest.id)}
          />
        </>
      )}
    </>
  );
}
const defaultFilters: ResultFilters = {
  query: "",
  className: "all",
  qualification: "all",
  includeDrafts: true,
  sort: "date-desc",
};

function Results({
  sport,
  allResults,
  create,
  results,
  handlers,
  dogs,
  open,
  share,
}: {
  sport: SportModule;
  allResults: CompetitionResult[];
  create: () => void;
  results: CompetitionResult[];
  handlers: HandlerProfile[];
  dogs: DogProfile[];
  open: (r?: CompetitionResult) => void;
  share: (r: CompetitionResult) => void;
}) {
  const [filters, setFilters] = useState({ ths: defaultFilters, ibgh: defaultFilters });
  const f = filters[sport];
  const setF = (next: ResultFilters) => setFilters({ ...filters, [sport]: next });
  const shown = useMemo(() => filterAndSort(results, f), [results, f]),
    bests = useMemo(() => bestIds(results), [results]);
  const [showOverview, setShowOverview] = useState(false);
  const [importState, setImportState] = useState<ImportState | null>(null);
  const importError = (error: unknown) =>
    setImportState({
      kind: "error",
      message: error instanceof Error ? error.message : "Die Datei konnte nicht importiert werden.",
    });
  const finishImport = async (backup: Backup, replace: boolean) => {
    setImportState({ kind: "busy" });
    try {
      const summary = await importBackup(backup, replace);
      setImportState({
        kind: "success",
        message: `${summary.added} neu, ${summary.replaced} ersetzt, ${summary.skipped} übersprungen.`,
      });
    } catch (error) {
      importError(error);
    }
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target.files?.[0];
    if (!input) return;
    e.target.value = "";
    setImportState({ kind: "busy" });
    try {
      const incoming = await readBackupFile(input);
      const countConflicts = (existing: { id: string }[], imported: { id: string }[]) => {
        const ids = new Set(existing.map((item) => item.id));
        return imported.filter((item) => ids.has(item.id)).length;
      };
      const count = countConflicts(allResults, incoming.results) +
        countConflicts(handlers, incoming.handlers) + countConflicts(dogs, incoming.dogs);
      if (count) setImportState({ kind: "conflict", count, backup: incoming });
      else await finishImport(incoming, false);
    } catch (error) {
      importError(error);
    }
  };
  return (
    <>
      <Title text="Ergebnisse" />
      {results.length > 0 && (
        <details className="result-overview" onToggle={e => setShowOverview(e.currentTarget.open)}>
          <summary className="cursor-pointer font-bold">Übersicht und Bestleistungen</summary>
          {showOverview && <ResultOverview sport={sport} results={results} open={open} share={share} />}
        </details>
      )}
      <Card className="space-y-3">
        <label className="result-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            className="control"
            aria-label="Turnier, Hundeführer oder Hund suchen"
            placeholder="Turnier, Hundeführer oder Hund suchen"
            value={f.query}
            onChange={(e) => setF({ ...f, query: e.target.value })}
          />
        </label>
        <div className="result-filters grid grid-cols-2 gap-2 md:grid-cols-4">
          <select
            className="control"
            aria-label="Disziplin"
            value={f.className}
            onChange={(e) =>
              setF({
                ...f,
                className: e.target.value as ResultFilters["className"],
              })
            }
          >
            <option value="all">Alle Disziplinen</option>
            {classesForSport(sport).map((value) => (
              <option value={value} key={value}>{CLASS_LABELS[value]}</option>
            ))}
          </select>
          <select
            className="control"
            aria-label="Qualifikation"
            disabled={sport === "ibgh"}
            value={f.qualification}
            onChange={(e) =>
              setF({
                ...f,
                qualification: e.target.value as ResultFilters["qualification"],
              })
            }
          >
            <option value="all">{sport === "ibgh" ? "Keine Qualis" : "Alle Qualis"}</option>
            <option value="promotion-vk2">Aufstieg-VK2</option>
            <option value="promotion-vk3">Aufstieg-VK3</option>
            <option value="swhv">swhv</option>
            <option value="dhv">dhv</option>
            <option value="vdh">VDH</option>
          </select>
          <select
            className="control"
            aria-label="Sortierung"
            value={f.sort}
            onChange={(e) =>
              setF({ ...f, sort: e.target.value as ResultFilters["sort"] })
            }
          >
            <option value="date-desc">Datum ↓</option>
            <option value="date-asc">Datum ↑</option>
            <option value="score-desc">Bestes Ergebnis zuerst</option>
            <option value="score-asc">Schwächstes Ergebnis zuerst</option>
          </select>
          <label className="flex items-center gap-2 glass-inset px-3 text-sm">
            <input
              type="checkbox"
              checked={f.includeDrafts}
              onChange={(e) => setF({ ...f, includeDrafts: e.target.checked })}
            />
            Entwürfe
          </label>
        </div>
      </Card>
      <p className="text-sm text-muted">{shown.length} Datensätze</p>
      <div className="space-y-3 md:hidden">
        {shown.map((r) => (
          <ResultCard
            key={r.id}
            result={r}
            onClick={() => open(r)}
            onShare={() => share(r)}
            best={bests.total.has(r.id)}
          />
        ))}
      </div>
      <div className="results-table hidden overflow-x-auto md:block">
        <table>
          <thead>
            <tr>
              {[
                "Datum",
                "Hundeführer / Hund",
                "Turnier / Verein",
                "Stufe",
                ...(sport === "ths" ? [
                "Zusatzdaten",
                "UO",
                "Hürden",
                "F.",
                "Slalom",
                "F.",
                "Hindernis",
                "F.",
                ] : []),
                "Gesamt",
                ...(sport === "ths" ? ["Qualifikationen"] : []),
                "Status",
              ].map((x, i) => (
                <th key={i}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const s = calculateScore(r);
              return (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onClick={() => open(r)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      open(r);
                    }
                  }}
                  aria-label={`${r.event || "Unbenannter Entwurf"} bearbeiten`}
                >
                  <td>{dFmt(r.date)}</td>
                  <td>{r.handler} / {r.dog}</td>
                  <td>{r.event}</td>
                  <td>{CLASS_LABELS[r.className]}</td>
                  {sport === "ths" && <>
                  <td>{additionalResultSummary(r)}</td>
                  <td className={bests.obedience.has(r.id) ? "best" : ""}>
                    {fmt(r.obedience)}
                  </td>
                  <td className={bests.hurdles.has(r.id) ? "best" : ""}>
                    {fmt(r.hurdles.time)}
                  </td>
                  <td
                    title={(r.hurdles.faultDetails ?? [])
                      .map(formatHurdleFaultDetail)
                      .join("\n")}
                  >
                    {fmt(r.hurdles.faults)}
                    {r.hurdles.faultDetails?.length
                      ? ` · ${r.hurdles.faultDetails.length} Details`
                      : ""}
                  </td>
                  <td className={bests.slalom.has(r.id) ? "best" : ""}>
                    {fmt(r.slalom.time)}
                  </td>
                  <td
                    title={(r.slalom.faultDetails ?? [])
                      .map(formatSlalomFaultDetail)
                      .join("\n")}
                  >
                    {fmt(r.slalom.faults)}
                    {r.slalom.faultDetails?.length
                      ? ` · ${r.slalom.faultDetails.length} Details`
                      : ""}
                  </td>
                  <td className={bests.obstacle.has(r.id) ? "best" : ""}>
                    {fmt(r.obstacle.time)}
                  </td>
                  <td
                    title={(r.obstacle.faultDetails ?? [])
                      .map(formatObstacleFaultDetail)
                      .join("\n")}
                  >
                    {fmt(r.obstacle.faults)}
                    {r.obstacle.faultDetails?.length
                      ? ` · ${r.obstacle.faultDetails.length} Details`
                      : ""}
                  </td>
                  </>}
                  <td className={bests.total.has(r.id) ? "best" : ""}>
                    {fmt(s.total)}{isTimeResult(r.className) ? " s" : ""}
                  </td>
                  {sport === "ths" && <td><Qualis list={s.qualifications} /></td>}
                  <td>
                    <Status score={s} />
                    {s.complete && (
                      <Button size="sm" variant="secondary" onClick={e => { e.stopPropagation(); share(r); }}
                        onKeyDown={e => e.stopPropagation()}><Share2 size={16} /> Im Verein teilen</Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!shown.length && (
        <Card className="empty-actions">
          <h3>{results.length ? "Keine Treffer" : "Dein erstes Ergebnis"}</h3>
          <p>{results.length ? "Setze Suche und Filter zurück, um alle Einträge zu sehen." : "Erfasse dein erstes Turnier oder importiere unten ein Backup."}</p>
          {results.length
            ? <Button onClick={() => setF(defaultFilters)}>Filter zurücksetzen</Button>
            : <Button onClick={create}><Plus /> Ergebnis erfassen</Button>}
        </Card>
      )}
      <ResultsTransferActions
        onJsonExport={() =>
          download(
            serializeBackup(allResults, handlers, dogs),
            `dogsports-backup-${new Date().toISOString().slice(0, 10)}.json`,
            "application/json",
          )
        }
        onCsvExport={() =>
          download(
            toCsv(results),
            `dogsports-export-${new Date().toISOString().slice(0, 10)}.csv`,
            "text/csv;charset=utf-8",
          )
        }
        onImport={importFile}
      />
      {importState && (
        <BackupImportDialog
          state={importState}
          onResolve={finishImport}
          onClose={() => setImportState(null)}
        />
      )}
    </>
  );
}
function additionalResultSummary(result: CompetitionResult) {
  if (result.className === "VDH-HL")
    return `L2 ${fmt(result.obstacle2?.time ?? null)} s / ${fmt(result.obstacle2?.faults ?? null)} FP · ${result.obstacleLeash === "on" ? "L1 Leine" : "L1 frei"} · ${result.obstacle2Leash === "on" ? "L2 Leine" : "L2 frei"}`;
  if (result.className === "VDH-DK") {
    const bonus = [result.hurdlesLeash, result.slalomLeash, result.obstacleLeash]
      .filter((mode) => mode === "off").length * 5;
    return `Leinenbonus +${bonus}`;
  }
  if (result.className === "VDH-S-VK")
    return `1000 m: ${fmt(result.crossCountry?.timeSeconds ?? null)} s / ${fmt(result.crossCountry?.distanceMeters ?? null, 1)} m · Wert ${fmt(normalizedCrossCountryTime(result))}${result.crossCountry?.falseStart ? " · Frühstart" : ""}`;
  return "–";
}
interface EditorProps {
  previousPage: () => void;
  nextPage: () => void;
  initial?: CompetitionResult;
  sport: SportModule;
  close: () => void;
  handlers: HandlerProfile[];
  dogs: DogProfile[];
  results: CompetitionResult[];
  manageProfiles: () => void;
  share: (r: CompetitionResult) => void;
}

// The active step belongs to the screen. Only the draft and its input state
// are replaced when the user changes sport in the middle of the wizard.
function Editor(props: EditorProps) {
  const [step, setStepState] = useState<ResultFormStep>(() =>
    loadResultFormStep(props.initial?.id ?? loadNewResultForm(props.sport).id),
  );
  return <EditorForm key={props.sport} {...props} step={step} setStepState={setStepState} />;
}

function EditorForm({
  step,
  setStepState,
  previousPage,
  nextPage,
  initial,
  sport,
  close,
  handlers,
  dogs,
  results,
  manageProfiles,
  share,
}: EditorProps & {
  step: ResultFormStep;
  setStepState: (step: ResultFormStep) => void;
}) {
  const [form, setFormState] = useState(() => {
      const entry = initial ?? loadNewResultForm(sport);
      const profile = handlers.find((item) => item.id === entry.handlerId);
      return profile
        ? {
            ...entry,
            handlerBirthDate: entry.handlerBirthDate || profile.birthDate,
            handlerGender: entry.handlerGender || profile.gender,
          }
        : entry;
    }),
    [stepDirection, setStepDirection] = useState<"forward" | "backward">(
      "forward",
    ),
    [isSaving, setIsSaving] = useState(false),
    score = calculateScore(form);
  const { notify } = useFeedback();
  const persisted = useLiveQuery(() => db.results.get(form.id), [form.id]);
  const formRef = useRef(form);
  const stepRef = useRef(step);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const formUndo = useFormUndo();
  const setForm: ResultSetter = (change) => {
    const next = typeof change === "function" ? change(form) : change;
    formUndo.invalidate();
    const runs = ["hurdles", "slalom", "obstacle", "obstacle2"] as const;
    if (form.className === next.className && runs.some(key =>
      (next[key]?.faultDetails?.length ?? 0) < (form[key]?.faultDetails?.length ?? 0)
    )) {
      formUndo.offer("Detailfehler entfernt", () => setFormState(form));
    }
    setFormState(next);
  };
  const persistLocalDraft = (value: CompetitionResult) => {
    try {
      localStorage.setItem(draftKey(sportForClass(value.className)), JSON.stringify(value));
    } catch {
      // IndexedDB remains available for explicitly saved drafts. A blocked
      // localStorage must not make the editor unusable.
    }
  };
  const changeStep = (next: ResultFormStep) => {
    setStepDirection(next > stepRef.current ? "forward" : "backward");
    stepRef.current = next;
    setStepState(next);
    saveResultFormStep(formRef.current.id, next);
    window.requestAnimationFrame(() => stepHeading.current?.focus());
  };
  const swipeHandlers = useStepSwipe({
    step,
    onStepChange: changeStep,
    onPreviousPage: previousPage,
    onNextPage: nextPage,
    disabled: isSaving,
  });

  useEffect(() => {
    const timer = setTimeout(
      () => persistLocalDraft(form),
      400,
    );
    return () => clearTimeout(timer);
  }, [form]);
  useEffect(() => {
    formRef.current = form;
  }, [form]);
  useEffect(() => {
    stepRef.current = step;
    saveResultFormStep(form.id, step);
  }, [form.id, step]);
  useEffect(
    () => () => {
      persistLocalDraft(formRef.current);
      saveResultFormStep(formRef.current.id, stepRef.current);
    },
    [],
  );

  const startWithEmptyForm = () => {
    formUndo.invalidate();
    clearResultFormStep(formRef.current.id);
    const next = resetResultForm(localStorage, { sport });
    formRef.current = next;
    stepRef.current = 1;
    setStepDirection("backward");
    setFormState(next);
    setStepState(1);
    saveResultFormStep(next.id, 1);
  };
  const clearCurrentInputs = () => {
    const previous = formRef.current;
    const previousStep = stepRef.current;
    startWithEmptyForm();
    formUndo.offer("Eingaben gelöscht", () => {
      clearResultFormStep(formRef.current.id);
      formRef.current = previous;
      persistLocalDraft(previous);
      setFormState(previous);
      changeStep(previousStep);
    });
  };
  const saveDraft = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveResult(formRef.current);
      formUndo.invalidate();
      persistLocalDraft(formRef.current);
      saveResultFormStep(formRef.current.id, stepRef.current);
      notify({
        kind: "saved",
        title: "Entwurf gespeichert",
        message: `Du kannst bei Schritt ${stepRef.current} weiterarbeiten.`,
      });
    } catch (error) {
      notify({
        kind: "error",
        title: "Entwurf nicht gespeichert",
        message: error instanceof Error ? error.message : "Bitte versuche es erneut.",
      });
    } finally {
      setIsSaving(false);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const shareAfterSave = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'share';
    if (isSaving) return;
    if (!score.complete) {
      notify({
        kind: "error",
        title: "Ergebnis noch unvollständig",
        message: "Ergänze die markierten Angaben oder speichere den Zwischenstand als Entwurf.",
      });
      return;
    }
    setIsSaving(true);
    const achievements = detectResultAchievements(results, formRef.current);
    try {
      const savedId = await saveResult(formRef.current);
      const saved = shareAfterSave ? await db.results.get(savedId) : undefined;
      notify({
        kind: "saved",
        title: "Ergebnis gespeichert",
        message: "Der Datensatz wurde sicher übernommen.",
      });
      if (achievements.firstResult)
        notify({
          kind: "first",
          title: "Dein erstes Ergebnis!",
          message: "Ein starker Start für deine #Dogsports-Historie.",
        });
      if (achievements.personalBest)
        notify({
          kind: "record",
          title: "Neue persönliche Bestleistung",
          message: `Bestwert in ${CLASS_LABELS[formRef.current.className]} erreicht.`,
        });
      if (achievements.newQualifications.length)
        notify({
          kind: "qualifications",
          title: "Neue Qualifikation erreicht",
          message: "Die neu erfüllten Kriterien wurden deinem Ergebnis zugeordnet.",
          qualifications: achievements.newQualifications,
        });
      startWithEmptyForm();
      if (shareAfterSave && saved) share(saved);
    } catch (error) {
      notify({
        kind: "error",
        title: "Ergebnis nicht gespeichert",
        message: error instanceof Error ? error.message : "Bitte versuche es erneut.",
      });
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="result-entry-header">
        <div>
          <h2>Ergebnis erfassen</h2>
          {persisted && <p className="text-sm text-muted">Du bearbeitest einen gespeicherten Eintrag. Für ein neues Ergebnis wähle „Eingaben löschen“. Der gespeicherte Eintrag bleibt erhalten.</p>}
        </div>
        <div className="result-entry-header-actions">
          <HoldToConfirmButton
            key={form.id}
            label="Eingaben löschen"
            icon={Eraser}
            onConfirm={clearCurrentInputs}
            disabled={isSaving}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void saveDraft()}
            disabled={isSaving}
          >
            <Save aria-hidden="true" />
            Entwurf speichern
          </Button>
        </div>
      </div>
      <ResultEntryProgress step={step} onStepChange={changeStep} />
      <section
        className={`result-entry-step step-${stepDirection}`}
        data-no-app-swipe
        aria-labelledby={`result-step-${step}`}
        key={step}
        {...swipeHandlers}
      >
        <h3
          id={`result-step-${step}`}
          className="sr-only"
          tabIndex={-1}
          ref={stepHeading}
        >
          Schritt {step}: {step === 1 ? "Zuordnung" : step === 2 ? "Prüfungsdaten" : "Leistungsdaten"}
        </h3>
        {step === 1 ? (
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3>Zuordnung</h3>
              <Button type="button" variant="ghost" size="sm" onClick={manageProfiles}>
                <UsersRound /> Profile verwalten
              </Button>
            </div>
            {!handlers.length || !dogs.length ? (
              <Hint text="Lege zuerst mindestens einen Hundeführer und einen Hund in den globalen Profilen an." />
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Hundeführer">
                <select
                  required
                  value={form.handlerId ?? ""}
                  onChange={(e) => {
                    const selected = handlers.find((item) => item.id === e.target.value);
                    setForm({
                      ...form,
                      handlerId: selected?.id ?? "",
                      handler: selected?.name ?? "",
                      handlerBirthDate: selected?.birthDate ?? "",
                      handlerGender: selected?.gender ?? "",
                    });
                  }}
                >
                  <option value="">Bitte auswählen</option>
                  {handlers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <Field label="Hund">
                <select
                  required
                  value={form.dogId ?? ""}
                  onChange={(e) => {
                    const selected = dogs.find((item) => item.id === e.target.value);
                    setForm({ ...form, dogId: selected?.id ?? "", dog: selected?.callName ?? "" });
                  }}
                >
                  <option value="">Bitte auswählen</option>
                  {dogs.map((item) => <option key={item.id} value={item.id}>{item.callName}</option>)}
                </select>
              </Field>
            </div>
          </Card>
        ) : null}
        {step === 2 ? (
          <Card>
            <h3 className="mb-4">Prüfungsdaten</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Datum">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </Field>
              <Field label="Prüfungsstufe">
                <select
                  value={form.className}
                  onChange={(e) => {
                    const className = e.target.value as CompetitionResult["className"];
                    if (isIbgh(className)) {
                      setForm({ ...form, className });
                      return;
                    }
                    const previousDetails = form.hurdles.faultDetails ?? [];
                    const faultDetails = previousDetails.filter((detail) =>
                      isValidHurdleFaultDetail(detail, hurdleReferenceClass(className)),
                    );
                    setForm({
                      ...form,
                      className,
                      hurdles: {
                        ...form.hurdles,
                        faults:
                          previousDetails.length === 0
                            ? form.hurdles.faults
                            : faultDetails.length
                              ? hurdleFaultsTotal(faultDetails)
                              : null,
                        faultDetails,
                      },
                    });
                  }}
                >
                  {classesForSport(sport).map((value) => (
                    <option value={value} key={value}>{CLASS_LABELS[value]}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Turnierart">
              <select
                value={form.competitionType ?? "Vereinsprüfung"}
                onChange={(e) =>
                  setForm({ ...form, competitionType: e.target.value as CompetitionType })
                }
              >
                <option>Vereinsprüfung</option>
                <option>Kreismeisterschaft</option>
                <option>Verbandsmeisterschaft</option>
                <option>dhv Deutsche Meisterschaft</option>
                <option>VDH Deutsche Meisterschaft</option>
              </select>
            </Field>
            <Field label="Turnier / Verein">
              <input value={form.event} onChange={(e) => setForm({ ...form, event: e.target.value })} />
            </Field>
          </Card>
        ) : null}
        {step === 3 ? (
          <div className="space-y-5">
            <PerformanceFields form={form} setForm={setForm} />
            <Card className="score">
              <span>
                {score.complete
                  ? isTimeResult(form.className)
                    ? "Gesamtzeit inklusive Fehlern"
                    : "Gesamtpunkte"
                  : "Noch nicht berechenbar"}
              </span>
              {score.complete && (
                <strong>{fmt(score.total)}{isTimeResult(form.className) ? " s" : ""}</strong>
              )}
              <Status score={score} />
              <Qualis list={score.qualifications} />
              {!score.complete && (
                <ul className="errors">
                  {score.errors.map((x) => <li key={x}>{x}</li>)}
                </ul>
              )}
            </Card>
            <Card>
              <Field label="Notizen">
                <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Field>
            </Card>
          </div>
        ) : null}
      </section>
      <div className="result-entry-navigation">
        {step > 1 ? (
          <Button type="button" variant="ghost" data-screen-back onClick={() => changeStep((step - 1) as ResultFormStep)} disabled={isSaving}>
            <ArrowLeft aria-hidden="true" /> Zurück
          </Button>
        ) : <span />}
        {step < 3 ? (
          <Button key="next-step" type="button" onClick={(event) => {
            // The last navigation click must not activate the submit button
            // rendered at the same position in the following step.
            event.preventDefault();
            changeStep((step + 1) as ResultFormStep);
          }} disabled={isSaving}>
            Weiter <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button key="save-result" type="submit" disabled={isSaving || !score.complete}>
            <Save aria-hidden="true" /> {isSaving ? "Wird gespeichert …" : "Ergebnis speichern"}
          </Button>
        )}
        {step === 3 && (
          <Button type="submit" value="share" variant="secondary" disabled={isSaving || !score.complete}>
            <Share2 size={18} /> Speichern & im Verein teilen
          </Button>
        )}
        {persisted ? (
          <HoldToConfirmButton
            key={form.id}
            compact
            label="Datensatz löschen"
            disabled={isSaving}
            onConfirm={async () => {
              setIsSaving(true);
              try {
                const undo = await deleteResult(form.id);
                startWithEmptyForm();
                notify({ kind: "cleared", title: "Datensatz gelöscht", undo });
                close();
              } catch (error) {
                notify({
                  kind: "error",
                  title: "Datensatz nicht gelöscht",
                  message: error instanceof Error ? error.message : "Bitte versuche es erneut.",
                });
              } finally {
                setIsSaving(false);
              }
            }}
          />
        ) : null}
      </div>
      <p className="text-center text-xs text-muted">
        Änderungen und der aktuelle Schritt werden zusätzlich lokal zwischengespeichert.
        Mit „Entwurf speichern“ sicherst du den Zwischenstand dauerhaft.
      </p>
    </form>
  );
}

type ResultSetter = React.Dispatch<React.SetStateAction<CompetitionResult>>;
const parseNumber = (value: string) =>
  value.trim() === "" ? null : Number(value.replace(",", "."));

function PerformanceFields({
  form,
  setForm,
}: {
  form: CompetitionResult;
  setForm: ResultSetter;
}) {
  if (isIbgh(form.className)) {
    return (
      <Card>
        <h3>Leistungsdaten</h3>
        <Field label={`Gesamtpunkte · 0 bis ${IBGH_MAX_POINTS} Punkte`}>
          <LocaleNumberInput
            key={form.id}
            value={form.ibghPoints ?? null}
            placeholder="0,0"
            max={IBGH_MAX_POINTS}
            maxFractionDigits={2}
            onValueChange={(ibghPoints) => setForm({ ...form, ibghPoints })}
          />
        </Field>
        <p className="mt-2 text-sm text-muted">Trage die Punkte aus deiner Prüfung ein. Übungsbewertungen aus dem Richter werden nicht übernommen.</p>
      </Card>
    );
  }
  const normalized = normalizedCrossCountryTime(form);
  if (form.className === "VDH-HL") {
    return (
      <Card>
        <h3>Hindernislauf · zwei Läufe</h3>
        <p className="mt-2 text-sm text-muted">
          Beide Laufzeiten, Fehlerpunkte und gegebenenfalls fünf Strafsekunden
          für „mit Leine“ werden addiert. Eine kleinere Gesamtzeit ist besser.
        </p>
        <ObstacleRunFields runNumber={1} form={form} setForm={setForm} />
        <ObstacleRunFields runNumber={2} form={form} setForm={setForm} />
      </Card>
    );
  }
  return (
    <Card>
      <h3>Leistungsdaten</h3>
      {isVierkampf(form.className) ? (
        <Field label="Unterordnung · 0 bis 60 Punkte">
          <LocaleNumberInput
            key={`${form.id}-obedience`}
            value={form.obedience}
            placeholder="0,0"
            max={60}
            maxFractionDigits={1}
            onValueChange={(value) => setForm({ ...form, obedience: value })}
          />
        </Field>
      ) : null}
      {form.className === "VDH-S-VK" ? (
        <div className="mt-5 glass-inset p-4">
          <h3>1000-m-Lauf</h3>
          <p className="mt-2 text-sm text-muted">
            Altersklasse: <strong>{formatAgeGroup(getAgeGroup(form.handlerBirthDate ?? "", form.date))}</strong>
            {form.handlerGender ? ` · ${form.handlerGender === "male" ? "männlich" : "weiblich"}` : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Gemessene Zeit · Sekunden">
              <LocaleNumberInput
                value={form.crossCountry?.timeSeconds ?? null}
                placeholder="652,00"
                onValueChange={(timeSeconds) =>
                  setForm({
                    ...form,
                    crossCountry: {
                      ...(form.crossCountry ?? { distanceMeters: 1000, falseStart: false }),
                      timeSeconds,
                    },
                  })
                }
              />
            </Field>
            <Field label="Tatsächliche Strecke · Meter">
              <LocaleNumberInput
                value={form.crossCountry?.distanceMeters ?? null}
                placeholder="1000"
                maxFractionDigits={1}
                onValueChange={(distanceMeters) =>
                  setForm({
                    ...form,
                    crossCountry: {
                      ...(form.crossCountry ?? { timeSeconds: null, falseStart: false }),
                      distanceMeters,
                    },
                  })
                }
              />
            </Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={form.crossCountry?.falseStart ?? false}
              onChange={(event) =>
                setForm({
                  ...form,
                  crossCountry: {
                    ...(form.crossCountry ?? { timeSeconds: null, distanceMeters: 1000 }),
                    falseStart: event.target.checked,
                  },
                })
              }
            />
            Frühstart · −10 Punkte
          </label>
          <p className="mt-3 text-sm text-muted">
            Rechnerischer 1000-m-Wert: <strong>{fmt(normalized)} Punkte</strong>
          </p>
        </div>
      ) : null}
      {form.className === "VDH-DK" ? (
        <p className="mt-3 text-sm text-muted">
          Ohne Leine werden je Laufdisziplin fünf Bonuspunkte vergeben.
        </p>
      ) : null}
      {(["hurdles", "slalom", "obstacle"] as const).map((key) => (
        <StandardRunFields key={key} runKey={key} form={form} setForm={setForm} />
      ))}
    </Card>
  );
}

function formatAgeGroup(group: ReturnType<typeof getAgeGroup>) {
  return group
    ? { youngest: "Jüngstenklasse · bis AK14", youth: "Jugendklasse · AK15", active: "Aktivenklasse · AK19/AK35", senior: "Seniorenklasse · ab AK50" }[group]
    : "Hundeführerprofil auswählen";
}

function StandardRunFields({
  runKey,
  form,
  setForm,
}: {
  runKey: "hurdles" | "slalom" | "obstacle";
  form: CompetitionResult;
  setForm: ResultSetter;
}) {
  if (isIbgh(form.className)) return null;
  const labels = { hurdles: "Hürdenlauf", slalom: "Slalomlauf", obstacle: "Hindernislauf" } as const;
  const run = form[runKey];
  const details = run.faultDetails ?? [];
  const leashKey = `${runKey}Leash` as "hurdlesLeash" | "slalomLeash" | "obstacleLeash";
  const update = (part: "time" | "faults", value: number | null) =>
    setForm({ ...form, [runKey]: { ...run, [part]: value } });
  return (
    <div className="mt-5">
      <h3>{labels[runKey]}</h3>
      {form.className === "VDH-DK" ? (
        <Field label="Leinenstatus">
          <select
            value={form[leashKey] ?? "on"}
            onChange={(event) => setForm({ ...form, [leashKey]: event.target.value })}
          >
            <option value="on">Mit Leine · kein Bonus</option>
            <option value="off">Ohne Leine · +5 Punkte</option>
          </select>
        </Field>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Zeit · Sekunden">
          <LocaleNumberInput value={run.time} placeholder="0,00" onValueChange={(value) => update("time", value)} />
        </Field>
        <Field label="Fehlerpunkte">
          <input
            inputMode="decimal"
            value={run.faults ?? ""}
            readOnly={details.length > 0}
            onChange={(event) => update("faults", parseNumber(event.target.value))}
          />
        </Field>
      </div>
      {details.length ? <p className="mt-2 text-xs text-muted">Die Fehlerpunkte werden aus den Detailangaben berechnet.</p> : null}
      {runKey === "hurdles" ? (
        <HurdleFaultDetails
          key={hurdleReferenceClass(form.className)}
          className={hurdleReferenceClass(form.className)}
          details={form.hurdles.faultDetails ?? []}
          onChange={(faultDetails) => setForm({ ...form, hurdles: { ...form.hurdles, faults: faultDetails.length ? hurdleFaultsTotal(faultDetails) : null, faultDetails } })}
        />
      ) : runKey === "slalom" ? (
        <SlalomFaultDetails
          className={form.className}
          details={form.slalom.faultDetails ?? []}
          onChange={(faultDetails) => setForm({ ...form, slalom: { ...form.slalom, faults: faultDetails.length ? slalomFaultsTotal(faultDetails) : null, faultDetails } })}
        />
      ) : (
        <ObstacleFaultDetails
          details={form.obstacle.faultDetails ?? []}
          onChange={(faultDetails) => setForm({ ...form, obstacle: { ...form.obstacle, faults: faultDetails.length ? obstacleFaultsTotal(faultDetails) : null, faultDetails } })}
        />
      )}
    </div>
  );
}

function ObstacleRunFields({
  runNumber,
  form,
  setForm,
}: {
  runNumber: 1 | 2;
  form: CompetitionResult;
  setForm: ResultSetter;
}) {
  const runKey = runNumber === 1 ? "obstacle" : "obstacle2";
  const leashKey = runNumber === 1 ? "obstacleLeash" : "obstacle2Leash";
  const run = form[runKey] ?? { time: null, faults: null, faultDetails: [] };
  const details = run.faultDetails ?? [];
  return (
    <div className="mt-5 border-t pt-4">
      <h3>Lauf {runNumber}</h3>
      <Field label="Leinenstatus">
        <select value={form[leashKey] ?? "on"} onChange={(event) => setForm({ ...form, [leashKey]: event.target.value })}>
          <option value="off">Ohne Leine · keine Strafsekunden</option>
          <option value="on">Mit Leine · +5 Strafsekunden</option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Zeit · Sekunden">
          <LocaleNumberInput value={run.time} placeholder="0,00" onValueChange={(time) => setForm({ ...form, [runKey]: { ...run, time } })} />
        </Field>
        <Field label="Fehlerpunkte">
          <input inputMode="decimal" value={run.faults ?? ""} readOnly={details.length > 0} onChange={(event) => setForm({ ...form, [runKey]: { ...run, faults: parseNumber(event.target.value) } })} />
        </Field>
      </div>
      {details.length ? <p className="mt-2 text-xs text-muted">Die Fehlerpunkte werden aus den Detailangaben berechnet.</p> : null}
      <ObstacleFaultDetails
        details={details}
        onChange={(faultDetails) => setForm({ ...form, [runKey]: { ...run, faults: faultDetails.length ? obstacleFaultsTotal(faultDetails) : null, faultDetails } })}
      />
    </div>
  );
}
const METRICS = {
  total: {
    label: "Gesamtergebnis",
    direction: "higher" as Direction,
    get: (r: CompetitionResult) => calculateScore(r).total,
  },
  obedience: {
    label: "Unterordnung",
    direction: "higher" as Direction,
    get: (r: CompetitionResult) => r.obedience,
    limits: { min: 0, max: 60 },
  },
  hurdles: {
    label: "Hürdenlaufzeit",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.hurdles.time,
    limits: { min: 0 },
  },
  hurdleFaults: {
    label: "Hürdenfehler",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.hurdles.faults,
    limits: { min: 0 },
  },
  slalom: {
    label: "Slalomlaufzeit",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.slalom.time,
    limits: { min: 0 },
  },
  slalomFaults: {
    label: "Slalomfehler",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.slalom.faults,
    limits: { min: 0 },
  },
  obstacle: {
    label: "Hindernislaufzeit",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.obstacle.time,
    limits: { min: 0 },
  },
  obstacleFaults: {
    label: "Hindernisfehler",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.obstacle.faults,
    limits: { min: 0 },
  },
  obstacle2: {
    label: "Hindernislauf 2 · Laufzeit",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.obstacle2?.time ?? null,
    limits: { min: 0 },
  },
  obstacle2Faults: {
    label: "Hindernislauf 2 · Fehler",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.obstacle2?.faults ?? null,
    limits: { min: 0 },
  },
  crossCountryRaw: {
    label: "1000-m-Lauf · gemessene Sekunden",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => r.crossCountry?.timeSeconds ?? null,
    limits: { min: 0 },
  },
  crossCountryNormalized: {
    label: "1000-m-Lauf · rechnerischer Wert",
    direction: "lower" as Direction,
    get: (r: CompetitionResult) => normalizedCrossCountryTime(r),
    limits: { min: 0 },
  },
  crossCountryDistance: {
    label: "1000-m-Lauf · Streckenlänge",
    direction: "higher" as Direction,
    get: (r: CompetitionResult) => r.crossCountry?.distanceMeters ?? null,
    limits: { min: 0 },
  },
};
type MetricKey = keyof typeof METRICS;
const metricKeysForClass = (className: CompetitionResult["className"]): MetricKey[] => {
  if (isIbgh(className)) return ["total"];
  if (className === "VDH-HL")
    return ["total", "obstacle", "obstacleFaults", "obstacle2", "obstacle2Faults"];
  if (className === "VDH-S-VK")
    return ["total", "crossCountryRaw", "crossCountryNormalized", "crossCountryDistance", "hurdles", "hurdleFaults", "slalom", "slalomFaults", "obstacle", "obstacleFaults"];
  if (className === "VDH-DK")
    return ["total", "hurdles", "hurdleFaults", "slalom", "slalomFaults", "obstacle", "obstacleFaults"];
  return ["total", "obedience", "hurdles", "hurdleFaults", "slalom", "slalomFaults", "obstacle", "obstacleFaults"];
};
function Statistics({ results, sport }: { results: CompetitionResult[]; sport: SportModule }) {
  const [stages, setStages] = useState<Partial<Record<SportModule, CompetitionResult["className"]>>>({});
  const [thsMetric, setThsMetric] = useState<MetricKey>("total");
  const [period, setPeriod] = useState("all");
  const [today] = useState(() => Date.now());
  const complete = useMemo(() => results.filter(r => calculateScore(r).complete)
    .sort((a, b) => a.date.localeCompare(b.date) ||
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)), [results]);
  const stage = stages[sport] ?? complete.at(-1)?.className ?? classesForSport(sport)[0];
  const metric = sport === "ths" ? thsMetric : "total";
  const definition = METRICS[metric],
    direction = metric === "total" && isTimeResult(stage)
      ? "lower" as Direction
      : definition.direction,
    metricLabel = metric === "total"
      ? isTimeResult(stage) ? "Gesamtzeit inklusive Fehlern" : "Gesamtpunkte"
      : definition.label,
    cutoff =
      period === "all"
        ? null
        : new Date(today - Number(period) * 24 * 3600 * 1000),
    filtered = complete.filter(r => r.className === stage && (!cutoff || new Date(r.date) >= cutoff)),
    values = filtered
      .map(definition.get)
      .filter((v): v is number => v !== null),
    stats = calculateStatistics(
      values,
      direction,
      isIbgh(stage) ? { min: 0, max: IBGH_MAX_POINTS }
        : "limits" in definition ? definition.limits : undefined,
    ),
    data = filtered
      .map((r) => ({
        date: dFmt(r.date),
        name: r.event,
        value: definition.get(r),
      }))
      .filter((item) => item.value !== null);
  if (stats.forecast !== null)
    data.push({
      date: "Prognose",
      name: "Statistische Schätzung",
      value: stats.forecast,
    });
  return (
    <>
      <Title text="Statistik" />
      <Card className="statistics-filters grid grid-cols-2 gap-2 md:grid-cols-3">
        <select
          className="control"
          aria-label="Kennzahl"
          value={metric}
          onChange={(e) => setThsMetric(e.target.value as MetricKey)}
        >
          {metricKeysForClass(stage).map((key) => (
            <option value={key} key={key}>
              {METRICS[key].label}
            </option>
          ))}
        </select>
        <select
          className="control"
          aria-label="Disziplin"
          value={stage}
          onChange={(e) => {
            setStages({ ...stages, [sport]: e.target.value as typeof stage });
            if (sport === "ths") setThsMetric("total");
          }}
        >
          {classesForSport(sport).map((value) => (
            <option value={value} key={value}>{CLASS_LABELS[value]}</option>
          ))}
        </select>
        <select
          className="control col-span-2 md:col-span-1"
          aria-label="Zeitraum"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="all">Gesamter Zeitraum</option>
          <option value="90">Letzte 3 Monate</option>
          <option value="180">Letzte 6 Monate</option>
          <option value="365">Letztes Jahr</option>
        </select>
      </Card>
      <Hint text="Statistiken vergleichen ausschließlich vollständige Ergebnisse derselben Prüfungsstufe." />
      <Card>
        <h3>{metricLabel}</h3>
        {data.length ? (
          <Chart data={data} mean={stats.mean} />
        ) : (
          <Hint text="Für diese Auswahl liegen keine vollständigen Ergebnisse vor. Ändere den Zeitraum oder erfasse unter „Erstellen“ ein vollständiges Ergebnis." />
        )}
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Mini label="Minimum" value={fmt(stats.min)} />
        <Mini label="Maximum" value={fmt(stats.max)} />
        <Mini label="Mittelwert" value={fmt(stats.mean)} />
        <Mini label="Standardabweichung" value={fmt(stats.standardDeviation)} />
      </div>
      <StatisticsForecastCard
        forecast={stats.forecast}
        dataPoints={values.length}
        formatValue={(value) => fmt(value)}
      />
    </>
  );
}
function Chart({
  data,
  mean,
}: {
  data: { date: string; name: string; value: number | null }[];
  mean: number | null;
}) {
  return (
    <Suspense
      fallback={
        <div className="mt-4 h-60 animate-pulse glass-inset" />
      }
    >
      <PerformanceChart data={data} mean={mean} />
    </Suspense>
  );
}
function ResultCard({
  result,
  onClick,
  onShare,
  best = false,
}: {
  result: CompetitionResult;
  onClick: () => void;
  onShare: () => void;
  best?: boolean;
}) {
  const s = calculateScore(result);
  return (
    <div className="space-y-2"><button type="button" className="w-full text-left" data-swipe-card onClick={onClick}>
      <Card className="result-row">
        <div className="result-score">
          {s.total === null
            ? "–"
            : `${fmt(s.total)}${isTimeResult(result.className) ? " s" : ""}`}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate">
              {result.event || "Unbenannter Entwurf"}
            </h3>
            {best && <Medal className="size-4 text-amber-500" />}
          </div>
          <p className="text-sm text-muted">
            {dFmt(result.date)} · {CLASS_LABELS[result.className]}
          </p>
          <p className="mt-1 text-xs text-muted">
            {result.handler || "Kein Hundeführer"} · {result.dog || "Kein Hund"}
          </p>
          {result.hurdles.faultDetails?.length ? (
            <p className="mt-1 text-xs text-muted">
              Hürden: {result.hurdles.faultDetails.length} Detailangaben · {" "}
              {hurdleFaultsTotal(result.hurdles.faultDetails)} FP
            </p>
          ) : null}
          {result.slalom.faultDetails?.length ? (
            <p className="mt-1 text-xs text-muted">
              Slalom: {result.slalom.faultDetails.length} Detailangaben ·{" "}
              {slalomFaultsTotal(result.slalom.faultDetails)} FP
            </p>
          ) : null}
          {result.obstacle.faultDetails?.length ? (
            <p className="mt-1 text-xs text-muted">
              Hindernis: {result.obstacle.faultDetails.length} Detailangaben ·{" "}
              {obstacleFaultsTotal(result.obstacle.faultDetails)} FP
            </p>
          ) : null}
          {result.className === "VDH-HL" && result.obstacle2 ? (
            <p className="mt-1 text-xs text-muted">
              Lauf 2: {fmt(result.obstacle2.time)} s · {fmt(result.obstacle2.faults)} FP
            </p>
          ) : null}
          {result.className === "VDH-S-VK" ? (
            <p className="mt-1 text-xs text-muted">
              1000-m-Wert: {fmt(normalizedCrossCountryTime(result))}
            </p>
          ) : null}
          {result.className === "VDH-DK" ? (
            <p className="mt-1 text-xs text-muted">
              Leinenbonus: +{[result.hurdlesLeash, result.slalomLeash, result.obstacleLeash].filter((mode) => mode === "off").length * 5} Punkte
            </p>
          ) : null}
          <div className="mt-2">
            <Qualis list={s.qualifications} />
          </div>
        </div>
        <Status score={s} />
      </Card>
    </button>
    {s.complete && (
      <Button type="button" size="sm" variant="secondary" onClick={onShare}>
        <Share2 size={16} /> Im Verein teilen
      </Button>
    )}
    </div>
  );
}
function Status({ score }: { score: ReturnType<typeof calculateScore> }) {
  return (
    <span className={`badge ${score.complete ? "complete" : "draft"}`}>
      {score.complete ? "Vollständig" : "Entwurf"}
    </span>
  );
}
function Qualis({ list }: { list: Qualification[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((q) => (
        <span className={`badge q-${q.color}`} key={`${q.key}:${q.year ?? ""}`}>
          {q.label}
        </span>
      ))}
    </div>
  );
}
function Mini({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <Card className="mini-metric">
      <p className="label">{label}</p>
      <strong className="text-xl">
        {value}
        {unit && <small> {unit}</small>}
      </strong>
    </Card>
  );
}
function Title({ text }: { text: string }) {
  return <h2>{text}</h2>;
}
function Hint({ text }: { text: string }) {
  return (
    <div className="glass-inset p-4 text-sm text-muted">{text}</div>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
