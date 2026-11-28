/**
 * AppUpdater — Verifica si hay una versión nueva del APK en GitHub Releases.
 *
 * Al abrir la app consulta el archivo android.json publicado en cada release.
 * Si la versión remota es mayor que la instalada, muestra un banner en la parte
 * de arriba y un botón para descargar el APK nuevo desde el navegador del celular.
 *
 * También se puede usar dentro de Ajustes para ver la versión actual y forzar
 * la búsqueda manualmente.
 */

import { useState, useEffect, useCallback } from "react";
import { Download, RefreshCw, CheckCircle, AlertCircle } from "lucide-react";

// Versión actual — se actualiza automáticamente con cada build de GitHub Actions
// a través de la variable de entorno VITE_APP_VERSION inyectada en el workflow.
// En desarrollo aparece como "dev".
const CURRENT_VERSION: string = import.meta.env.VITE_APP_VERSION ?? "dev";

// URL del android.json publicado junto al APK en cada GitHub Release
const UPDATE_JSON_URL =
  "https://github.com/mtfilmz/gamefixpro/releases/latest/download/android.json";

interface UpdateInfo {
  version: string;
  url: string;
  notes: string;
}

type CheckState = "idle" | "checking" | "up-to-date" | "available" | "error";

/** Compara dos versiones "1.0.X" — devuelve true si remote > local */
function isNewer(remote: string, local: string): boolean {
  if (local === "dev") return false;
  const parse = (v: string) => v.split(".").map(Number);
  const r = parse(remote);
  const l = parse(local);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

// ─── Banner flotante en la parte superior ────────────────────────────────────

interface BannerProps {
  info: UpdateInfo;
  onDismiss: () => void;
}

export function UpdateBanner({ info, onDismiss }: BannerProps) {
  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-primary text-primary-foreground px-4 py-3 shadow-lg flex items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm leading-tight">
          Nueva versión disponible — {info.version}
        </p>
        <p className="text-xs text-primary-foreground/80 truncate">{info.notes}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <a
          href={info.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 bg-primary-foreground text-primary font-bold text-xs px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
        >
          <Download className="w-3.5 h-3.5" />
          Instalar
        </a>
        <button
          onClick={onDismiss}
          className="text-primary-foreground/70 hover:text-primary-foreground text-lg leading-none px-1"
          aria-label="Cerrar"
        >
          ×
        </button>
      </div>
    </div>
  );
}

// ─── Bloque de ajustes (se usa dentro de ConfigPanel) ────────────────────────

export function UpdateSettings() {
  const [state, setState] = useState<CheckState>("idle");
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  const check = useCallback(async () => {
    setState("checking");
    setInfo(null);
    try {
      const res = await fetch(UPDATE_JSON_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: UpdateInfo = await res.json();
      setInfo(data);
      setState(isNewer(data.version, CURRENT_VERSION) ? "available" : "up-to-date");
    } catch {
      setState("error");
    }
  }, []);

  return (
    <div className="bg-muted/30 border border-border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-foreground">Versión instalada</p>
          <p className="text-xs text-muted-foreground font-mono">{CURRENT_VERSION}</p>
        </div>
        <button
          onClick={check}
          disabled={state === "checking"}
          className="flex items-center gap-1.5 text-xs font-bold text-primary hover:opacity-80 transition-opacity disabled:opacity-40"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${state === "checking" ? "animate-spin" : ""}`} />
          {state === "checking" ? "Revisando..." : "Buscar actualización"}
        </button>
      </div>

      {state === "up-to-date" && (
        <div className="flex items-center gap-2 text-sm text-green-400">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>La app está al día.</span>
        </div>
      )}

      {state === "error" && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>No se pudo verificar. Revisa tu conexión e inténtalo de nuevo.</span>
        </div>
      )}

      {state === "available" && info && (
        <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 space-y-2">
          <p className="text-sm font-bold text-primary">
            Nueva versión disponible — {info.version}
          </p>
          <p className="text-xs text-muted-foreground whitespace-pre-line">{info.notes}</p>
          <a
            href={info.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground font-bold text-sm py-2.5 rounded-lg hover:opacity-90 transition-opacity"
          >
            <Download className="w-4 h-4" />
            Descargar e instalar
          </a>
        </div>
      )}
    </div>
  );
}

// ─── Hook principal (revisa al abrir la app) ──────────────────────────────────

const DISMISSED_KEY = "gfp_update_dismissed";

export function useAppUpdater() {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // No revisar en desarrollo
    if (CURRENT_VERSION === "dev") return;

    const lastDismissed = localStorage.getItem(DISMISSED_KEY);
    if (lastDismissed === CURRENT_VERSION) {
      // Ya se descartó el aviso para esta versión — no molestar
      return;
    }

    const check = async () => {
      try {
        const res = await fetch(UPDATE_JSON_URL, { cache: "no-store" });
        if (!res.ok) return;
        const data: UpdateInfo = await res.json();
        if (isNewer(data.version, CURRENT_VERSION)) {
          setUpdateInfo(data);
        }
      } catch {
        // Sin conexión — no hacer nada
      }
    };

    // Esperar 3 segundos después de abrir para no bloquear la carga inicial
    const t = setTimeout(check, 3000);
    return () => clearTimeout(t);
  }, []);

  const dismiss = useCallback(() => {
    if (updateInfo) {
      localStorage.setItem(DISMISSED_KEY, CURRENT_VERSION);
    }
    setDismissed(true);
  }, [updateInfo]);

  const showBanner = !!updateInfo && !dismissed;

  return { updateInfo, showBanner, dismiss };
}
