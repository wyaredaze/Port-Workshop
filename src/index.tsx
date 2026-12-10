import { chooseLanguage, diagnostic, getLanguage, subscribeLanguage, t } from "./locale";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useLayoutEffect,
} from "react";
import {
  ButtonItem,
  DialogButton,
  Focusable,
  gamepadDialogClasses,
  DropdownItem,
  PanelSection,
  PanelSectionRow,
} from "@decky/ui";
import { callable, definePlugin, openFilePicker } from "@decky/api";
type Config = Record<string, string>;
type Field = {
  key: string;
  label: string;
  kind: string | string[];
  optional: boolean;
};
type Game = {
  id: string;
  title: string;
  repo: string;
  installed: string;
  latest: string;
  notes: string;
  error: string;
  fields: Field[];
  config: Config;
  pending: boolean;
  supported: boolean;
  menu_grip: boolean;
};
type Progress = {
  value: number;
  label: string;
  eta?: number | null;
};
type Job = {
  num: number;
  game: string;
  action: string;
  status: string;
  old: string;
  new: string;
  stamp: string;
  note: string;
  progress?: Progress | null;
};
const consoleFields = {
  switchFiles: ["keys", "title_keys", "firmware"],
  wiiFiles: ["common_key"],
} as const;
type ConsoleScreen = keyof typeof consoleFields;
const consoles: Record<ConsoleScreen, string> = {
  switchFiles: "Nintendo Switch",
  wiiFiles: "Wii U",
};
const setConsoleFile = callable<[string, string], boolean>("set_console_file");
type Snapshot = { removedLinks?: Record<string, number[]>; consoleFiles?: Config; home?: string; games: Game[]; history: Job[] };
const artwork = callable<[string[]], Record<string, string>>("artwork");
const snapshot = callable<[], Snapshot>("snapshot");
const check = callable<[string[]], boolean>("check");
const enqueue = callable<[string[], string, Record<string, Config>], boolean>(
  "enqueue",
);
const save = callable<[string, Config], boolean>("save_config");
type Management = { saves: string[]; files: string[] };
const management = callable<[string], Management>("game_management");
const manageFiles = callable<[string, string, string, string], string | number[]>("manage_files");
const finishRemoval = callable<[string], boolean>("finish_removal");
function getSteamApps() {
  const apps = (window as any).SteamClient?.Apps;
  if (!apps) throw Error(t("Steam недоступен"));
  return apps;
}
async function removeLinks(key: string, ids: number[]) {
  const apps = getSteamApps();
  if (typeof apps.RemoveShortcut !== "function") throw Error(t("Steam недоступен"));
  for (const appid of ids) await apps.RemoveShortcut(appid);
  await finishRemoval(key);
}
const tail = callable<[number], string>("log_tail");
const recover = callable<[], boolean>("recover");
type Link = {
  title: string;
  exe: string;
  ids: number[];
  cover: string;
  icon?: string;
  icon_image?: string;
  needs_cover: boolean;
  controls_pending: boolean;
  menu_grip: boolean;
};
const shortcut = callable<[string], Link | null>("shortcut");
const linked = callable<[string, number, boolean], boolean>("linked");
const statuses: Record<string, string> = {
  queued: "В очереди",
  running: "Собирается",
  done: "Готово",
  error: "Ошибка",
  current: "Уже актуально",
};
const actions: Record<string, string> = {
  install: "Установка",
  update: "Обновление",
  rebuild: "Пересборка",
};
const short = (s: string) => (/^[0-9a-f]{40}$/.test(s) ? s.slice(0, 9) : s);
const norm = (s: string) => s.replace(/^v/, "").split("+")[0];
type Screen =
  | ConsoleScreen
  | "settings"
  | "home"
  | "errors"
  | "library"
  | "catalog"
  | "game"
  | "files"
  | "fileActions"
  | "optionalFiles"
  | "options"
  | "review"
  | "libraryActions"
  | "batchReview"
  | "batch"
  | "history"
  | "job"
  | "saves"
  | "remove"
  | "notes";
