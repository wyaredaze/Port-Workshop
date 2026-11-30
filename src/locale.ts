export type Language = "en" | "ru";
const storageKey = "port-workshop.ui-language";
function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "en" || saved === "ru") return saved;
  } catch {}
  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}
let language = readLanguage();
export const getLanguage = () => language;
export function chooseLanguage(value: Language) {
  language = value;
  try {
    localStorage.setItem(storageKey, value);
  } catch {}
}
const english: Record<string, string> = {
  "Общие файлы консолей": "Shared console files",
  "Выбери один раз для всех совместимых портов.":
    "Choose once for all compatible ports.",
  "Общие файлы · {0}": "{0} shared files",
  "Использовать общий файл": "Use shared file",
  "Сбросить выбор": "Clear selection",
  "Для этой игры": "Game override",
  Требуется: "Required",
  Необязательно: "Optional",
  "{0} · для этой игры": "{0} · game override",
  "Пропустить для этой игры": "Skip for this game",
  "Выбрать: {0}": "Choose {0}",
  "Выбрать для {0} · {1}": "Choose for {0} · {1}",
  "Пересобрать…": "Rebuild…",
  "Далее · {0}": "Next · {0}",
  "Из настроек {0}": "From {0} settings",
  "Выбрать для этой игры": "Choose for this game",
  "Заменить для всех игр {0}": "Replace for all {0} games",
  "Для игр, использующих общий файл": "Applies to games using the shared file",
  "Выбрать папку с дампом игры": "Choose the game dump folder",
  "Нужен дамп версии для Nintendo Switch с обновлением 1.9.0. В выбранной папке должны лежать папки exefs и romfs.":
    "Use a Nintendo Switch game dump with update 1.9.0 applied. Choose the folder that contains both exefs and romfs.",
  "DLC можно положить рядом в aoc1 и aoc2. До стабильного релиза используется номерная бета.":
    "DLC can go alongside them in aoc1 and aoc2. The port currently uses a numbered beta.",
  Действия: "Actions",
  "Действия…": "Actions…",
  Пересобрать: "Rebuild",
  Обновить: "Update",
  "Доступно обновлений: {0}": "Available updates: {0}",
  "Проверить версии установленных игр": "Check installed game versions",
  "Заново собрать выбранные игры": "Build the selected games again",
  "Выбрано для обновления: {0}": "Selected for update: {0}",
  "Есть непроверенные версии": "Some versions still need checking",
  Настройки: "Settings",
  Обновления: "Updates",
  "Выбор для пересборки": "Select games to rebuild",
  "Ошибки проверки": "Failed checks",
  "Ошибки проверки · {0}": "Failed checks · {0}",
  "Обновления · {0}": "Updates · {0}",
  "Проверить снова": "Check again",
  "Мои игры · {0}": "My games · {0}",
  "Установить игру": "Install a game",
  "Установить первую игру": "Install your first game",
  Выбрать: "Select",
  "Шаг {0} из {1}": "Step {0} of {1}",
  "Полный путь": "Full path",
  "Обновить · {0}": "Update · {0}",
  "К пересборке · {0}": "Review rebuild · {0}",
  "Выбрано для пересборки: {0}": "Selected for rebuild: {0}",
  Сейчас: "In progress",
  Завершено: "Finished",
  "Сборка · {0}": "Build · {0}",
  "Ошибок проверки больше нет": "No failed checks remaining",
  "Нет доступных обновлений": "No updates available",
  "Switch 1.9.0 · папка с exefs и romfs":
    "Switch 1.9.0 · folder with exefs and romfs",
  "В очереди": "Queued",
  Собирается: "Building",
  Готово: "Complete",
  Ошибка: "Error",
  "Уже актуально": "Already up to date",
  Установка: "Install",
  Обновление: "Update",
  Пересборка: "Rebuild",
  "Ошибка проверки": "Update check failed",
  "Нет сборки для SteamOS": "No SteamOS build",
  "Можно установить": "Available to install",
  " · актуально": " · up to date",
  " · ещё не проверено": " · not checked yet",
  Копирование: "Copying",
  Сборка: "Building",
  Шейдеры: "Shaders",
  Подготовка: "Preparing",
  Компиляция: "Compiling",
  "Перевод кода": "Translating code",
  "Текущий этап": "Current step",
  "Найдено несколько ярлыков. Выбери один аккаунт Steam.":
    "Multiple shortcuts found. Select one Steam account.",
  "Steam не создал ярлык": "Steam could not create the shortcut",
  "Ярлык: ": "Shortcut: ",
  "Мои игры": "My games",
  "Новая игра": "New game",
  Игра: "Game",
  "Файлы игры": "Game files",
  Параметры: "Options",
  "Перед сборкой": "Review build",
  "Выбор игр": "Select games",
  "Обновление игр": "Update games",
  "Пересборка игр": "Rebuild games",
  Сборки: "Builds",
  "Подробности сборки": "Build details",
  "Изменения в релизе": "Release notes",
  "Выбрать · обязательно": "Choose · required",
  "Выбрать по желанию": "Choose · optional",
  "Убрать файл": "Remove file",
  Назад: "Back",
  Сообщение: "Message",
  "Загружаю библиотеку…": "Loading library…",
  "Есть обновления": "Updates available",
  "Не все игры проверены": "Some checks failed",
  "Нужна проверка версий": "Check for updates",
  "Все игры актуальны": "All games are up to date",
  "Библиотека пуста": "Your library is empty",
  "Проверяю версии…": "Checking versions…",
  "Проверить обновления": "Check for updates",
  "Посмотреть ошибки": "View errors",
  "Выбрать порт и файлы для установки": "Choose a port and its game files",
  "Последняя: ": "Latest: ",
  "Очередь и история": "Queue and history",
  "Выбрать несколько игр": "Select multiple games",
  "Открыть каталог": "Browse ports",
  "Все доступные порты установлены": "All available ports are installed",
  "Параметры и пересборка доступны в «Мои игры».":
    "Open My games to change settings or rebuild a port.",
  "Не удалось проверить версию": "Could not check the version",
  "Доступно обновление": "Update available",
  Установлено: "Installed",
  "Завершить добавление в Steam": "Finish adding to Steam",
  "Обновить до ": "Update to ",
  "Проверяю…": "Checking…",
  "Проверить релиз порта": "Check upstream release",
  "Проверить версию": "Check for updates",
  "Что нового": "What's new",
  "Файлы и параметры": "Files and options",
  "Пересобрать игру…": "Rebuild game…",
  "Пересборка установленной игры": "Rebuild installed game",
  "Настройки установленной игры": "Installed game settings",
  Источник: "Source",
  "Подготовленная папка": "Prepared folder",
  "Архив или образ": "Archive or disc image",
  "Скрыть дополнительные файлы": "Hide optional files",
  "Дополнительные файлы": "Optional files",
  "Далее · параметры": "Next · options",
  "Осталось выбрать: ": "Still required: ",
  "Сохранить параметры": "Save options",
  "Параметры сохранены": "Options saved",
  "Далее · проверить сборку": "Next · review build",
  "Запустить пересборку": "Start rebuild",
  "Собрать и добавить в Steam": "Build and add to Steam",
  "Дождись текущей очереди": "Wait for the current queue to finish",
  "Отметь игры, затем выбери действие.": "Select games, then choose an action.",
  "Обновить выбранные…": "Update selected…",
  "Пересобрать выбранные…": "Rebuild selected…",
  "Очередь занята": "Queue busy",
  "Следующую сборку можно запустить после завершения текущей.":
    "Start another build after the current queue finishes.",
  "☑ Выбрана": "☑ Selected",
  "☐ Выбрать": "☐ Select",
  "Запустить обновление": "Start update",
  "Очередь пуста": "Queue empty",
  "Здесь появятся установки, обновления и пересборки через плагин.":
    "Your installs, updates and rebuilds will appear here.",
  "Показать предыдущие сборки": "Show earlier builds",
  "Проверить параметры игры": "Check game settings",
  "Скрыть журнал": "Hide log",
  "Журнал сборщика": "Build log",
  "Ожидает своей очереди": "Waiting in queue",
  "Пока нет вывода": "No output yet",
  "Savage Wind · Nintendo Switch 1.9.0. Выбери папку с exefs и romfs, в которую уже применено обновление игры. DLC можно положить рядом в aoc1 и aoc2. До стабильного релиза используется номерная бета.":
    "Savage Wind · Nintendo Switch 1.9.0. Choose a folder with updated exefs and romfs. Optional DLC goes alongside them in aoc1 and aoc2. A numbered beta is used until a stable release is available.",
  "Подготовленная папка должна содержать exefs и romfs.bin либо каталог romfs.":
    "Choose a folder containing exefs and either romfs.bin or a romfs directory.",
  "После сборки в Steam появится ярлык с обложкой по названию игры.":
    "After the build, Steam will show a shortcut with a cover generated from the game title.",
  "Образ диска": "Disc image",
  "Базовый дамп NSP/XCI": "Base game dump (NSP/XCI)",
  "Обновление игры NSP/NSZ": "Game update (NSP/NSZ)",
  "Файл prod.keys": "prod.keys file",
  "Каталог прошивки для шрифтов": "Firmware folder for fonts",
  "Подготовленная папка игры": "Prepared game folder",
  "Архив WUA или образ WUX/WUD": "WUA archive or WUX/WUD image",
  "Ключ диска WUX/WUD": "WUX/WUD disc key",
  "Общий ключ Wii U для WUX/WUD": "Wii U common key for WUX/WUD",
  "Своя обложка PNG/JPEG": "Custom cover (PNG/JPEG)",
  "Язык игры": "Game language",
  "Подготовка шейдеров": "Shader preparation",
  "При игре": "During play",
  Архитектура: "Architecture",
  "Регион диска": "Disc region",
  "Версия диска PSP": "PSP disc version",
  "Масштаб рендера": "Render scale",
  "SHA-256 пакета не совпадает": "Package SHA-256 mismatch",
  "SkyRecomp: проверь skyrecomp.log": "SkyRecomp: check skyrecomp.log",
  "Сборка прервана. Доступен повтор.": "Build interrupted. You can retry.",
  "В этом релизе отсутствует пакет Linux x86-64":
    "This release has no Linux x86-64 package",
  "Выбери игру": "Select a game",
  "Выбери папку игры или один WUA/WUX/WUD":
    "Choose a game folder or one WUA/WUX/WUD image",
  "Для WUX/WUD нужны оба ключа": "WUX/WUD requires both keys",
  "Дождись завершения текущей очереди": "Wait for the current queue to finish",
  "Закрой запущенную игру перед пересборкой":
    "Close the running game before rebuilding",
  "Запускай сборщик от пользователя Deck": "Run the builder as the Deck user",
  "Игра уже установлена": "Game already installed",
  "Недопустимое имя пакета": "Invalid package filename",
  "Неизвестный порт": "Unknown port",
  "Некорректная версия": "Invalid version",
  "Нет номерной бета-версии Savage Wind для Linux x86-64":
    "No numbered Savage Wind beta for Linux x86-64",
  "Нет ожидаемого файла: ": "Missing file: ",
  "Нет сборщика SteamOS": "No SteamOS builder available",
  "Нужна обложка PNG или JPEG": "Choose a PNG or JPEG cover",
  "Нужна папка Switch-дампа 1.9.0 с exefs/main и romfs/System/Version.txt":
    "Choose a Switch 1.9.0 dump with exefs/main and romfs/System/Version.txt",
  "Обложка больше 12 МБ": "Cover exceeds 12 MB",
  "Плагину нужен обычный пользователь Decky": "Run Decky as a regular user",
  "Порт ещё не установлен": "Port is not installed yet",
  "Проверь путь: ": "Check path: ",
  "Режим установки не подходит: ": "Invalid installation mode: ",
  "Сборщик не определил ID диска PSP":
    "The builder could not identify the PSP disc",
  "Требуется: ": "Required: ",
  "У релиза отсутствует SHA-256": "Release has no SHA-256 digest",
  "Укажи исходный диск в настройках игры":
    "Select the source disc in game settings",
  "Установка больше не найдена": "Installation no longer found",
  "Установлена более новая версия": "A newer version is already installed",
  неизвестна: "unknown",
  "Назад в «{0}»": "Back to {0}",
  "Установлено: {0}": "Installed: {0}",
  "обновлений: {0}": "updates: {0}",
  "ошибок: {0}": "errors: {0}",
  "Выбрать обновления · {0}": "Select updates · {0}",
  "В работе: {0} · {1}": "Active: {0} · {1}",
  "Шаг {0} из 3": "Step {0} of 3",
  "Выбрано: {0} из {1}": "Selected: {0} of {1}",
  "Игр в очереди: {0}": "Games to queue: {0}",
  "Язык интерфейса": "Interface language",
};
export function t(key: string, ...values: (string | number)[]) {
  const text = language === "en" ? (english[key] ?? key) : key;
  return values.length
    ? text.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)]))
    : text;
}
export function diagnostic(message: string): string {
  if (language === "ru") return message;
  const match = message.match(/^(.*?(?:Error|Exception): )(.+)$/);
  if (match) return match[1] + diagnostic(match[2]);
  if (english[message]) return english[message];
  for (const prefix of [
    "Проверь путь: ",
    "Требуется: ",
    "Нет ожидаемого файла: ",
    "Режим установки не подходит: ",
  ]) {
    if (message.startsWith(prefix))
      return t(prefix) + t(message.slice(prefix.length));
  }
  return message;
}
