import { chooseLanguage, diagnostic, getLanguage, t } from "./locale";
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
};
type Snapshot = { games: Game[]; history: Job[] };
const artwork = callable<[string[]], Record<string, string>>("artwork");
const snapshot = callable<[], Snapshot>("snapshot");
const check = callable<[string[]], boolean>("check");
const enqueue = callable<[string[], string, Record<string, Config>], boolean>(
  "enqueue",
);
const save = callable<[string, Config], boolean>("save_config");
const tail = callable<[number], string>("log_tail");
const recover = callable<[], boolean>("recover");
type Link = {
  title: string;
  exe: string;
  ids: number[];
  cover: string;
  needs_cover: boolean;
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
  | "home"
  | "library"
  | "catalog"
  | "game"
  | "files"
  | "options"
  | "review"
  | "batchReview"
  | "batch"
  | "history"
  | "job"
  | "notes";
function Row({
  label,
  detail,
  onClick,
  disabled = false,
  primary = false,
  cover,
  strip,
}: {
  label: string;
  detail?: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  cover?: string;
  strip?: string[];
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
function available(g: Game) {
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
function description(g: Game) {
  return g.error
    ? t("Ошибка проверки")
    : !g.supported
      ? t("Нет сборки для SteamOS")
      : !g.installed
        ? t("Можно установить")
        : available(g)
          ? short(norm(g.installed)) + " → " + short(norm(g.latest))
          : short(norm(g.installed)) +
            (g.latest ? t(" · актуально") : t(" · ещё не проверено"));
}
function requiredField(g: Game, f: Field, c: Config, source: string) {
  if (g.installed) return false;
  if (g.id === "wind") {
    if (f.key === "dir" || f.key === "archive") return f.key === source;
    if (["common_key", "disc_key"].includes(f.key))
      return source === "archive" && /\.(wux|wud)$/i.test(c.archive || "");
  }
  return !f.optional && !Array.isArray(f.kind);
}
function logProgress(log: string) {
  for (const line of log.trim().split("\n").reverse()) {
    try {
      const e = JSON.parse(line);
      if (e.event === "progress" && typeof e.percent === "number")
        return {
          value: Math.max(0, Math.min(100, e.percent)),
          label:
            (
              {
                copy: t("Копирование"),
                build: t("Сборка"),
                shaders: t("Шейдеры"),
              } as Record<string, string>
            )[e.stage] || t("Подготовка"),
        };
      if (e.type === "progress" && e.total > 0 && typeof e.done === "number")
        return {
          value: Math.min(100, Math.floor((100 * e.done) / e.total)),
          label:
            (
              {
                compile: t("Компиляция"),
                prepare: t("Подготовка"),
                lift: t("Перевод кода"),
              } as Record<string, string>
            )[e.step] ||
            e.step ||
            t("Текущий этап"),
        };
    } catch {
      /* Plain-text installer output. */
    }
    const match = line.match(/^progress (0(?:\.\d+)?|1(?:\.0+)?) (.+)$/);
    if (match)
      return { value: Math.round(Number(match[1]) * 100), label: match[2] };
  }
  return null;
}
const styles = `
.pw-nav{position:sticky;top:0;z-index:1;background:#19232e;padding:2px 10px}
.pw-nav h2{font-size:15px;line-height:20px;margin:0;white-space:nowrap}
.pw-nav .pw-back{display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:0;height:30px;box-sizing:border-box;margin:0;padding:0 8px;text-align:left;font:inherit;color:inherit}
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
`;
function capsule(title: string) {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 900;
  const g = c.getContext("2d")!;
  g.fillStyle = "#182738";
  g.fillRect(0, 0, 600, 900);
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
async function publish(k: string) {
  const data = await shortcut(k);
  if (!data) return;
  const apps = (window as any).SteamClient.Apps;
  if (data.ids.length > 1)
    throw Error(t("Найдено несколько ярлыков. Выбери один аккаунт Steam."));
  let id = data.ids[0];
  if (!id) {
    id = await apps.AddShortcut(data.title, data.exe, "", "");
    if (!id) throw Error(t("Steam не создал ярлык"));
    await linked(k, id, false);
  }
  apps.SetShortcutExe(id, '"' + data.exe + '"');
  apps.SetShortcutStartDir(
    id,
    '"' + data.exe.slice(0, data.exe.lastIndexOf("/")) + '"',
  );
  if (data.needs_cover || data.cover) {
    let img = data.cover || capsule(data.title);
    await apps.SetCustomArtworkForApp(
      id,
      img,
      img.startsWith("/9j/") ? "jpg" : "png",
      0,
    );
  }
  await linked(k, id, true);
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
const panel = {
  s: sessionValue<Snapshot>({ games: [], history: [] }),
  stack: sessionValue<Screen[]>(["home"]),
  id: sessionValue(""),
  cfg: sessionValue<Config>({}),
  selected: sessionValue<string[]>([]),
  msg: sessionValue(""),
  busy: sessionValue(false),
  details: sessionValue(""),
  batchMode: sessionValue<"update" | "rebuild">("update"),
  source: sessionValue("dir"),
  extra: sessionValue(false),
  jobNum: sessionValue(0),
  allHistory: sessionValue(false),
  showLog: sessionValue(false),
};
function Panel() {
  const [language, setLanguage] = useState(getLanguage);
  const [s, S] = panel.s.useValue();
  const [stack, setStack] = panel.stack.useValue();
  const [id, I] = panel.id.useValue();
  const [cfg, C] = panel.cfg.useValue();
  const [selected, M] = panel.selected.useValue();
  const [msg, T] = panel.msg.useValue();
  const [busy, B] = panel.busy.useValue();
  const [details, D] = panel.details.useValue();
  const [batchMode, setBatchMode] = panel.batchMode.useValue();
  const [source, setSource] = panel.source.useValue();
  const [extra, setExtra] = panel.extra.useValue();
  const [jobNum, setJobNum] = panel.jobNum.useValue();
  const [allHistory, setAllHistory] = panel.allHistory.useValue();
  const [showLog, setShowLog] = panel.showLog.useValue();
  const view = stack[stack.length - 1];
  const go = (v: Screen) => {
    setStack((st) => [...st, v]);
    T("");
  };
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const host =
      bar.ownerDocument.getElementById("pw-host-title")?.parentElement;
    const measure = () => {
      const top =
        host && getComputedStyle(host).position === "sticky"
          ? host.getBoundingClientRect().height
          : 0;
      bar.style.top = top + "px";
      navRoot.current?.style.setProperty(
        "--pw-nav-height",
        top + bar.offsetHeight + 6 + "px",
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    if (host) observer.observe(host);
    return () => observer.disconnect();
  }, []);
  const navRoot = useRef<HTMLDivElement>(null);

  const previousScreen = useRef<Screen | null>(null);
  useEffect(() => {
    if (previousScreen.current === view || pickerOpen) return;
    previousScreen.current = view;
    const nodes = Array.from(
      navRoot.current?.querySelectorAll<HTMLElement>("[data-pw-label]") || [],
    );
    const enabled = nodes.filter(
      (el) => !el.closest('button:disabled,[aria-disabled="true"]'),
    );
    const row =
      enabled.find((el) => el.dataset.pwLabel === lastFocus[view]) ||
      enabled.find((el) => !el.dataset.pwLabel?.startsWith("‹")) ||
      enabled[0];
    row?.closest<HTMLElement>('button,[role="button"],[tabindex]')?.focus();
  }, [view]);
  const back = () => {
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    T("");
  };
  const publishing = useRef(false),
    alive = useRef(true);
  const refresh = useCallback(async () => {
    const next = await snapshot();
    if (alive.current)
      S({ ...next, games: next.games.filter((game) => game.supported) });
    return next;
  }, []);
  useEffect(() => {
    alive.current = true;
    let timer: any;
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
      .then(tick)
      .catch((e) => T(String(e)));
    return () => {
      alive.current = false;
      clearTimeout(timer);
    };
  }, [refresh]);
  const run = async (fn: () => Promise<any>, message = "") => {
    if (panel.busy.read()) return;
    B(true);
    T("");
    try {
      await fn();
      await refresh();
      T(message);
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
  const attempted = useRef("");
  useEffect(() => {
    if (!pending) {
      attempted.current = "";
      return;
    }
    if (publishing.current || attempted.current === pending) return;
    attempted.current = pending;
    publishing.current = true;
    (async () => {
      try {
        for (const key of pending.split(",")) await publish(key);
        await refresh();
      } catch (e) {
        T(t("Ярлык: ") + String(e));
      } finally {
        publishing.current = false;
      }
    })();
  }, [pending, refresh]);
  const g = s.games.find((x) => x.id === id);
  const installed = s.games.filter((x) => x.installed);
  const active = s.history.some((j) =>
    ["queued", "running"].includes(j.status),
  );

  const [covers, setCovers] = useState<Record<string, string>>({});
  const installedKeys = installed.map((x) => x.id).join(",");
  useEffect(() => {
    let stale = false;
    if (installedKeys)
      void artwork(installedKeys.split(","))
        .then((data) => {
          if (!stale) setCovers(data);
        })
        .catch(() => {});
    return () => {
      stale = true;
    };
  }, [installedKeys]);
  const updates = installed.filter(available),
    errors = installed.filter((x) => x.error);
  const unchecked = installed.filter((x) => !x.latest && !x.error);
  const jobs = s.history.filter(
    (x) => x.status === "queued" || x.status === "running",
  );
  const job = s.history.find((x) => x.num === jobNum);
  const form = (x: Game) => {
    draftGeneration++;
    I(x.id);
    C({ ...x.config });
    setExtra(false);
    setSource(x.config.archive ? "archive" : "dir");
    go(x.installed || !x.supported ? "game" : "files");
  };
  const batch = (preselectUpdates: boolean) => {
    M(preselectUpdates ? updates.map((game) => game.id) : []);
    go("batch");
  };
  const reviewBatch = (mode: "update" | "rebuild") => {
    setBatchMode(mode);
    go("batchReview");
  };
  const openJob = (j: Job) => {
    setJobNum(j.num);
    setShowLog(j.status === "error");
    D("");
    go("job");
  };
  useEffect(() => {
    if (view !== "job" || !jobNum) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout>;
    async function fetchLog() {
      try {
        const text = await tail(jobNum);
        if (!dead) D(text);
      } catch (e) {
        if (!dead) D(String(e));
      } finally {
        if (!dead && job?.status === "running")
          timer = setTimeout(fetchLog, 2500);
      }
    }
    void fetchLog();
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [view, jobNum, job?.status]);
  const pick = async (f: Field) => {
    if (pickerOpen) return;
    pickerOpen = true;
    const generation = draftGeneration;
    const route = panel.stack.read();
    const panelDocument = navRoot.current?.ownerDocument;
    lastFocus[view] = t(f.label);
    const stillHere = () =>
      generation === draftGeneration && route === panel.stack.read();
    try {
      const path = cfg[f.key] || "";
      const p = await openFilePicker(
        f.kind === "folder" ? 1 : 0,
        path.includes("/")
          ? path.slice(0, path.lastIndexOf("/")) || "/"
          : "/home/deck",
        true,
        true,
        undefined,
        undefined,
        true,
        true,
      );
      const chosen = p?.realpath || p?.path;
      if (chosen && stillHere()) C((c) => ({ ...c, [f.key]: chosen }));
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
        ).find((el) => el.dataset.pwLabel === t(f.label));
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
  const doCheck = (ids: string[]) => run(() => check(ids));
  const progress = job?.status === "running" ? logProgress(details) : null;
  const title = (key: string) =>
    s.games.find((x) => x.id === key)?.title || key;
  const titleMap: Record<Screen, string> = {
    home: "Port Workshop",
    library: t("Мои игры"),
    catalog: t("Новая игра"),
    game: g?.title || t("Игра"),
    files: t("Файлы игры"),
    options: t("Параметры"),
    review: t("Перед сборкой"),
    batch: t("Выбор игр"),
    batchReview:
      batchMode === "update" ? t("Обновление игр") : t("Пересборка игр"),
    history: t("Сборки"),
    job: t("Подробности сборки"),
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
        (g.id !== "wind" ||
          !(["dir", "archive"].includes(f.key) && f.key !== source)) &&
        (g.id !== "wind" ||
          !["disc_key", "common_key"].includes(f.key) ||
          (source === "archive" && /\.(wud|wux)$/i.test(cfg.archive || ""))),
    ) || [];
  const missing = g
    ? fieldRows.filter((f) => requiredField(g, f, cfg, source) && !cfg[f.key])
    : [];
  const chooseField = (f: Field) => (
    <div key={f.key}>
      <Row
        label={t(f.label)}
        detail={
          cfg[f.key]
            ? cfg[f.key].split("/").pop()
            : g && requiredField(g, f, cfg, source)
              ? t("Выбрать · обязательно")
              : t("Выбрать по желанию")
        }
        onClick={() => pick(f)}
      />
      {cfg[f.key] && (f.optional || g?.installed) && (
        <Row
          label={t("Убрать файл")}
          onClick={() => C((c) => ({ ...c, [f.key]: "" }))}
        />
      )}
    </div>
  );
  const listRow = (x: Game) => (
    <Row
      key={x.id}
      cover={covers[x.id]}
      label={x.title}
      detail={description(x)}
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
  const jobRow = (j: Job) => (
    <Row
      key={j.num}
      cover={covers[j.game]}
      label={title(j.game)}
      detail={summary(j)}
      onClick={() => openJob(j)}
    />
  );
  return (
    <div
      className="pw-panel"
      ref={navRoot}
      onFocusCapture={(e) => {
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
        <header className="pw-nav" ref={header}>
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
        </header>
        <PanelSection key={view}>
          {msg && <Info title={t("Сообщение")} detail={diagnostic(msg)} />}
          {view === "home" && (
            <>
              <Info
                title={
                  !s.games.length
                    ? t("Загружаю библиотеку…")
                    : updates.length
                      ? t("Есть обновления")
                      : errors.length
                        ? t("Не все игры проверены")
                        : unchecked.length
                          ? t("Нужна проверка версий")
                          : installed.length
                            ? t("Все игры актуальны")
                            : t("Библиотека пуста")
                }
                detail={
                  s.games.length
                    ? [
                        t("Установлено: {0}", installed.length),
                        updates.length
                          ? t("обновлений: {0}", updates.length)
                          : "",
                        errors.length ? t("ошибок: {0}", errors.length) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : undefined
                }
                tone={errors.length ? "warn" : "good"}
              />
              {updates.length > 0 && (
                <Row
                  primary
                  label={t("Выбрать обновления · {0}", updates.length)}
                  onClick={() => batch(true)}
                />
              )}
              <Row
                primary={!updates.length}
                label={busy ? t("Проверяю версии…") : t("Проверить обновления")}
                disabled={busy || !installed.length}
                onClick={() => doCheck(installed.map((x) => x.id))}
              />
              {errors.length > 0 && (
                <Row
                  label={t("Посмотреть ошибки")}
                  detail={errors
                    .map((x) => x.title)
                    .slice(0, 2)
                    .join(", ")}
                  onClick={() => go("library")}
                />
              )}
              <Row
                label={t("Мои игры")}
                strip={Object.values(covers).slice(0, 3)}
                onClick={() => go("library")}
              />
              <Row
                label={t("Новая игра")}
                detail={t("Выбрать порт и файлы для установки")}
                onClick={() => go("catalog")}
              />
              <Row
                label={t("Сборки")}
                detail={
                  jobs.length
                    ? t(
                        "В работе: {0} · {1}",
                        jobs.length,
                        title(
                          (jobs.find((j) => j.status === "running") || jobs[0])
                            .game,
                        ),
                      )
                    : s.history.length
                      ? t("Последняя: ") +
                        title(s.history[0].game) +
                        " · " +
                        t(statuses[s.history[0].status])
                      : t("Очередь и история")
                }
                onClick={() => go("history")}
              />
              <DropdownItem
                label={t("Язык интерфейса")}
                selectedOption={language}
                rgOptions={[
                  { data: "en", label: "English" },
                  { data: "ru", label: "Русский" },
                ]}
                onChange={(v) => {
                  chooseLanguage(v.data);
                  setLanguage(v.data);
                }}
              />
            </>
          )}
          {view === "library" && (
            <>
              {installed.length > 0 && (
                <Row
                  label={t("Выбрать несколько игр")}
                  onClick={() => batch(false)}
                />
              )}
              {sorted.map(listRow)}
              {!installed.length && (
                <Row
                  label={t("Открыть каталог")}
                  onClick={() => go("catalog")}
                />
              )}
            </>
          )}
          {view === "catalog" && (
            <>
              {s.games.filter((x) => !x.installed && x.supported).map(listRow)}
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
                  g.error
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
                </>
              )}
              <div className="pw-body">{g.repo.replace("https://", "")}</div>
            </>
          )}
          {view === "notes" && g && <div className="pw-body">{g.notes}</div>}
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
                          "Шаг {0} из 3",
                          view === "files" ? 1 : view === "options" ? 2 : 3,
                        )
                }
              />
              {!g.installed && (
                <div className="pw-steps" aria-hidden="true">
                  {["files", "options", "review"].map((x, i) => (
                    <i
                      key={x}
                      className={
                        i <= ["files", "options", "review"].indexOf(view)
                          ? "on"
                          : ""
                      }
                    />
                  ))}
                </div>
              )}
              {view === "files" && (
                <>
                  {g.id === "wind" && (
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
                        C((c) => ({
                          ...c,
                          dir: "",
                          archive: "",
                          common_key: "",
                          disc_key: "",
                        }));
                      }}
                    />
                  )}
                  {g.id === "botw" && (
                    <div className="pw-body">
                      {t(
                        "Savage Wind · Nintendo Switch 1.9.0. Выбери папку с exefs и romfs, в которую уже применено обновление игры. DLC можно положить рядом в aoc1 и aoc2. До стабильного релиза используется номерная бета.",
                      )}
                    </div>
                  )}
                  {g.id === "sky" && (
                    <div className="pw-body">
                      {t(
                        "Подготовленная папка должна содержать exefs и romfs.bin либо каталог romfs.",
                      )}
                    </div>
                  )}
                  {fieldRows
                    .filter(
                      (f) =>
                        !f.optional ||
                        requiredField(g, f, cfg, source) ||
                        ["dir", "archive"].includes(f.key) ||
                        cfg[f.key] ||
                        extra,
                    )
                    .map(chooseField)}
                  {fieldRows.some(
                    (f) =>
                      f.optional &&
                      !requiredField(g, f, cfg, source) &&
                      !cfg[f.key] &&
                      !["dir", "archive"].includes(f.key),
                  ) && (
                    <Row
                      label={
                        extra
                          ? t("Скрыть дополнительные файлы")
                          : t("Дополнительные файлы")
                      }
                      onClick={() => setExtra(!extra)}
                    />
                  )}
                  <Row
                    primary
                    label={t("Далее · параметры")}
                    detail={
                      missing.length
                        ? t("Осталось выбрать: ") +
                          missing.map((f) => t(f.label)).join(", ")
                        : undefined
                    }
                    disabled={!!missing.length}
                    onClick={() => go("options")}
                  />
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
                          await save(id, cfg);
                          setStack((st) =>
                            st.slice(0, st.lastIndexOf("game") + 1),
                          );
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
                    .filter((f) => cfg[f.key] || Array.isArray(f.kind))
                    .map((f) => (
                      <div className="pw-body" key={f.key}>
                        <b>{t(f.label)}</b>
                        <br />
                        {Array.isArray(f.kind)
                          ? t(cfg[f.key] || f.kind[0])
                          : cfg[f.key]}
                      </div>
                    ))}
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
                        [id]: cfg,
                      })
                    }
                  />
                </>
              )}
            </>
          )}
          {view === "batch" && (
            <>
              <Info
                title={t(
                  "Выбрано: {0} из {1}",
                  selected.length,
                  installed.length,
                )}
                detail={t("Отметь игры, затем выбери действие.")}
              />
              <Row
                label={t("Обновить выбранные…")}
                disabled={!selected.length || busy || active}
                onClick={() => reviewBatch("update")}
              />
              <Row
                label={t("Пересобрать выбранные…")}
                disabled={!selected.length || busy || active}
                onClick={() => reviewBatch("rebuild")}
              />
              {active && (
                <Info
                  title={t("Очередь занята")}
                  detail={t(
                    "Следующую сборку можно запустить после завершения текущей.",
                  )}
                />
              )}
              {sorted.map((game) => (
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
            </>
          )}
          {view === "batchReview" && (
            <>
              <Info
                title={t("Игр в очереди: {0}", selected.length)}
                detail={selected.map(title).join(" · ")}
              />
              <Row
                primary
                label={
                  batchMode === "rebuild"
                    ? t("Запустить пересборку")
                    : t("Запустить обновление")
                }
                disabled={!selected.length || busy || active}
                onClick={() => submit(selected, batchMode)}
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
              {jobs.map(jobRow)}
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
              {job.note && (
                <div className="pw-body">
                  {job.status === "error" || job.status === "current"
                    ? diagnostic(job.note)
                    : job.note}
                </div>
              )}
              {job.status === "error" && (
                <Row
                  label={t("Проверить параметры игры")}
                  onClick={() => {
                    const x = s.games.find((x) => x.id === job.game);
                    if (x) form(x);
                  }}
                />
              )}
              {progress && (
                <div className="pw-body">
                  <strong>
                    {progress.label} · {progress.value}%
                  </strong>
                  <progress
                    aria-label={progress.label}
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
                <div className="pw-body">
                  {details ||
                    (job.status === "queued"
                      ? t("Ожидает своей очереди")
                      : t("Пока нет вывода"))}
                </div>
              )}
            </>
          )}
        </PanelSection>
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
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 3h12l4 4v14H4z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8 3v4h6V3M8 17l4-4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M15.6 9.5a3.4 3.4 0 1 0 1.8 2l-2.2 1-.9-1z"
        fill="currentColor"
      />
    </svg>
  );
}
export default definePlugin(() => ({
  name: "Port Workshop",
  titleView: (
    <div
      id="pw-host-title"
      style={{ flex: 0.9, display: "flex", alignItems: "center", gap: 8 }}
    >
      <WorkshopIcon />
      Port Workshop
    </div>
  ),
  icon: <WorkshopIcon />,
  content: <Panel />,
}));