function Row({
  label,
  detail,
  onClick,
  disabled = false,
  primary = false,
  cover,
  strip,
  progress,
}: {
  label: string;
  detail?: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  cover?: string;
  strip?: string[];
  progress?: number;
}) {
  return (
    <PanelSectionRow>
      <ButtonItem layout="below" disabled={disabled} onClick={onClick}>
        <span
          data-pw-label={label}
          className={"pw-row" + (primary ? " pw-primary" : "")}
        >
          {cover && <img className="pw-cover" src={cover} alt="" />}
          <span>
            {label}
            {detail && <small>{detail}</small>}
            {typeof progress === "number" && (
              <progress
                className="pw-bar"
                aria-label={label}
                value={progress}
                max={100}
              />
            )}
          </span>
          {strip && strip.length > 0 && (
            <span className="pw-strip" aria-hidden="true">
              {strip.map((src, i) => (
                <img key={i} src={src} alt="" />
              ))}
            </span>
          )}
        </span>
      </ButtonItem>
    </PanelSectionRow>
  );
}
function Info({
  title,
  detail,
  tone = "",
}: {
  title: string;
  detail?: string;
  tone?: string;
}) {
  return (
    <div className={"pw-info " + tone}>
      <strong>{title}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
function hasNewVersion(g: Game) {
  if (!g.latest || !g.installed || g.error) return false;
  const a = norm(g.installed),
    b = norm(g.latest);
  if (a === b) return false;
  if (/^\d+(?:\.\d+)+/.test(a) && /^\d+(?:\.\d+)+/.test(b)) {
    const order = (s: string) => s.match(/^(\d+(?:\.\d+)*)(.*)$/)!;
    const x = order(a),
      y = order(b),
      left = x[1].split(".").map(Number),
      right = y[1].split(".").map(Number);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const diff = (right[i] || 0) - (left[i] || 0);
      if (diff) return diff > 0;
    }
    if (!x[2] || !y[2]) return !!x[2];
    return y[2].localeCompare(x[2], "en", { numeric: true }) > 0;
  }
  return true;
}
function versionDescription(g: Game) {
  return g.error
    ? t("Ошибка проверки")
    : !g.supported
      ? t("Нет сборки для SteamOS")
      : !g.installed
        ? t("Можно установить")
        : hasNewVersion(g)
          ? short(norm(g.installed)) + " → " + short(norm(g.latest))
          : short(norm(g.installed)) +
            (g.latest ? t(" · актуально") : t(" · ещё не проверено"));
}
const inputHints: Record<string, Record<string, string>> = {
  sky: {
    dir: "Switch 1.0.0 или 1.0.1. В папке нужны exefs/ (main, sdk, subsdk0, subsdk1) и файл romfs.bin либо папка romfs/. Обновление должно быть применено до импорта.",
  },
  dusk: {
    disc: "Розничный диск GameCube или Wii, ISO или RVZ. Поддерживаются все розничные выпуски, кроме корейского диска Wii.",
  },
  bb: {
    dir: "PS4 с обновлением 1.09. Выберите папку с оригинальным eboot.bin. Разработчики проверили США CUSA00900 и европейскую GOTY CUSA03173. Для других изданий проверяется исполняемый файл.",
  },
  olympus: {
    disc: "PSP, ISO/CHD. США — UCUS98653. Европа — UCES00842, экспериментальная поддержка в релизе порта 1.6.0.",
  },
  sparta: {
    disc: "PSP, ISO/CHD. США — UCUS98737. Европа — UCES01401 и UCES01473 (v1.01), экспериментальная поддержка у разработчика.",
  },
  luigi: {
    disc: "GameCube, ревизия 0, например ISO/GCM/RVZ. Укажите регион диска: USA — GLME01, PAL — GLMP01, Япония — GLMJ01.",
  },
  nebula: {
    disc: "Wii, ревизия 0: Северная Америка RMGE01, Европа RMGP01 или Япония RMGJ01. Образы: ISO, RVZ, WIA, WBFS, CISO или GCZ.",
  },
  sms: {
    disc: "GameCube, США, GMSE01 ревизии 0. Выберите образ ISO, GCM или Dolphin CISO.",
  },
  botw: {
    base: "Switch 1.9.0. Если обновление отдельно, добавьте его NSP.",
  },
  totk: {
    base: "Базовая игра Switch. Подходят также сжатые файлы NSZ/XCZ.",
    update: "Выберите обновление 1.1.0, 1.2.1 или 1.4.3 (NSP/NSZ).",
  },
  astral: {
    base: "Базовая игра Nintendo Switch 1.0.0 (NSP или XCI).",
    update: "Для первой установки нужен NSP обновления 1.0.1.",
  },
  wind: {
    dir: "Wii U, США/Европа/Япония, базовая версия 0. Выберите папку с code/, content/ и meta/.",
    archive:
      "Wii U, базовая версия 0, США/Европа/Япония. Для WUA ключи не нужны. Для WUX/WUD выберите ключ диска и общий ключ Wii U.",
  },
  triforce: {
    nup: "Switch 2, версия 1.1.1. Выберите дамп игры в формате NUP.",
    dir: "Switch 2, версия 1.1.1. Выберите папку с подпапками exefs/ и romfs/.",
  },
};
function requiredField(g: Game, f: Field, c: Config, source: string) {
  if (g.id === "botw" && source === "base")
    return ["base", "keys"].includes(f.key);
  if (g.id === "wind" && ["common_key", "disc_key"].includes(f.key))
    return source === "archive" && /\.(wux|wud)$/i.test(c.archive || "");
  if (["totk", "astral"].includes(g.id) && (c.base || c.update))
    return ["base", "update", "keys"].includes(f.key);
  if (g.installed) return false;
  if (g.id === "botw")
    return f.key === source || (source === "base" && f.key === "keys");
  if (g.id === "wind") {
    if (f.key === "dir" || f.key === "archive") return f.key === source;
  }
  if (g.id === "triforce") {
    if (f.key === "nup" || f.key === "dir") return f.key === source;
  }
  return !f.optional && !Array.isArray(f.kind);
}
const stageLabels: Record<string, string> = {
  read: "Чтение файлов",
  lift: "Перевод кода",
  compile: "Компиляция",
  finish: "Сборка",
  shaders: "Шейдеры",
  copy: "Копирование",
  build: "Сборка",
  check: "Проверка файлов",
  prepare: "Подготовка",
  shapes: "Подготовка",
};
function formatEta(seconds: number) {
  if (seconds < 60) return t("< 1 мин");
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return t("~{0} мин", totalMinutes);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return t("~{0} ч {1} мин", hours, minutes);
}
function formatProgress(p: Progress) {
  const base = `${t(p.label)} · ${p.value}%`;
  return p.eta && p.eta > 0 ? `${base} · ${formatEta(p.eta)}` : base;
}
function logProgress(log: string): Progress | null {
  let stage: string | null = null;
  let shaderDriverPhase = false;
  let value: number | null = null;
  let label: string | null = null;
  let eta: number | null = null;
  for (const raw of log.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("@@")) {
      const stageMatch = line.match(/^@@stage\s+(\S+)(?:\s+.*)?$/);
      if (stageMatch) {
        stage = stageMatch[1];
        shaderDriverPhase = false;
        label = stageLabels[stage] || "Текущий этап";
        value = 0;
        eta = null;
        continue;
      }
      const progMatch = line.match(/^@@progress\s+(0(?:\.\d+)?|1(?:\.0+)?)$/);
      if (progMatch) {
        value = Math.max(0, Math.min(100, Math.round(Number(progMatch[1]) * 100)));
        if (stage === "shaders" && shaderDriverPhase) label = "Компиляция шейдеров";
        else if (stage) label = stageLabels[stage] || "Текущий этап";
        else if (!label) label = "Текущий этап";
        continue;
      }
      const etaMatch = line.match(/^@@eta\s+(\d+)$/);
      if (etaMatch) {
        const sec = Number(etaMatch[1]);
        eta = sec > 0 ? sec : null;
        continue;
      }
    }
    if (/vk:\s+prepared\s+\d+\s+shader\s+programs/.test(line)) {
      shaderDriverPhase = true;
      label = "Компиляция шейдеров";
      continue;
    }
    if (line.startsWith("{")) {
      try {
        const e = JSON.parse(line);
        if (e.event === "progress" && typeof e.percent === "number") {
          value = Math.max(0, Math.min(100, Math.round(e.percent)));
          label = stageLabels[e.stage] || "Подготовка";
          eta = null;
          continue;
        }
        if (e.type === "progress" && e.total > 0 && typeof e.done === "number") {
          value = Math.max(0, Math.min(100, Math.floor((100 * e.done) / e.total)));
          label = stageLabels[e.step] || e.step || "Текущий этап";
          eta = null;
          continue;
        }
      } catch {
        /* Plain-text installer output. */
      }
    }
    const match = line.match(/^progress (0(?:\.\d+)?|1(?:\.0+)?) (.+)$/);
    if (match) {
      value = Math.max(0, Math.min(100, Math.round(Number(match[1]) * 100)));
      label = match[2];
      eta = null;
      continue;
    }
    const cmake = line.match(/^\[\s*(\d{1,3})%\]/);
    if (cmake) {
      value = Math.max(0, Math.min(100, Number(cmake[1])));
      label = "Компиляция";
      eta = null;
    }
  }
  if (value === null) return null;
  return eta !== null ? { value, label: label || "Текущий этап", eta } : { value, label: label || "Текущий этап" };
}
const styles = `
#pw-host-title button.pw-settings{display:grid;place-items:center;flex:none;width:32px;height:28px;min-height:0;min-width:0!important;padding:0!important;margin:0}
.pw-nav{position:sticky;top:0;z-index:6;background:var(--pw-surface,#0e141b);padding:2px 16px}
.pw-nav[data-pinned]{padding-block:6px 8px}
.pw-panel{overflow-anchor:none}
/* Decky highlights both the field and its control. Keep the control highlight. */
${gamepadDialogClasses?.Field ? `.pw-content .${gamepadDialogClasses.Field}:has(button, [role="button"], [role="combobox"]){background-color:transparent!important}` : ""}
.pw-content{position:relative;isolation:isolate;z-index:0}
.pw-nav.pw-library-nav{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;gap:8px}
.pw-nav h2{min-width:0;font-size:15px;line-height:20px;margin:0;white-space:nowrap}
/* Steam applies a 160px minimum to DialogButton. Both toolbar controls must fit its 300px panel. */
.pw-nav button.pw-back,.pw-nav button.pw-library-select{display:flex;align-items:center;min-width:0!important;max-width:100%;height:30px;min-height:0;box-sizing:border-box;margin:0;padding:0 12px!important;font-size:15px!important;line-height:20px!important;font-weight:500!important}
.pw-nav .pw-library-select{justify-content:center;width:auto;white-space:nowrap}
.pw-nav .pw-back{width:100%;gap:8px;justify-content:flex-start;text-align:left}
.pw-back .pw-current{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pw-panel :is(button,[role=button],[tabindex]){scroll-margin-top:var(--pw-nav-height)}
.pw-row{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;width:100%;box-sizing:border-box;line-height:1.27;white-space:normal;overflow-wrap:anywhere}
.pw-cover{width:32px;height:44px;object-fit:cover;border-radius:3px;flex:none}.pw-row>span{flex:1;min-width:0}
.pw-row>.pw-strip{flex:none;display:flex;padding-left:6px}.pw-strip img{height:36px;width:25px;object-fit:cover;box-shadow:0 0 0 1px #263848;border-radius:2px;margin-left:-6px}.pw-row small,.pw-info small{display:block;font-size:12px;line-height:1.35;font-weight:400;margin-top:3px;opacity:.85}
.pw-primary{border-left:3px solid #6dd3ee;padding-left:9px}
.pw-info{margin:3px 0 9px;padding:10px 12px;background:#213240;border-radius:5px;overflow-wrap:anywhere;color:#ecf3f7}
.pw-info.good{border-left:3px solid #70cec0}.pw-info.warn{border-left:3px solid #efbd77}
.pw-info strong{font-size:15px}.pw-body{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.45}
.pw-steps{display:flex;gap:5px;margin:4px 0 11px}.pw-steps i{height:3px;border-radius:4px;flex:1;background:#536270}.pw-steps i.on{background:#65d4e9}
.pw-bar{display:block;width:100%;height:4px;margin-top:6px;accent-color:#65d4e9;border-radius:2px}
`;
async function capsule(title: string, iconImage?: string) {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 900;
  const g = c.getContext("2d")!;
  g.fillStyle = "#182738";
  g.fillRect(0, 0, 600, 900);
  if (iconImage) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src =
          "data:image/" +
          (iconImage.startsWith("/9j/") ? "jpeg" : "png") +
          ";base64," +
          iconImage;
      });
      const maxW = 420;
      const maxH = 420;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      g.drawImage(img, Math.round((600 - w) / 2), Math.round(90 + (maxH - h) / 2), w, h);
    } catch {
      /* Fall back to text-only capsule. */
    }
  }
  g.fillStyle = "#8ddadb";
  g.fillRect(44, 580, 72, 6);
  g.fillStyle = "white";
  g.font = "bold 48px sans-serif";
  let line = "",
    y = 660;
  for (const word of title.split(" ")) {
    const next = (line + " " + word).trim();
    if (line && g.measureText(next).width > 512) {
      g.fillText(line, 44, y);
      y += 57;
      line = word;
    } else line = next;
  }
  g.fillText(line, 44, y);
  return c.toDataURL("image/png").split(",")[1];
}
const controllerProfile = callable<[string], {url: string; ids: number[]}>("controller_profile");
const legacyControlIds = callable<[], Record<string, number>>("legacy_control_ids");
async function configureControls(k: string, shortcutId?: number, migrateOnly = false) {
  const {url, ids} = await controllerProfile(k);
  const id = shortcutId ?? (ids.length === 1 ? ids[0] : undefined);
  if (!id) throw Error(t("Не удалось однозначно определить ярлык Steam"));
  const steam = window as any;
  const store = steam.controllerConfiguratorStore;
  const index = store?.m_controllerList?.find((device: {eControllerType: number}) =>
    device.eControllerType === 4)?.nControllerIndex;
  if (index == null) throw Error(t("Встроенный контроллер Steam Deck недоступен"));
  const input = steam.SteamClient?.Input;
  if (!input?.GetConfigForAppAndController) throw Error(t("Steam недоступен"));
  const get = () => input.GetConfigForAppAndController(id, index);
  const current = await get();
  if (!current?.URL) throw Error(t("Steam ещё загружает раскладку"));
  const legacy = current.URL === `template://port_workshop_${k}_neptune_v1.vdf`;
  if (migrateOnly && !legacy) return;
  if (current.URL === url) return t("Раскладка Port Workshop активна");
  if (!current.bConfigurationEnabled || (!legacy && !current.URL.startsWith("default://")))
    return t("Сохранена текущая настройка Steam Input");
  store.SetActiveConfigForApp(id, index, url, false);
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 200));
    const selected = await get();
    if (selected?.URL === url || selected?.ProgenitorURL === url)
      return t("Раскладка Port Workshop активна");
  }
  throw Error(t("Steam не подтвердил применение раскладки"));
}

