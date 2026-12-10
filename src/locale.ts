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
const languageListeners = new Set<() => void>();
export const getLanguage = () => language;
export function subscribeLanguage(listener: () => void) {
  languageListeners.add(listener);
  return () => {
    languageListeners.delete(listener);
  };
}
export function chooseLanguage(value: Language) {
  if (language === value) return;
  language = value;
  try {
    localStorage.setItem(storageKey, value);
  } catch {}
  languageListeners.forEach((notify) => notify());
}
const english: Record<string, string> = {
  "Выберите подпапку каталога сохранений игры": "Choose a folder inside this game’s save directory",
  "Удалить оставшийся ярлык Steam": "Remove remaining Steam shortcut",
  "Не удалось однозначно определить ярлык Steam": "Could not identify a unique Steam shortcut",
  "Встроенный контроллер Steam Deck недоступен": "The built-in Steam Deck controller is unavailable",
  "Steam ещё загружает ярлык": "Steam is still loading the shortcut",
  "Steam ещё загружает раскладку": "Steam is still loading the layout",
  "Раскладка Port Workshop активна": "Port Workshop layout is active",
  "Сохранена текущая настройка Steam Input": "Your current Steam Input setting was kept",
  "Steam не подтвердил применение раскладки": "Steam did not confirm the layout change",
  "Сначала поставьте игру на паузу, затем нажмите L4": "Pause the game first, then press L4",
  "L4 · меню порта": "L4 · Port menu",
  "Назначить открытие настроек порта на L4": "Assign the port settings menu to L4",
  "Импорт сохранений": "Import saves",
  "Удаление игры": "Uninstall game",
  "Удалить игру…": "Uninstall game\u2026",
  "Выберите сохранение в формате порта или папку с содержимым каталога сохранений. Перед импортом закройте игру.": "Close the game. Choose a native save file or a folder containing the contents of the save directory.",
  "Куда импортировать": "Import destination",
  "Каталог сохранений": "Save directory",
  "Выбрать файл сохранения": "Choose save file",
  "Выбрать папку сохранений": "Choose save folder",
  "Импортировать": "Import",
  "Совпадающие файлы будут заменены. Резервные копии хранятся в ~/.local/share/port-workshop/save-backups.": "Matching files will be replaced. Backups are stored in ~/.local/share/port-workshop/save-backups.",
  "Сохранения импортированы": "Saves imported",
  "Закройте игру. Указанные пути вместе с содержимым переместятся в корзину. Ярлык будет удалён из Steam.": "Close the game. These paths and their contents will move to Trash. The Steam shortcut will be removed.",
  "Сохранения": "Saves",
  "Копия сохранений из удаляемой папки останется в ~/.local/share/port-workshop/save-backups.": "Saves inside the removed folder are backed up to ~/.local/share/port-workshop/save-backups.",
  "Отмена": "Cancel",
  "Переместить в корзину": "Move to Trash",
  "Steam недоступен": "Steam is unavailable",
  "Игра удалена": "Game uninstalled",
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
  "Файл игры NSP/XCI": "Game file (NSP/XCI)",
  "Папка с дампом игры": "Game dump folder",
  "Файл title.keys": "title.keys file",
  "Обновление 1.9.0 (NSP)": "Update 1.9.0 (NSP)",
  "Добавьте, если дамп ещё не обновлён до 1.9.0":
    "Add if your dump does not already include update 1.9.0",
  "Switch 1.9.0 · NSP/XCI или папка": "Switch 1.9.0 · NSP/XCI or folder",
  "Добавь NSP обновления Breath of the Wild 1.9.0":
    "Add the Breath of the Wild 1.9.0 update NSP",
  "Не удалось распаковать дамп. Проверь файлы игры и ключи в журнале сборщика.":
    "Could not extract the dump. Check the game files and keys against the build log.",
  "Требуется обновление в формате NSP": "The update must be an NSP file",
  "Нужен файл игры NSP или XCI": "Select an NSP or XCI game file",
  "Выбрать дамп игры (NSP/XCI)": "Choose game dump (NSP/XCI)",
  "✓ Выбран в настройках {0} · {1}": "✓ Selected in {0} settings · {1}",
  "✓ Выбран для этой игры · {1}": "✓ Selected for this game · {1}",
  "Не выбран · нажмите, чтобы продолжить": "Required · select to continue",
  "Не выбран · можно пропустить": "Not selected · optional",
  "Не выбран · нажмите для выбора": "Not selected · select a file",
  "✓ Выбран · {0}": "✓ Selected · {0}",
  "Файлы не выбраны": "No files selected",
  "Выбрано: {0}": "Selected: {0}",
  "Выбрать для всех игр {0}": "Choose for all {0} games",
  "Нужен, если распаковщик запросит ключ игры.":
    "Use if the extractor asks for a title key.",
  "Картинка для ярлыка Steam. По умолчанию обложка создаётся автоматически.":
    "Artwork for the Steam shortcut. A cover is generated by default.",
  "Папка прошивки Switch для системных шрифтов.":
    "Switch firmware folder for system fonts.",
  "Обновление игры из отдельного файла.":
    "Game update supplied as a separate file.",
  "Если есть DLC, поместите папки aoc1 и aoc2 рядом с exefs и romfs.":
    "If you have DLC, place the aoc1 and aoc2 folders alongside exefs and romfs.",
  Заменить: "Replace",
  "Базовая игра NSP/XCI/NSZ/XCZ": "Base game (NSP/XCI/NSZ/XCZ)",
  "Обновление 1.0.1 (NSP)": "Update 1.0.1 (NSP)",
  "Требуется WUA, WUX или WUD": "Select a WUA, WUX or WUD file",
  "Нужна папка с code, content и meta":
    "Select the folder containing code, content and meta",
  "Нужен файл romfs.bin или папка romfs":
    "Select a folder containing romfs.bin or romfs/",
  "Switch 1.0.0 или 1.0.1. В папке нужны exefs/ (main, sdk, subsdk0, subsdk1) и файл romfs.bin либо папка romfs/. Обновление должно быть применено до импорта.":
    "Switch 1.0.0 or 1.0.1. Choose a folder with exefs/ (main, sdk, subsdk0, subsdk1) and either romfs.bin or romfs/. Apply the desired update before import.",
  "Розничный диск GameCube или Wii, ISO или RVZ. Поддерживаются все розничные выпуски, кроме корейского диска Wii.":
    "GameCube or Wii retail disc, ISO or RVZ. All commercial releases except the Korean Wii disc are supported.",
  "PS4 с обновлением 1.09. Выберите папку с оригинальным eboot.bin. Разработчики проверили США CUSA00900 и европейскую GOTY CUSA03173. Для других изданий проверяется исполняемый файл.":
    "PS4 with update 1.09. Select the folder containing the original eboot.bin. Verified by bbport: US CUSA00900 and EU GOTY CUSA03173. Other editions must pass its executable check.",
  "PSP, ISO/CHD. США — UCUS98653. Европа — UCES00842, экспериментальная поддержка в релизе порта 1.6.0.":
    "PSP ISO/CHD. US UCUS98653; European UCES00842 has preview support in the upstream 1.6.0 release.",
  "PSP, ISO/CHD. США — UCUS98737. Европа — UCES01401 и UCES01473 (v1.01), экспериментальная поддержка у разработчика.":
    "PSP ISO/CHD. US UCUS98737; European UCES01401 and UCES01473 (v1.01) have preview support upstream.",
  "GameCube, ревизия 0, например ISO/GCM/RVZ. Укажите регион диска: USA — GLME01, PAL — GLMP01, Япония — GLMJ01.":
    "GameCube Rev 0, e.g. ISO/GCM/RVZ. Match the region setting to the disc: USA GLME01, PAL GLMP01 or Japan GLMJ01.",
  "Wii, ревизия 0: Северная Америка RMGE01, Европа RMGP01 или Япония RMGJ01. Образы: ISO, RVZ, WIA, WBFS, CISO или GCZ.":
    "Wii Rev 0: North America RMGE01, Europe RMGP01 or Japan RMGJ01. Disc images: ISO, RVZ, WIA, WBFS, CISO or GCZ.",
  "GameCube, США, GMSE01 ревизии 0. Выберите образ ISO, GCM или Dolphin CISO.":
    "GameCube USA, GMSE01 Rev 0. Select an ISO, GCM or Dolphin CISO image.",
  "Switch 1.9.0. Если обновление отдельно, добавьте его NSP.":
    "Switch 1.9.0. If the update is separate, also select its NSP.",
  "Базовая игра Switch. Подходят также сжатые файлы NSZ/XCZ.":
    "Switch base game. Compressed NSZ/XCZ files are also supported.",
  "Выберите обновление 1.1.0, 1.2.1 или 1.4.3 (NSP/NSZ).":
    "Select update 1.1.0, 1.2.1 or 1.4.3 (NSP/NSZ).",
  "Базовая игра Nintendo Switch 1.0.0 (NSP или XCI).":
    "Nintendo Switch base game 1.0.0 (NSP or XCI).",
  "Для первой установки нужен NSP обновления 1.0.1.":
    "Required for a first install. Select the 1.0.1 update NSP.",
  "Wii U, США/Европа/Япония, базовая версия 0. Выберите папку с code/, content/ и meta/.":
    "Wii U, USA/EUR/JPN, base version 0. Select the folder containing code/, content/ and meta/.",
  "Wii U, базовая версия 0, США/Европа/Япония. Для WUA ключи не нужны. Для WUX/WUD выберите ключ диска и общий ключ Wii U.":
    "Wii U base version 0, USA/EUR/JPN. WUA needs no keys. For WUX/WUD, select both the disc and Wii U common keys.",
  "Файл игры NUP": "NUP game file",
  "Switch 2 1.1.1 · NUP или папка": "Switch 2 1.1.1 · NUP or folder",
  "Switch 2, версия 1.1.1. Выберите дамп игры в формате NUP.":
    "Switch 2 version 1.1.1. Select the game dump in NUP format.",
  "Switch 2, версия 1.1.1. Выберите папку с подпапками exefs/ и romfs/.":
    "Switch 2 version 1.1.1. Select the folder containing exefs/ and romfs/.",
  "Выбери файл NUP или папку с дампом игры":
    "Select an NUP file or an extracted game folder",
  "Требуется файл в формате NUP": "Select a file in NUP format",
  "Нужна папка с exefs и romfs": "Select a folder containing exefs and romfs",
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
  "Компиляция шейдеров": "Compiling shaders",
  Подготовка: "Preparing",
  Компиляция: "Compiling",
  "Перевод кода": "Translating code",
  "Чтение файлов": "Reading game files",
  "Проверка файлов": "Verifying files",
  "Текущий этап": "Current step",
  "< 1 мин": "< 1 min",
  "~{0} мин": "~{0} min",
  "~{0} ч {1} мин": "~{0}h {1}m",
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
  "Выбери файл NSP/XCI или папку с дампом игры": "Choose an NSP/XCI file or a game dump folder",
  "Некорректный архив nsromexefs": "Invalid nsromexefs archive",
  "Дамп должен содержать Breath of the Wild для Nintendo Switch": "The dump must contain Breath of the Wild for Nintendo Switch",
  "В архиве отсутствует установщик": "Installer is missing from the archive",
};
const russian: Record<string, string> = {
  "Close the game before managing its files": "Закройте игру перед управлением её файлами",
  "Finish removing the Steam shortcut in My games": "Завершите удаление ярлыка Steam в разделе «Мои игры»",
  "The save folder is empty": "Папка сохранений пуста",
  "Game is not installed": "Игра не установлена",
  "Unknown save destination": "Неизвестный каталог сохранений",
  "Select an existing save file or folder": "Выберите существующий файл или папку сохранений",
  "Choose a backup outside the destination": "Выберите резервную копию вне каталога назначения",
  "No installation files found": "Файлы установки не найдены",
  "Save files must be regular files or folders": "Файлы сохранений должны быть обычными файлами или папками",
  "Save folder is too large to import": "Папка сохранений слишком большая для импорта",
  "Not enough free disk space for save backup": "Недостаточно свободного места на диске для резервной копии сохранений",
  "Invalid game file action": "Недопустимое действие с файлами игры",
  "Unknown console field": "Неизвестное поле общих файлов консоли",
  "Unknown controller profile": "Неизвестный профиль контроллера",
  "Steam Deck gamepad template not found": "Шаблон геймпада Steam Deck не найден",
  "Unrecognized Steam Deck gamepad template": "Нераспознанный шаблон геймпада Steam Deck",
  "Unrecognized Steam Deck grip mapping": "Нераспознанная разметка лепестков Steam Deck",
  "Unexpected symlink in Steam controller templates": "Обнаружена неожиданная символическая ссылка в шаблонах контроллера Steam",
  "Unexpected installation path": "Неожиданный путь установки",
  "Only HTTPS URLs are allowed": "Разрешены только HTTPS-адреса",
  "Refused non-HTTPS redirect": "Отклонён переход на небезопасный адрес (не HTTPS)",
  "Remote JSON response is too large": "Ответ удалённого сервера слишком велик",
  "Invalid release asset URL": "Некорректный адрес пакета релиза",
  "Invalid release asset size": "Некорректный размер пакета релиза",
  "Invalid SMS Launcher release tag": "Некорректный тег релиза SMS Launcher",
  "Invalid SMS Launcher game release": "Некорректный манифест релиза SMS Launcher",
  "Installed revision is outside the stable update path.": "Установленная ревизия находится вне стабильной ветки обновлений.",
};
export function t(key: string, ...values: (string | number)[]) {
  const text = language === "en" ? (english[key] ?? key) : key;
  return values.length
    ? text.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""))
    : text;
}
export function diagnostic(message: string): string {
  const match = message.match(/^(.*?(?:Error|Exception): )([\s\S]+)$/);
  if (match) return match[1] + diagnostic(match[2]);
  if (language === "ru") {
    return russian[message] ?? message;
  }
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
