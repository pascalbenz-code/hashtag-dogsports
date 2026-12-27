import { useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, CircleHelp, CloudOff, Eye, EyeOff,
  LoaderCircle, LockKeyhole, Mail, ShieldCheck, X,
} from "lucide-react";
import type { CloudSyncController } from "../hooks/useCloudSync";
import { CloudSyncPanel } from "./CloudSyncPanel";
import { ScreenGestures } from "./ScreenGestures";
import { ThemeSelector } from "./ThemeSettings";
import { Button } from "./ui/button";

const slides = [
  { image: "jump", alt: "Border Collie im Sprung über eine Hürde", first: "Ein Team.", second: "Ein Ziel." },
  { image: "heel", alt: "Schäferhund bei der Fußarbeit", first: "Volle Konzentration.", second: "Schritt für Schritt." },
  { image: "slalom", alt: "Sporthund im Slalom", first: "Jeder Lauf.", second: "Euer Fortschritt." },
];

function SportGallery() {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  return (
    <section className="sport-gallery" aria-label="Hundesport" aria-roledescription="Karussell">
      <img src={`${import.meta.env.BASE_URL}${slide.image}.webp`}
        srcSet={`${import.meta.env.BASE_URL}${slide.image}-720.webp 720w, ${import.meta.env.BASE_URL}${slide.image}.webp 1122w`}
        sizes="(max-width: 760px) 100vw, 55vw" alt={slide.alt} fetchPriority="high" />
      <span className="brand"><b>#</b>Dogsports</span>
      <p className="sport-caption" aria-live="polite">
        {slide.first}<br /><span>{slide.second}</span>
      </p>
      <div className="gallery-controls">
        <div className="gallery-pages">
          {slides.map(({ image, alt }, i) => (
            <button key={image} aria-label={alt} aria-current={index === i} onClick={() => setIndex(i)} />
          ))}
        </div>
        <button aria-label="Vorheriges Bild" onClick={() => setIndex((index + slides.length - 1) % slides.length)}>
          <ChevronLeft />
        </button>
        <button aria-label="Nächstes Bild" onClick={() => setIndex((index + 1) % slides.length)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}

const modes = {
  login: ["Willkommen zurück", "Melde dich bei #Dogsports an.", "Anmelden"],
  register: ["Konto erstellen", "Lege dein persönliches #Dogsports Konto an.", "Konto erstellen"],
  reset: ["Passwort vergessen?", "Wir senden dir einen Link zum Zurücksetzen deines Passworts.", "Link senden"],
};

function AccessForm({ cloud }: { cloud: CloudSyncController }) {
  const [mode, setMode] = useState<keyof typeof modes>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [requestError, setRequestError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [configurationError, setConfigurationError] = useState(false);
  const [title, description, action] = modes[mode];

  function switchMode(next: keyof typeof modes) {
    cloud.clearMessage();
    setRequestError(false);
    setConfigurationError(false);
    setPassword("");
    setVisible(false);
    setMode(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cloud.configured) {
      setConfigurationError(true);
      return;
    }
    setRequestError(false);
    setBusy(true);
    try {
      if (mode === "reset") await cloud.sendPasswordReset(email.trim());
      else if (mode === "register") await cloud.signUp(email.trim(), password);
      else await cloud.signIn(email.trim(), password);
    } catch {
      setRequestError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="access-form" onSubmit={submit}>
      <ScreenGestures
        viewKey={mode}
        onBack={mode !== "login" && !busy ? () => switchMode("login") : undefined}
        onRefresh={!busy && !email && !password && mode === "login"
          ? async () => window.location.reload() : undefined}
      />
      <img className="app-icon" src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="62" height="62" />
      <h1 aria-live="polite">{title}</h1>
      <p>{description}</p>
      <fieldset disabled={busy}>
        <label htmlFor="email">E-Mail-Adresse</label>
        <div className="access-input">
          <Mail aria-hidden="true" />
          <input id="email" type="email" required autoComplete="email" placeholder="name@beispiel.de"
            value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        {mode !== "reset" && (
          <>
            <label htmlFor="password">Passwort</label>
            <div className="access-input">
              <LockKeyhole aria-hidden="true" />
              <input id="password" type={visible ? "text" : "password"} required minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "login" ? "Passwort eingeben" : "Mindestens 8 Zeichen"}
                value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" aria-label={visible ? "Passwort verbergen" : "Passwort anzeigen"}
                onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </>
        )}
        {mode === "login" && (
          <button type="button" className="link forgot" onClick={() => switchMode("reset")}>Passwort vergessen?</button>
        )}
        {configurationError && <p className="cloud-message error" role="alert">Der Kontodienst ist nicht eingerichtet. Weitere Informationen findest du unter Hilfe.</p>}
        {requestError && <p className="cloud-message error" role="alert">Der Kontodienst ist derzeit nicht erreichbar. Versuche es erneut.</p>}
        {cloud.message && <p className="cloud-message" role="status">{cloud.message}</p>}
        <Button className="submit-access w-full">
          {action} {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
        </Button>
        <div className="access-switch">
          {mode === "login" ? (
            <>Noch kein Konto? <button type="button" className="link" onClick={() => switchMode("register")}>Registrieren</button></>
          ) : (
            <button type="button" className="link" onClick={() => switchMode("login")}><ArrowLeft size={18} aria-hidden="true" /> Zurück zur Anmeldung</button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

export function AuthGate({ cloud }: { cloud: CloudSyncController }) {
  const help = useRef<HTMLDialogElement>(null);
  return (
    <main className="access">
      <SportGallery />
      <div className="access-panel">
        <button className="help" onClick={() => help.current?.showModal()}>
          <CircleHelp aria-hidden="true" /> Hilfe
        </button>
        <div className="access-content space-y-4">
          {cloud.user ? <CloudSyncPanel cloud={cloud} /> : cloud.initializing ? (
            <div role="status" className="cloud-notice"><LoaderCircle className="animate-spin" /> Anmeldung wird geprüft …</div>
          ) : <AccessForm cloud={cloud} />}
        </div>
        <button className="security" onClick={() => help.current?.showModal()}>
          {cloud.configured ? <><ShieldCheck /> Geschützter Zugang</> : <><CloudOff /> Kontodienst nicht eingerichtet</>}
        </button>
        <dialog ref={help} aria-labelledby="help-title">
          <form method="dialog"><button aria-label="Schließen"><X /></button></form>
          <h2 id="help-title">Hilfe zur Anmeldung</h2>
          {!cloud.configured && <p className="cloud-message error">Anmeldung und Registrierung sind derzeit nicht verfügbar. Für diese Installation fehlen die Supabase-Projekt-URL oder der veröffentlichbare Schlüssel.</p>}
          <div className="access-theme"><ThemeSelector /></div>
          <h3>Erster Besuch</h3>
          <p>Wähle „Registrieren“ und verwende ein Passwort mit mindestens acht Zeichen. Bestätige deine E-Mail-Adresse, wenn du dazu aufgefordert wirst.</p>
          <h3>Passwort vergessen</h3>
          <p>Fordere einen Link mit deiner registrierten E-Mail-Adresse an. Prüfe auch den Spam-Ordner.</p>
          <h3>Offline-Zugriff</h3>
          <p>Mit einer gültigen gespeicherten Sitzung kannst du auch offline arbeiten. Nach dem Abmelden bleiben lokale Daten auf diesem Gerät und sind in der App bis zur nächsten Anmeldung gesperrt.</p>
        </dialog>
      </div>
    </main>
  );
}