const publishingIds = new Set<string>();
const autoPublishAttempted = new Set<string>();
async function publish(k: string) {
  if (publishingIds.has(k)) return;
  publishingIds.add(k);
  try {
    const data = await shortcut(k);
    if (!data) return;
    const apps = getSteamApps();
    if (data.ids.length > 1)
      throw Error(t("Найдено несколько ярлыков. Выбери один аккаунт Steam."));
    let id = data.ids[0];
    const created = !id;
    if (!id) {
      id = await apps.AddShortcut(data.title, data.exe, "", "");
      if (!id) throw Error(t("Steam не создал ярлык"));
      await linked(k, id, false);
    }
    if (created || data.controls_pending) {
      // Steam Input initially uses the executable basename (often "launch.sh") as its layout key.
      await apps.SetShortcutName(id, data.title);
      const store = (window as any).appStore;
      for (let attempt = 0; store?.GetAppOverviewByAppID(id)?.display_name !== data.title; attempt++) {
        if (attempt === 24) throw Error(t("Steam ещё загружает ярлык"));
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    apps.SetShortcutExe(id, '"' + data.exe + '"');
    apps.SetShortcutStartDir(
      id,
      '"' + data.exe.slice(0, data.exe.lastIndexOf("/")) + '"',
    );
    if (data.icon && typeof apps.SetShortcutIcon === "function") {
      apps.SetShortcutIcon(id, data.icon);
    }
    if (data.needs_cover || data.cover) {
      let img = data.cover || (await capsule(data.title, data.icon_image));
      await apps.SetCustomArtworkForApp(
        id,
        img,
        img.startsWith("/9j/") ? "jpg" : "png",
        0,
      );
    }
    if (data.menu_grip && (created || data.controls_pending)) await configureControls(k, id);
    await linked(k, id, true);
  } finally {
    publishingIds.delete(k);
  }
}
// Decky can unmount the panel while its modal still owns the picker promise.
function sessionValue<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const read = () => value;
  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  };
  const set = (next: T | ((current: T) => T)) => {
    value =
      typeof next === "function" ? (next as (current: T) => T)(value) : next;
    listeners.forEach((notify) => notify());
  };
  return {
    read,
    useValue: () => [useSyncExternalStore(subscribe, read), set] as const,
  };
}
const lastFocus: Record<string, string> = {};
let draftGeneration = 0;
let pickerOpen = false;
let cancelGuardUntil = 0;
let migratedControls = false;
const panel = {
  s: sessionValue<Snapshot>({ games: [], history: [] }),
  covers: sessionValue<Record<string, string>>({}),
  stack: sessionValue<Screen[]>(["home"]),
  id: sessionValue(""),
  cfg: sessionValue<Config>({}),
  selected: sessionValue<string[]>([]),
  msg: sessionValue(""),
  busy: sessionValue(false),
  details: sessionValue(""),
  batchMode: sessionValue<"update" | "rebuild">("update"),
  source: sessionValue("dir"),
  manage: sessionValue<Management>({ saves: [], files: [] }),
  destination: sessionValue(""),
  importSource: sessionValue(""),
  editFile: sessionValue(""),
  jobNum: sessionValue(0),
  allHistory: sessionValue(false),
  showLog: sessionValue(false),
};
function Panel() {
  useEffect(() => {
    if (migratedControls) return;
    migratedControls = true;
    void legacyControlIds().then(async ids => {
      for (const [k, id] of Object.entries(ids)) {
        try { await configureControls(k, id, true); }
        catch (error) { console.warn("Port Workshop controller migration", k, error); }
      }
    }).catch(error => console.warn("Port Workshop controller migration", error));
  }, []);
  const [expandedPath, setExpandedPath] = useState("");
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  const [s, S] = panel.s.useValue();
  const [stack, setStack] = panel.stack.useValue();
  const [id, I] = panel.id.useValue();
  const [draft, C] = panel.cfg.useValue();
  const [selected, M] = panel.selected.useValue();
  const [msg, T] = panel.msg.useValue();
  const [busy, B] = panel.busy.useValue();
  const [details, D] = panel.details.useValue();
  const [batchMode, setBatchMode] = panel.batchMode.useValue();
  const [source, setSource] = panel.source.useValue();
  const [manage, setManage] = panel.manage.useValue();
  const [destination, setDestination] = panel.destination.useValue();
  const [importSource, setImportSource] = panel.importSource.useValue();
  const [editFile, setEditFile] = panel.editFile.useValue();
  const [jobNum, setJobNum] = panel.jobNum.useValue();
  const [allHistory, setAllHistory] = panel.allHistory.useValue();
  const [showLog, setShowLog] = panel.showLog.useValue();
  const view = stack[stack.length - 1];
  const scrollContainer = useRef<HTMLElement | null>(null);
  const savedScroll = useRef(new Map<Screen, number>());
  const restoreScroll = useRef<number | undefined>(undefined);
  const go = (v: Screen) => {
    if (scrollContainer.current)
      savedScroll.current.set(view, scrollContainer.current.scrollTop);
    setStack((st) => [...st, v]);
    T("");
  };
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const host =
      bar.ownerDocument.getElementById("pw-host-title")?.parentElement;
    // Decky leaves its tab transparent; Quick Access supplies the opaque surface.
    for (
      let parent = bar.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      const color = getComputedStyle(parent).backgroundColor;
      if (color.startsWith("rgb(")) {
        bar.style.setProperty("--pw-surface", color);
        break;
      }
    }
    const origin = bar.parentElement;
    let scroller = origin;
    while (
      scroller &&
      !/^(auto|scroll|overlay)$/.test(getComputedStyle(scroller).overflowY)
    ) {
      scroller = scroller.parentElement;
    }
    scrollContainer.current = scroller;
    const syncPinned = () => {
      const threshold =
        (scroller?.getBoundingClientRect().top ?? 0) +
        (scroller?.clientTop ?? 0) +
        (parseFloat(bar.style.top) || 0);
      bar.toggleAttribute(
        "data-pinned",
        !bar.hidden &&
          !!origin &&
          origin.getBoundingClientRect().top < threshold - 0.5,
      );
    };
    const measure = () => {
      const top =
        host && getComputedStyle(host).position === "sticky"
          ? host.getBoundingClientRect().height
          : 0;
      bar.style.top = top + "px";
      syncPinned();
      navRoot.current?.style.setProperty(
        "--pw-nav-height",
        top + bar.offsetHeight + 6 + "px",
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    if (host) observer.observe(host);
    const scrollTarget = scroller ?? bar.ownerDocument;
    scrollTarget.addEventListener("scroll", syncPinned, { passive: true });
    return () => {
      observer.disconnect();
      scrollTarget.removeEventListener("scroll", syncPinned);
    };
  }, [view]);
  const navRoot = useRef<HTMLDivElement>(null);

  const previousScreen = useRef<Screen | null>(null);
  useLayoutEffect(() => {
    if (previousScreen.current === view || pickerOpen) return;
    previousScreen.current = view;
    const nodes = Array.from(
      navRoot.current?.querySelectorAll<HTMLElement>("[data-pw-label]") || [],
    );
    const enabled = nodes.filter(
      (el) => !el.closest('button:disabled,[aria-disabled="true"]'),
    );
    const row =
      (view !== "remove"
        ? enabled.find((el) => el.dataset.pwLabel === lastFocus[view])
        : undefined) ||
      enabled.find((el) => !el.dataset.pwLabel?.startsWith("‹")) ||
      enabled[0];
    const offset = restoreScroll.current;
    restoreScroll.current = undefined;
    row
      ?.closest<HTMLElement>('button,[role="button"],[tabindex]')
      ?.focus({ preventScroll: offset !== undefined });
    if (offset !== undefined)
      scrollContainer.current?.scrollTo({ top: offset, behavior: "instant" });
  }, [view]);
  const back = () => {
    restoreScroll.current = savedScroll.current.get(stack[stack.length - 2]);
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    T("");
  };
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    const next = await snapshot();
    S({ ...next, games: next.games.filter((game) => game.supported) });
    return next;
  }, []);
  useEffect(() => {
    alive.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        await refresh();
      } catch (e) {
        if (alive.current) T(String(e));
      } finally {
        if (alive.current) timer = setTimeout(tick, 4000);
      }
    };
    void recover()
      .then(() => {
        if (alive.current) void tick();
      })
      .catch((e) => {
        if (alive.current) T(String(e));
      });
    return () => {
      alive.current = false;
      clearTimeout(timer);
    };
  }, [refresh]);
  useEffect(() => {
    if (msg) scrollContainer.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [msg]);
  const run = async (fn: () => Promise<unknown>, message = "") => {
    if (panel.busy.read()) return;
    B(true);
    T("");
    try {
      const result = await fn();
      await refresh();
      T(message || (typeof result === "string" ? result : ""));
    } catch (e) {
      T(String(e));
    } finally {
      B(false);
    }
  };
  const pending = s.games
    .filter((x) => x.pending)
    .map((x) => x.id)
    .join(",");
  useEffect(() => {
    const pendingSet = new Set(pending ? pending.split(",") : []);
    for (const key of Array.from(autoPublishAttempted)) {
      if (!pendingSet.has(key)) autoPublishAttempted.delete(key);
    }
    const todo = Array.from(pendingSet).filter(
      (key) => !autoPublishAttempted.has(key) && !publishingIds.has(key),
    );
    if (!todo.length) return;
    todo.forEach((key) => autoPublishAttempted.add(key));
    (async () => {
      const failures: string[] = [];
      for (const key of todo) {
        try {
          await publish(key);
        } catch (e) {
          failures.push(String(e));
        }
      }
      try {
        await refresh();
      } catch {}
      if (failures.length) T(t("Ярлык: ") + failures[0]);
    })();
  }, [pending, refresh]);
  const g = s.games.find((x) => x.id === id);
  const shared = s.consoleFiles || {};
  const cfg = { ...draft };
  const consoleFor = (key: string) =>
    (Object.keys(consoleFields) as ConsoleScreen[]).find((platform) =>
      consoleFields[platform].some((k) => k === key),
    );
  const inherits = (key: string) =>
    draft[key] === undefined || draft[key] === "@console";
  for (const f of g?.fields || []) {
    if (consoleFor(f.key) && inherits(f.key)) cfg[f.key] = shared[f.key] || "";
  }
  const installed = s.games.filter((x) => x.installed);
  const jobs = s.history.filter(
    (x) => x.status === "queued" || x.status === "running",
  );
  const active = jobs.length > 0;
  const activeByGame = new Map(jobs.map((job) => [job.game, job]));
  const gameJob = activeByGame.get(id);
  const available = (game: Game) => !activeByGame.has(game.id) && hasNewVersion(game);
  const description = (game: Game) => {
    const job = activeByGame.get(game.id);
    return job ? t(actions[job.action]) + " · " + t(statuses[job.status]) : versionDescription(game);
  };

  const [covers, setCovers] = panel.covers.useValue();
  const installedKeys = installed.map((x) => x.id).join(",");
  useEffect(() => {
    let stale = false;
    if (installedKeys)
      void artwork(installedKeys.split(","))
        .then((data) => {
          if (!stale) setCovers(data);
        })
        .catch(() => {});
    else setCovers({});
    return () => {
      stale = true;
    };
  }, [installedKeys]);
  const updates = installed.filter(available),
    errors = installed.filter((x) => x.error);
  const unchecked = installed.filter((x) => !x.latest && !x.error);
  const job = s.history.find((x) => x.num === jobNum);
  const form = (x: Game) => {
    lastFocus[view] = x.title;
    setExpandedPath("");
    draftGeneration++;
    I(x.id);
    C({ ...x.config });
    setEditFile("");
    setSource(
      x.id === "botw"
        ? x.config.base || !x.installed
          ? "base"
          : "dir"
        : x.id === "triforce"
          ? x.config.dir && !x.config.nup
            ? "dir"
            : "nup"
          : x.config.archive
            ? "archive"
            : "dir",
    );
    go(x.installed || !x.supported ? "game" : "files");
  };
  const batch = (preselectUpdates: boolean) => {
    M(preselectUpdates ? updates.map((game) => game.id) : []);
    setBatchMode(preselectUpdates ? "update" : "rebuild");
    go("batch");
  };

  const openJob = (j: Job) => {
    setJobNum(j.num);
    setShowLog(j.status === "error");
    D("");
    go("job");
  };
  const logJob =
    view === "job"
      ? job
      : view === "history"
        ? jobs.find((j) => j.status === "running")
        : undefined;
  const prevLogJobNum = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!logJob) {
      prevLogJobNum.current = undefined;
      return;
    }
    const number = logJob.num;
    if (prevLogJobNum.current !== number) {
      prevLogJobNum.current = number;
      D("");
    }
    let dead = false;
    let timer: ReturnType<typeof setTimeout>;
    async function fetchLog() {
      try {
        const text = await tail(number);
        if (!dead) D(text);
      } catch (e) {
        if (!dead) D(String(e));
      } finally {
        if (!dead && logJob?.status === "running")
          timer = setTimeout(fetchLog, 2500);
      }
    }
    void fetchLog();
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [view, logJob?.num, logJob?.status]);
  const fileLabel = (f: Field) =>
    g?.id === "botw" && f.key === "dir"
      ? t("Выбрать папку с дампом игры")
      : g?.id === "botw" && f.key === "base"
        ? t("Выбрать дамп игры (NSP/XCI)")
        : t(f.label);
  const pick = async (f: Field, common = false, onPick?: (path: string) => void, start?: string) => {
    if (pickerOpen) return;
    pickerOpen = true;
    const generation = draftGeneration;
    const route = panel.stack.read();
    const panelDocument = navRoot.current?.ownerDocument;
    lastFocus[view] = fileLabel(f);
    const stillHere = () =>
      generation === draftGeneration && route === panel.stack.read();
    try {
      const path = (common ? shared : cfg)[f.key] || "";
      const p = await openFilePicker(
        f.kind === "folder" ? 1 : 0,
        start || (path.includes("/")
          ? path.slice(0, path.lastIndexOf("/")) || "/"
          : s.home || "/home/deck"),
        true,
        true,
        undefined,
        undefined,
        true,
        true,
      );
      const chosen = p?.realpath || p?.path;
      if (chosen && stillHere()) {
        if (onPick) onPick(chosen);
        else if (common)
          await run(async () => {
            await setConsoleFile(f.key, chosen);
            if (
              ["files", "optionalFiles", "fileActions"].includes(view) &&
              stillHere()
            ) {
              C((c) => ({ ...c, [f.key]: "@console" }));
              if (view === "fileActions") back();
            }
          });
        else {
          C((c) => ({ ...c, [f.key]: chosen }));
          if (view === "fileActions") back();
        }
      }
    } catch (e) {
      if (stillHere() && e && !/cancel|dismiss/i.test(String(e))) T(String(e));
    } finally {
      pickerOpen = false;
      cancelGuardUntil = performance.now() + 150;
      requestAnimationFrame(() => {
        if (!stillHere() || !panelDocument) return;
        const root = panelDocument.querySelector(".pw-panel");
        if (
          !root ||
          (panelDocument.activeElement !== panelDocument.body &&
            !root.contains(panelDocument.activeElement))
        )
          return;
        const field = Array.from(
          root.querySelectorAll<HTMLElement>("[data-pw-label]"),
        ).find((el) => el.dataset.pwLabel === fileLabel(f));
        field
          ?.closest<HTMLElement>('button,[role="button"],[tabindex]')
          ?.focus();
      });
    }
  };
  const submit = (
    ids: string[],
    mode: string,
    conf: Record<string, Config> = {},
  ) =>
    run(async () => {
      await enqueue(ids, mode, conf);
      setStack(["home", "history"]);
      setAllHistory(false);
    });
  const openManagement = (screen: "saves" | "remove") => run(async () => {
    const data = await management(id);
    setManage(data);
    setDestination(data.saves[0] ?? "");
    setImportSource("");
    go(screen);
  });
  const doCheck = (ids: string[]) => run(() => check(ids));
  const tailProgress = logJob?.status === "running" ? logProgress(details) : null;
  const jobProgress = (j?: Job): Progress | null => {
    if (!j || j.status !== "running") return null;
    const base = j.progress ?? null;
    if (logJob?.num === j.num && tailProgress) {
      return {
        value: tailProgress.value,
        label:
          tailProgress.label === "Текущий этап" && base?.label
            ? base.label
            : tailProgress.label,
        eta: tailProgress.eta ?? base?.eta ?? null,
      };
    }
    return base;
  };
  const progress = jobProgress(job);
  const title = (key: string) =>
    s.games.find((x) => x.id === key)?.title || (key === "sky" ? "Zelda · Skyward Sword HD" : key);
  const selectedFile = g?.fields.find((f) => f.key === editFile);
  const titleMap: Record<Screen, string> = {
    home: "Port Workshop",
    ...consoles,
    settings: t("Настройки"),
    library: t("Мои игры"),
    catalog: t("Новая игра"),
    game: g?.title || t("Игра"),
    files: t("Файлы игры"),
    fileActions: selectedFile ? t(selectedFile.label) : t("Файлы игры"),
    optionalFiles: t("Дополнительные файлы"),
    options: t("Параметры"),
    review: t("Перед сборкой"),
    batch: batchMode === "update" ? t("Обновления") : t("Пересборка"),
    errors: t("Ошибки проверки"),
    libraryActions: t("Действия"),
    batchReview:
      batchMode === "update" ? t("Обновление игр") : t("Пересборка игр"),
    history: t("Очередь и история"),
    job: t("Подробности сборки"),
    saves: t("Импорт сохранений"),
    remove: t("Удаление игры"),
    notes: t("Изменения в релизе"),
  };
  const priority = (x: Game) =>
    x.error ? 0 : available(x) ? 1 : !x.latest ? 2 : 3;
  const sorted = [...installed].sort(
    (a, b) => priority(a) - priority(b) || a.title.localeCompare(b.title),
  );
  const fieldRows =
    g?.fields.filter(
      (f) =>
        typeof f.kind === "string" &&
        f.key !== "cover" &&
        (g.id !== "botw" ||
          (source === "dir" ? f.key === "dir" : f.key !== "dir")) &&
        (g.id !== "wind" ||
          !(["dir", "archive"].includes(f.key) && f.key !== source)) &&
        (g.id !== "wind" ||
          !["disc_key", "common_key"].includes(f.key) ||
          (source === "archive" && /\.(wud|wux)$/i.test(cfg.archive || ""))) &&
        (g.id !== "triforce" ||
          !(["nup", "dir"].includes(f.key) && f.key !== source)),
    ) || [];
  const hasOptions = !!g?.fields.some((f) => Array.isArray(f.kind));
  const shortWizard = !g?.installed && !hasOptions;
  const steps = shortWizard
    ? ["files", "review"]
    : ["files", "options", "review"];
  const config = { ...cfg };
  if (g?.id === "botw") {
    for (const key of source === "dir"
      ? ["base", "patch", "keys", "title_keys"]
      : ["dir"])
      config[key] = "";
  }
  if (g?.id === "wind") {
    config[source === "dir" ? "archive" : "dir"] = "";
    if (source === "dir" || !/\.(wux|wud)$/i.test(cfg.archive || "")) {
      config.common_key = "";
      config.disc_key = "";
    }
  }
  if (g?.id === "triforce") {
    config[source === "dir" ? "nup" : "dir"] = "";
  }
  const submitted = { ...config };
  for (const f of g?.fields || []) {
    if (
      consoleFor(f.key) &&
      inherits(f.key) &&
      (g?.id !== "botw" || source === "base")
    )
      submitted[f.key] = "@console";
  }
  const platform = fieldRows.map((f) => consoleFor(f.key)).find(Boolean);
  const candidates = batchMode === "update" ? sorted.filter(available) : sorted;
  const chosen = candidates
    .filter((x) => selected.includes(x.id))
    .map((x) => x.id);
  const currentJob = jobs.find((j) => j.status === "running") || jobs[0];
  const missing = g
    ? fieldRows.filter((f) => requiredField(g, f, cfg, source) && !cfg[f.key])
    : [];
  const isAdditional = (f: Field) =>
    !!g &&
    f.optional &&
    !["dir", "archive", "base", "keys", "nup"].includes(f.key) &&
    !requiredField(g, f, cfg, source) &&
    !(g.id === "botw" && f.key === "patch" && cfg.base) &&
    !(g.id === "wind" && ["common_key", "disc_key"].includes(f.key));
  const additional = fieldRows.filter(isAdditional);
  if (shortWizard && g)
    additional.push(...g.fields.filter((f) => f.key === "cover"));
  const optionalHint = (f: Field) => {
    switch (f.key) {
      case "title_keys":
        return t("Нужен, если распаковщик запросит ключ игры.");
      case "cover":
        return t(
          "Картинка для ярлыка Steam. По умолчанию обложка создаётся автоматически.",
        );
      case "firmware":
        return t("Папка прошивки Switch для системных шрифтов.");
      case "update":
        return t("Обновление игры из отдельного файла.");
      default:
        return "";
    }
  };
  const openFileActions = (f: Field) => {
    lastFocus[view] = fileLabel(f);
    setEditFile(f.key);
    go("fileActions");
  };
  const chooseField = (f: Field) => (
    <div key={f.key}>
      <Row
        label={fileLabel(f)}
        detail={
          g?.id === "botw" && f.key === "patch" && !cfg.patch
            ? t("Добавьте, если дамп ещё не обновлён до 1.9.0")
            : g && inputHints[g.id]?.[f.key]
              ? [
                  cfg[f.key]?.split("/").filter(Boolean).pop(),
                  t(inputHints[g.id][f.key]),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : g?.id === "botw" && f.key === "dir"
                ? [
                    cfg.dir?.split("/").filter(Boolean).pop(),
                    t(
                      "Нужен дамп версии для Nintendo Switch с обновлением 1.9.0. В выбранной папке должны лежать папки exefs и romfs.",
                    ),
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : cfg[f.key]
                  ? cfg[f.key].split("/").pop()
                  : g && requiredField(g, f, cfg, source)
                    ? t("Выбрать · обязательно")
                    : optionalHint(f) || t("Выбрать по желанию")
        }
        onClick={() =>
          cfg[f.key] && (f.optional || g?.installed)
            ? openFileActions(f)
            : pick(f)
        }
      />
    </div>
  );
  const fileStatus = (f: Field) =>
    cfg[f.key]
      ? t(
          inherits(f.key)
            ? "✓ Выбран в настройках {0} · {1}"
            : "✓ Выбран для этой игры · {1}",
          consoles[platform!],
          cfg[f.key].split("/").filter(Boolean).pop() || cfg[f.key],
        )
      : g && requiredField(g, f, cfg, source)
        ? t("Не выбран · нажмите, чтобы продолжить")
        : optionalHint(f) || t("Не выбран · можно пропустить");
  const renderFile = (f: Field) =>
    consoleFor(f.key) ? (
      <Row
        key={f.key}
        label={t(f.label)}
        detail={fileStatus(f)}
        disabled={busy}
        onClick={() => openFileActions(f)}
      />
    ) : (
      chooseField(f)
    );
  const assignFile = (key: string, value: string) => {
    C((c) => ({ ...c, [key]: value }));
    back();
  };
  const listRow = (x: Game) => (
    <Row
      key={x.id}
      cover={covers[x.id]}
      label={x.title}
      detail={
        x.installed
          ? description(x)
          : x.id === "botw"
            ? t("Switch 1.9.0 · NSP/XCI или папка")
            : x.id === "triforce"
              ? t("Switch 2 1.1.1 · NUP или папка")
              : x.fields
                .filter(
                  (f) =>
                    f.key !== "cover" &&
                    !Array.isArray(f.kind) &&
                    (!f.optional || ["archive", "dir"].includes(f.key)),
                )
                .map((f) => t(f.label))
                .join(" · ")
      }
      onClick={() => form(x)}
    />
  );
  const summary = (j: Job) =>
    [
      t(statuses[j.status]),
      j.old && j.new && j.old !== j.new
        ? short(norm(j.old)) + " → " + short(norm(j.new))
        : short(norm(j.new || j.old || "")),
      new Date(j.stamp.replace(" ", "T") + "Z").toLocaleString(language, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    ]
      .filter(Boolean)
      .join(" · ");
  const jobRow = (j: Job) => {
    const p = jobProgress(j);
    return (
      <Row
        key={j.num}
        cover={covers[j.game]}
        label={title(j.game)}
        detail={summary(j) + (p ? " · " + formatProgress(p) : "")}
        progress={p?.value}
        onClick={() => openJob(j)}
      />
    );
  };
  return (
    <div
      className="pw-panel"
      ref={navRoot}
      onFocusCapture={(e) => {
        if (view === "remove") return;
        const row = e.target.querySelector?.<HTMLElement>("[data-pw-label]");
        if (row?.dataset.pwLabel) lastFocus[view] = row.dataset.pwLabel;
      }}
    >
      <Focusable
        flow-children="column"
        onCancelButton={
          view === "home"
            ? undefined
            : (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!pickerOpen && performance.now() >= cancelGuardUntil)
                  back();
              }
        }
        onCancelActionDescription={view === "home" ? undefined : t("Назад")}
      >
        <style>{styles}</style>
        <header
          className={
            (view === "library" && installed.length) || view === "batch"
              ? "pw-nav pw-library-nav"
              : "pw-nav"
          }
          hidden={view === "home"}
          ref={header}
        >
          <h2 aria-label={titleMap[view]}>
            {view === "home" ? (
              titleMap[view]
            ) : (
              <DialogButton
                className="pw-back"
                onClick={back}
                aria-label={t(
                  "Назад в «{0}»",
                  titleMap[stack[stack.length - 2]],
                )}
                onOKActionDescription={t("Назад")}
              >
                <span
                  aria-hidden="true"
                  data-pw-label={"‹ " + titleMap[stack[stack.length - 2]]}
                >
                  ‹
                </span>
                <span className="pw-current">{titleMap[view]}</span>
              </DialogButton>
            )}
          </h2>
          {view === "library" && installed.length > 0 && (
            <DialogButton
              className="pw-library-select"
              onClick={() => go("libraryActions")}
            >
              {t("Действия…")}
            </DialogButton>
          )}
          {view === "batch" && (
            <DialogButton
              className="pw-library-select"
              disabled={!chosen.length || busy || active}
              onClick={() => {
                if (chosen.length && !busy && !active) go("batchReview");
              }}
            >
              {t("Далее · {0}", chosen.length)}
            </DialogButton>
          )}
        </header>
        <div className="pw-content">
          <PanelSection key={view}>
            {msg && <Info title={t("Сообщение")} detail={diagnostic(msg)} />}
            {view === "home" && (
              <>
                {currentJob && (() => {
                  const p = jobProgress(currentJob);
                  return (
                    <Row
                      primary
                      label={t("Сборка · {0}", title(currentJob.game))}
                      detail={p ? formatProgress(p) : t(statuses[currentJob.status])}
                      progress={p?.value}
                      onClick={() => openJob(currentJob)}
                    />
                  );
                })()}
                {!s.games.length ? (
                  <Info title={t("Загружаю библиотеку…")} />
                ) : updates.length ? (
                  <Row
                    primary={!active}
                    label={t("Обновления · {0}", updates.length)}
                    detail={updates
                      .map((x) => x.title)
                      .slice(0, 2)
                      .join(" · ")}
                    onClick={() => batch(true)}
                  />
                ) : (
                  installed.length > 0 &&
                  (!errors.length || unchecked.length > 0) && (
                    <Row
                      primary={!active}
                      label={
                        busy
                          ? t("Проверяю версии…")
                          : unchecked.length || active
                            ? t("Проверить обновления")
                            : t("Все игры актуальны")
                      }
                      detail={
                        unchecked.length || active ? undefined : t("Проверить снова")
                      }
                      disabled={busy}
                      onClick={() => doCheck(installed.map((x) => x.id))}
                    />
                  )
                )}
                {errors.length > 0 && (
                  <Row
                    label={t("Ошибки проверки · {0}", errors.length)}
                    detail={errors
                      .map((x) => x.title)
                      .slice(0, 2)
                      .join(" · ")}
                    onClick={() => go("errors")}
                  />
                )}
                {installed.length > 0 && (
                  <Row
                    label={t("Мои игры · {0}", installed.length)}
                    strip={Object.values(covers).slice(0, 3)}
                    onClick={() => go("library")}
                  />
                )}
                <Row
                  primary={!installed.length}
                  label={
                    installed.length
                      ? t("Установить игру")
                      : t("Установить первую игру")
                  }
                  onClick={() => go("catalog")}
                />
                <Row
                  label={t("Очередь и история")}
                  detail={
                    s.history[0]
                      ? title(s.history[0].game) +
                        " · " +
                        t(statuses[s.history[0].status])
                      : undefined
                  }
                  onClick={() => go("history")}
                />
              </>
            )}
            {view === "settings" && (
              <>
                <Info
                  title={t("Общие файлы консолей")}
                  detail={t("Выбери один раз для всех совместимых портов.")}
                />
                {(Object.keys(consoles) as ConsoleScreen[]).map((key) => (
                  <Row
                    key={key}
                    label={consoles[key]}
                    detail={
                      consoleFields[key].some((k) => shared[k])
                        ? t(
                            "Выбрано: {0}",
                            consoleFields[key]
                              .filter((k) => shared[k])
                              .map((k) =>
                                shared[k].split("/").filter(Boolean).pop(),
                              )
                              .join(", "),
                          )
                        : t("Файлы не выбраны")
                    }
                    onClick={() => go(key)}
                  />
                ))}
                <PanelSectionRow>
                  <DropdownItem
                    label={t("Язык интерфейса")}
                    selectedOption={language}
                    rgOptions={[
                      { data: "en", label: "English" },
                      { data: "ru", label: "Русский" },
                    ]}
                    onChange={(v) => {
                      Object.keys(lastFocus).forEach((k) => delete lastFocus[k]);
                      chooseLanguage(v.data);
                    }}
                  />
                </PanelSectionRow>
              </>
            )}
            {(view === "switchFiles" || view === "wiiFiles") && (
              <>
                {consoleFields[view].map((key) => {
                  const f = s.games
                    .flatMap((x) => x.fields)
                    .find((f) => f.key === key);
                  if (!f) return null;
                  const games = s.games.filter((x) =>
                    x.fields.some((field) => field.key === key),
                  );
                  return (
                    <div key={key}>
                      <Row
                        label={t(f.label)}
                        detail={
                          shared[key]
                            ? t("✓ Выбран · {0}", shared[key])
                            : t("Не выбран · нажмите для выбора")
                        }
                        disabled={busy}
                        onClick={() => pick(f, true)}
                      />
                      <div className="pw-body">
                        {games.map((x) => x.title).join(" · ")}
                      </div>
                      {shared[key] && (
                        <Row
                          label={t("Сбросить выбор")}
                          disabled={busy}
                          onClick={() => run(() => setConsoleFile(key, ""))}
                        />
                      )}
                    </div>
                  );
                })}
              </>
            )}
            {view === "library" && (
              <>
                {Object.entries(s.removedLinks || {}).map(([key, ids]) =>
                  <Row key={key} label={t("Удалить оставшийся ярлык Steam")} detail={title(key)}
                    onClick={() => run(() => removeLinks(key, ids))} />)}
                {sorted.map(listRow)}
                {!installed.length && (
                  <Row
                    label={t("Открыть каталог")}
                    onClick={() => go("catalog")}
                  />
                )}
              </>
            )}
            {view === "errors" && (
              <>
                {errors.length ? (
                  <Row
                    primary
                    label={t("Проверить снова")}
                    disabled={busy}
                    onClick={() => doCheck(errors.map((x) => x.id))}
                  />
                ) : (
                  <Info title={t("Ошибок проверки больше нет")} />
                )}
                {errors.map((x) => (
                  <Row
                    key={x.id}
                    label={x.title}
                    detail={diagnostic(x.error)}
                    onClick={() => form(x)}
                  />
                ))}
              </>
            )}
            {view === "catalog" && (
              <>
                {s.games
                  .filter((x) => !x.installed && x.supported)
                  .map(listRow)}
                {!s.games.some((x) => !x.installed && x.supported) && (
                  <Info
                    title={t("Все доступные порты установлены")}
                    detail={t("Параметры и пересборка доступны в «Мои игры».")}
                  />
                )}
              </>
            )}
            {view === "game" && g && (
              <>
                <Info
                  title={
                    gameJob
                      ? t(statuses[gameJob.status])
                      : g.error
                      ? t("Не удалось проверить версию")
                      : available(g)
                        ? t("Доступно обновление")
                        : t("Установлено")
                  }
                  detail={diagnostic(g.error) || description(g)}
                  tone={g.error ? "warn" : "good"}
                />
                {g.pending && (
                  <Row
                    primary
                    label={t("Завершить добавление в Steam")}
                    onClick={() => run(() => publish(id))}
                  />
                )}
                {available(g) && (
                  <Row
                    primary
                    label={t("Обновить до ") + short(norm(g.latest))}
                    disabled={active || busy}
                    onClick={() => submit([id], "update")}
                  />
                )}
                <Row
                  label={
                    busy
                      ? t("Проверяю…")
                      : !g.supported
                        ? t("Проверить релиз порта")
                        : t("Проверить версию")
                  }
                  disabled={busy}
                  onClick={() => doCheck([id])}
                />
                {g.notes && (
                  <Row
                    label={t("Что нового")}
                    detail={short(norm(g.latest))}
                    onClick={() => go("notes")}
                  />
                )}
                {g.supported && (
                  <>
                    <Row
                      label={t("Файлы и параметры")}
                      onClick={() => go("files")}
                    />
                    <Row
                      label={t("Пересобрать игру…")}
                      disabled={active || busy}
                      onClick={() => go("review")}
                    />
                    {g.menu_grip && <Row label={t("L4 · меню порта")}
                      detail={t(id === "sms" ? "Сначала поставьте игру на паузу, затем нажмите L4" : "Назначить открытие настроек порта на L4")}
                      disabled={active || busy} onClick={() => run(() => configureControls(id))} />}
                    <Row label={t("Импорт сохранений")} disabled={active || busy} onClick={() => openManagement("saves")} />
                    <Row label={t("Удалить игру…")} disabled={active || busy} onClick={() => openManagement("remove")} />
                  </>
                )}
                <div className="pw-body">{g.repo.replace("https://", "")}</div>
              </>
            )}
            {view === "saves" && g && (
              <>
                <Info title={g.title} detail={t("Выберите сохранение в формате порта или папку с содержимым каталога сохранений. Перед импортом закройте игру.")} />
                {manage.saves.length > 1 && (
                  <PanelSectionRow>
                    <DropdownItem label={t("Куда импортировать")} selectedOption={destination}
                      rgOptions={manage.saves.map(path => ({data: path, label: path.split("/").slice(-2).join("/")}))}
                      onChange={choice => setDestination(choice.data)} />
                  </PanelSectionRow>
                )}
                <Row label={t("Каталог сохранений")} detail={destination} onClick={() =>
                  pick({key: "destination", label: "Каталог сохранений", kind: "folder", optional: false}, false,
                    path => {
                      if (manage.saves.some(root => path === root || path.startsWith(root + "/"))) setDestination(path);
                      else T(t("Выберите подпапку каталога сохранений игры"));
                    }, destination)} />
                {["file", "folder"].map(kind => {
                  const label = kind === "file" ? "Выбрать файл сохранения" : "Выбрать папку сохранений";
                  return <Row key={kind} label={t(label)} onClick={() => pick({key: "import", label, kind, optional: false}, false, setImportSource)} />;
                })}
                {importSource && <Info title={t("Источник")} detail={importSource} />}
                <Row primary label={t("Импортировать")} disabled={!importSource || !destination || active || busy}
                  detail={t("Совпадающие файлы будут заменены. Резервные копии хранятся в ~/.local/share/port-workshop/save-backups.")}
                  onClick={() => run(async () => {
                    await manageFiles(id, "import", destination, importSource);
                    back();
                  }, t("Сохранения импортированы"))} />
              </>
            )}
            {view === "remove" && g && (
              <>
                <Info title={g.title} detail={t("Закройте игру. Указанные пути вместе с содержимым переместятся в корзину. Ярлык будет удалён из Steam.")} />
                {manage.files.map(path => <div key={path} className="pw-body">{path}</div>)}
                <Info title={t("Сохранения")} detail={t("Копия сохранений из удаляемой папки останется в ~/.local/share/port-workshop/save-backups.")} />
                <Row label={t("Отмена")} onClick={back} />
                <Row label={t("Переместить в корзину")} disabled={active || busy || !manage.files.length}
                  onClick={() => run(async () => {
                    const apps = getSteamApps();
                    if (typeof apps.RemoveShortcut !== "function") throw Error(t("Steam недоступен"));
                    const ids = await manageFiles(id, "remove", "", "") as number[];
                    setStack(["home", "library"]);
                    try {
                      await removeLinks(id, ids);
                    } catch (e) {
                      await refresh().catch(() => {});
                      throw e;
                    }
                  }, t("Игра удалена"))} />
              </>
            )}
            {view === "notes" && g && (
              <>
                <Info title={g.title} detail={g.latest} />
                <Focusable
                  tabIndex={0}
                  onActivate={() => {}}
                  style={{ maxHeight: "55vh", overflowY: "auto" }}
                >
                  <div className="pw-body">{g.notes}</div>
                </Focusable>
              </>
            )}
            {view === "fileActions" && selectedFile && g && (
              <>
                <Info
                  title={g.title}
                  detail={
                    consoleFor(selectedFile.key)
                      ? fileStatus(selectedFile)
                      : cfg[selectedFile.key]
                  }
                />
                <Row
                  label={
                    consoleFor(selectedFile.key)
                      ? t("Выбрать для этой игры")
                      : t("Заменить")
                  }
                  disabled={busy}
                  onClick={() => pick(selectedFile)}
                />
                {consoleFor(selectedFile.key) && (
                  <Row
                    label={t(
                      shared[selectedFile.key]
                        ? "Заменить для всех игр {0}"
                        : "Выбрать для всех игр {0}",
                      consoles[platform!],
                    )}
                    detail={t("Для игр, использующих общий файл")}
                    disabled={busy}
                    onClick={() => pick(selectedFile, true)}
                  />
                )}
                {consoleFor(selectedFile.key) &&
                  !inherits(selectedFile.key) &&
                  shared[selectedFile.key] && (
                    <Row
                      label={t("Использовать общий файл")}
                      disabled={busy}
                      onClick={() => assignFile(selectedFile.key, "@console")}
                    />
                  )}
                {cfg[selectedFile.key] &&
                  !requiredField(g, selectedFile, cfg, source) &&
                  (selectedFile.optional || g.installed) && (
                    <Row
                      label={
                        consoleFor(selectedFile.key)
                          ? t("Пропустить для этой игры")
                          : t("Убрать файл")
                      }
                      disabled={busy}
                      onClick={() => assignFile(selectedFile.key, "")}
                    />
                  )}
              </>
            )}
            {view === "optionalFiles" && g && (
              <>
                {additional.map(renderFile)}
                {g.id === "botw" && source === "dir" && (
                  <div className="pw-body">
                    {t(
                      "Если есть DLC, поместите папки aoc1 и aoc2 рядом с exefs и romfs.",
                    )}
                  </div>
                )}
              </>
            )}
            {["files", "options", "review"].includes(view) && g && (
              <>
                <Info
                  title={g.title}
                  detail={
                    view === "review" && g.installed
                      ? t("Пересборка установленной игры")
                      : g.installed
                        ? t("Настройки установленной игры")
                        : t(
                            "Шаг {0} из {1}",
                            steps.indexOf(view) + 1,
                            steps.length,
                          )
                  }
                />
                {!g.installed && (
                  <div className="pw-steps" aria-hidden="true">
                    {steps.map((x, i) => (
                      <i
                        key={x}
                        className={i <= steps.indexOf(view) ? "on" : ""}
                      />
                    ))}
                  </div>
                )}
                {view === "files" && (
                  <>
                    {g.id === "botw" && (
                      <PanelSectionRow>
                        <DropdownItem
                          label={t("Источник")}
                          selectedOption={source}
                          rgOptions={[
                            { data: "base", label: t("Файл игры NSP/XCI") },
                            { data: "dir", label: t("Папка с дампом игры") },
                          ]}
                          onChange={(v) => {
                            setSource(v.data);
                            setEditFile("");
                          }}
                        />
                      </PanelSectionRow>
                    )}
                    {g.id === "wind" && (
                      <PanelSectionRow>
                        <DropdownItem
                          label={t("Источник")}
                          selectedOption={source}
                          rgOptions={[
                            { data: "dir", label: t("Подготовленная папка") },
                            { data: "archive", label: t("Архив или образ") },
                          ]}
                          onChange={(v) => {
                            if (v.data === source) return;
                            setSource(v.data);
                          }}
                        />
                      </PanelSectionRow>
                    )}
                    {g.id === "triforce" && (
                      <PanelSectionRow>
                        <DropdownItem
                          label={t("Источник")}
                          selectedOption={source}
                          rgOptions={[
                            { data: "nup", label: t("Файл игры NUP") },
                            { data: "dir", label: t("Папка с дампом игры") },
                          ]}
                          onChange={(v) => {
                            if (v.data === source) return;
                            setSource(v.data);
                            setEditFile("");
                          }}
                        />
                      </PanelSectionRow>
                    )}
                    {fieldRows.filter((f) => !isAdditional(f)).map(renderFile)}
                    {additional.length > 0 && (
                      <Row
                        label={t("Дополнительные файлы")}
                        detail={additional.map((f) => t(f.label)).join(" · ")}
                        onClick={() => {
                          setEditFile("");
                          go("optionalFiles");
                        }}
                      />
                    )}
                    {!(g.id === "botw" && missing.length > 0) && (
                      <Row
                        primary
                        label={
                          missing.length
                            ? t("Выбрать: {0}", t(missing[0].label))
                            : shortWizard
                              ? t("Далее · проверить сборку")
                              : t("Далее · параметры")
                        }
                        detail={
                          missing.length
                            ? t("Осталось выбрать: ") +
                              missing.map((f) => t(f.label)).join(", ")
                            : undefined
                        }
                        disabled={busy}
                        onClick={() =>
                          missing.length
                            ? pick(missing[0], !!consoleFor(missing[0].key))
                            : go(shortWizard ? "review" : "options")
                        }
                      />
                    )}
                  </>
                )}
                {view === "options" && (
                  <>
                    {g.fields.map((f) =>
                      Array.isArray(f.kind) ? (
                        <PanelSectionRow key={f.key}>
                          <DropdownItem
                            label={t(f.label)}
                            selectedOption={cfg[f.key] || f.kind[0]}
                            rgOptions={f.kind.map((v) => ({
                              data: v,
                              label: t(v),
                            }))}
                            onChange={(v) =>
                              C((c) => ({ ...c, [f.key]: v.data }))
                            }
                          />
                        </PanelSectionRow>
                      ) : null,
                    )}
                    {g.fields.filter((f) => f.key === "cover").map(chooseField)}
                    {g.installed ? (
                      <Row
                        primary
                        label={t("Сохранить параметры")}
                        disabled={busy || active}
                        onClick={() =>
                          run(async () => {
                            await save(id, submitted);
                            setStack((st) => {
                              const idx = st.lastIndexOf("game");
                              return idx >= 0 ? st.slice(0, idx + 1) : ["home"];
                            });
                          }, t("Параметры сохранены"))
                        }
                      />
                    ) : (
                      <Row
                        primary
                        label={t("Далее · проверить сборку")}
                        onClick={() => go("review")}
                      />
                    )}
                  </>
                )}
                {view === "review" && (
                  <>
                    {g.fields
                      .filter((f) => config[f.key] || Array.isArray(f.kind))
                      .map((f) =>
                        Array.isArray(f.kind) ? (
                          <div className="pw-body" key={f.key}>
                            <b>{t(f.label)}</b>
                            <br />
                            {t(config[f.key] || f.kind[0])}
                          </div>
                        ) : (
                          <Row
                            key={f.key}
                            label={t(f.label)}
                            detail={
                              expandedPath === f.key
                                ? config[f.key]
                                : config[f.key]
                                    .split("/")
                                    .filter(Boolean)
                                    .slice(-2)
                                    .join("/")
                            }
                            onClick={() =>
                              setExpandedPath(
                                expandedPath === f.key ? "" : f.key,
                              )
                            }
                          />
                        ),
                      )}
                    {!g.installed && !cfg.cover && (
                      <div className="pw-body">
                        {t(
                          "После сборки в Steam появится ярлык с обложкой по названию игры.",
                        )}
                      </div>
                    )}
                    <Row
                      primary
                      label={
                        g.installed
                          ? t("Запустить пересборку")
                          : t("Собрать и добавить в Steam")
                      }
                      disabled={busy || active}
                      detail={active ? t("Дождись текущей очереди") : undefined}
                      onClick={() =>
                        submit([id], g.installed ? "rebuild" : "install", {
                          [id]: submitted,
                        })
                      }
                    />
                  </>
                )}
              </>
            )}
            {view === "libraryActions" && (
              <>
                <Row
                  label={t("Обновить")}
                  detail={
                    updates.length
                      ? t("Доступно обновлений: {0}", updates.length)
                      : t("Проверить версии установленных игр")
                  }
                  onClick={() => batch(true)}
                />
                <Row
                  label={t("Пересобрать")}
                  detail={t("Заново собрать выбранные игры")}
                  onClick={() => batch(false)}
                />
              </>
            )}
            {view === "batch" && (
              <>
                {candidates.map((game) => (
                  <Row
                    key={game.id}
                    label={game.title}
                    detail={
                      (selected.includes(game.id)
                        ? t("☑ Выбрана")
                        : t("☐ Выбрать")) +
                      " · " +
                      description(game)
                    }
                    cover={covers[game.id]}
                    onClick={() =>
                      M((previous) =>
                        previous.includes(game.id)
                          ? previous.filter((key) => key !== game.id)
                          : [...previous, game.id],
                      )
                    }
                  />
                ))}
                {batchMode === "update" && !candidates.length && (
                  <Info
                    title={
                      errors.length || unchecked.length
                        ? t("Есть непроверенные версии")
                        : t("Нет доступных обновлений")
                    }
                  />
                )}
                {batchMode === "update" && (
                  <Row
                    label={
                      busy ? t("Проверяю версии…") : t("Проверить обновления")
                    }
                    disabled={busy}
                    onClick={() => doCheck(installed.map((x) => x.id))}
                  />
                )}
                {active && (
                  <Row
                    label={t("Очередь занята")}
                    detail={t("Очередь и история")}
                    onClick={() => go("history")}
                  />
                )}
              </>
            )}
            {view === "batchReview" && (
              <>
                <Info
                  title={
                    batchMode === "rebuild"
                      ? t("Выбрано для пересборки: {0}", chosen.length)
                      : t("Выбрано для обновления: {0}", chosen.length)
                  }
                  detail={chosen.map(title).join(" · ")}
                />
                <Row
                  primary
                  label={
                    batchMode === "rebuild"
                      ? t("Запустить пересборку")
                      : t("Запустить обновление")
                  }
                  disabled={!chosen.length || busy || active}
                  onClick={() => submit(chosen, batchMode)}
                />
              </>
            )}
            {view === "history" && (
              <>
                {!s.history.length && (
                  <Info
                    title={t("Очередь пуста")}
                    detail={t(
                      "Здесь появятся установки, обновления и пересборки через плагин.",
                    )}
                  />
                )}
                {jobs.length > 0 && <strong>{t("Сейчас")}</strong>}
                {jobs.map(jobRow)}
                {s.history.length > jobs.length && (
                  <strong>{t("Завершено")}</strong>
                )}
                {s.history
                  .filter((j) => !jobs.includes(j))
                  .slice(0, allHistory ? 100 : 5)
                  .map(jobRow)}
                {!allHistory && s.history.length - jobs.length > 5 && (
                  <Row
                    label={t("Показать предыдущие сборки")}
                    onClick={() => setAllHistory(true)}
                  />
                )}
              </>
            )}
            {view === "job" && job && (
              <>
                <Info
                  title={title(job.game)}
                  detail={t(actions[job.action]) + " · " + summary(job)}
                  tone={job.status === "error" ? "warn" : "good"}
                />
                {job.status === "error" && s.games.some((game) => game.id === job.game) && (
                  <Row
                    label={t("Проверить параметры игры")}
                    onClick={() => {
                      const x = s.games.find((x) => x.id === job.game);
                      if (x) form(x);
                    }}
                  />
                )}
                {job.note && (
                  <div className="pw-body">
                    {job.status === "error" || job.status === "current"
                      ? diagnostic(job.note)
                      : job.note}
                  </div>
                )}
                {progress && (
                  <div className="pw-body">
                    <strong>{formatProgress(progress)}</strong>
                    <progress
                      aria-label={t(progress.label)}
                      style={{ width: "100%", accentColor: "#65d4e9" }}
                      value={progress.value}
                      max={100}
                    />
                  </div>
                )}
                <Row
                  label={showLog ? t("Скрыть журнал") : t("Журнал сборщика")}
                  onClick={() => setShowLog(!showLog)}
                />
                {showLog && (
                  <Focusable
                    tabIndex={0}
                    onActivate={() => {}}
                    style={{ maxHeight: "48vh", overflowY: "auto" }}
                  >
                    <div className="pw-body">
                      {details ||
                        (job.status === "queued"
                          ? t("Ожидает своей очереди")
                          : t("Пока нет вывода"))}
                    </div>
                  </Focusable>
                )}
              </>
            )}
          </PanelSection>
        </div>
      </Focusable>
    </div>
  );
}
function WorkshopIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      style={{ flexShrink: 0 }}
      aria-hidden="true"
    >
      <path fillRule="evenodd" d="M5 2h13l3 3v15a2 2 0 0 1-2 2h-2v-3h-2v3h-2v-3h-2v3H9v-3H7v3H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z M16.4 5.3a4.2 4.2 0 0 0-5.7 5.1l-4.1 4.1a1.5 1.5 0 0 0 2.1 2.1l4.1-4.1a4.2 4.2 0 0 0 5.1-5.7l-2.7 2.7-1.6-.4-.4-1.6Z" />
    </svg>
  );
}
function WorkshopTitle() {
  useSyncExternalStore(subscribeLanguage, getLanguage);
  const [stack, setStack] = panel.stack.useValue();
  const home = stack[stack.length - 1] === "home";
  return (
    <div
      id="pw-host-title"
      style={{
        paddingBottom: 6,
        flex: 1,
        minWidth: 0,
        display: "flex",
        alignItems: "center",
        gap: 5,
      }}
    >
      <WorkshopIcon />
      <span
        style={{
          flex: 1,
          whiteSpace: "nowrap",
          fontSize: 18,
          lineHeight: "24px",
        }}
      >
        Port Workshop
      </span>
      {home && (
        <DialogButton
          className="pw-settings"
          aria-label={t("Настройки")}
          onOKActionDescription={t("Настройки")}
          onClick={() =>
            setStack((st) =>
              st[st.length - 1] === "home" ? [...st, "settings"] : st,
            )
          }
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d="m9.5 3 .6-1h3.8l.6 2 2 .9 2-.5 1.9 3.3-1.4 1.5.2 2.3 1.4 1.5-1.9 3.3-2-.5-2 1-.7 2.2h-3.8l-.6-2.2-2-1-2 .5-1.9-3.3 1.4-1.5v-2.3L3.7 8.7l1.9-3.3 2 .5 2-.9z"
              transform="translate(0 1)"
            />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </DialogButton>
      )}
    </div>
  );
}
export default definePlugin(() => ({
  name: "Port Workshop",
  titleView: <WorkshopTitle />,
  icon: <WorkshopIcon />,
  content: <Panel />,
}));
