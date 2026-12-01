<h1 align="center"><img src="docs/workshop-coop.webp" alt="Port Workshop" width="100%"></h1>

<div align="center">

Собирайте нативные порты из своих игровых файлов, добавляйте их в библиотеку Steam и обновляйте сразу несколько игр в игровом режиме Steam Deck.

**[Скачать ZIP для Decky](https://github.com/wyaredaze/Port-Workshop/releases/latest)** · [Быстрый старт](#быстрый-старт) · [12 поддерживаемых игр](#поддерживаемые-игры) · [Предложить порт](docs/request-a-port.ru.md) · [English](README.md)

</div>

## Быстрый старт

1. **Установите плагин.** Откройте [последний релиз](https://github.com/wyaredaze/Port-Workshop/releases/latest) и скачайте ZIP **PortWorkshop** из раздела **Assets**. В настройках Decky откройте **Developer → Install Plugin from ZIP** и выберите архив. Если раздел Developer скрыт, включите Developer Mode.
2. **Выберите игру.** В игровом режиме нажмите **…** и откройте **Decky → Port Workshop → Установить игру**. Выберите порт. Мастер покажет, какие файлы нужны именно для этой игры.
3. **Соберите и запустите.** Проверьте параметры и нажмите **Собрать и добавить в Steam**. Ход сборки виден в разделе **Очередь и история**. Когда сборка завершится, откройте Port Workshop, чтобы он добавил ярлык, и запустите игру из библиотеки Steam.

<details>
<summary>Скриншоты со Steam Deck</summary>

<p>
<a href="docs/screenshots/overview.png"><img src="docs/screenshots/preview/overview.png" alt="Библиотека портов и доступные обновления" width="24%"></a>
<a href="docs/screenshots/install.png"><img src="docs/screenshots/preview/install.png" alt="Сборка Breath of the Wild и добавление в Steam" width="24%"></a>
<a href="docs/screenshots/selection.png"><img src="docs/screenshots/preview/selection.png" alt="Выбор двух игр для обновления и сравнение версий" width="24%"></a>
<a href="docs/screenshots/build.png"><img src="docs/screenshots/preview/build.png" alt="Ход сборки и журнал" width="24%"></a>
</p>

Снято на Steam Deck в Gaming Mode с Port Workshop 0.2.19, демонстрационной библиотекой и авторскими обложками. Нажмите на кадр, чтобы открыть его крупнее.

</details>

## Поддерживаемые игры

| Игра | Репозиторий порта | Что подготовить |
| --- | --- | --- |
| The Legend of Zelda: Breath of the Wild | [SavageWindRecomp](https://github.com/Revivedx/SavageWindRecomp) | Switch 1.9.0. Выберите NSP/XCI и prod.keys. Если обновление 1.9.0 лежит отдельно, добавьте его NSP. Для распакованного дампа выберите папку с exefs/ и romfs/. |
| The Legend of Zelda: Tears of the Kingdom | [totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp) | Базовая игра Switch (NSP/XCI/NSZ/XCZ), prod.keys и обновление NSP/NSZ одной из версий: 1.1.0, 1.2.1 или 1.4.3. |
| The Legend of Zelda: The Wind Waker HD | [ZeldaWWHDRecomp](https://github.com/ZeldaWWHDRecomp/ZeldaWWHDRecomp) | Wii U, США/Европа/Япония, базовая версия 0. Выберите папку с code/, content/ и meta/ либо WUA. Для WUX/WUD нужны ключ диска и общий ключ Wii U. |
| The Legend of Zelda: Skyward Sword HD | [SkyRecomp](https://codefloe.com/Apolinario/SkyRecomp) | Switch 1.0.0 или 1.0.1. В папке нужны exefs/ (main, sdk, subsdk0, subsdk1) и файл romfs.bin либо папка romfs/. Обновление должно быть применено до импорта. |
| The Legend of Zelda: Twilight Princess | [dusklight](https://github.com/TwilitRealm/dusklight) | Розничный диск GameCube или Wii, ISO или RVZ. Поддерживаются все розничные выпуски, кроме корейского диска Wii. |
| Astral Chain | [astral-chain-pc-recomp](https://github.com/captainj-sparrow/astral-chain-pc-recomp) | Базовая игра Switch 1.0.0 (XCI/NSP), обновление 1.0.1 (NSP) и prod.keys. При первой установке обновление обязательно. |
| Bloodborne | [bloodborne_linux](https://github.com/ayozetr/bloodborne_linux) | PS4 с обновлением 1.09. Выберите папку с оригинальным eboot.bin. Разработчики проверили США CUSA00900 и европейскую GOTY CUSA03173. Для других изданий проверяется исполняемый файл. [Совместимость](https://github.com/ayozetr/bloodborne_linux/blob/0.70-linux.9/docs/COMPATIBILITY.md) |
| God of War: Chains of Olympus | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP, ISO/CHD. США — UCUS98653. Европа — UCES00842, экспериментальная поддержка в релизе порта 1.6.0. |
| God of War: Ghost of Sparta | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP, ISO/CHD. США — UCUS98737. Европа — UCES01401 и UCES01473 (v1.01), экспериментальная поддержка у разработчика. |
| Luigi’s Mansion | [luigis-mansion-recompiled](https://github.com/rob646464/luigis-mansion-recompiled) | GameCube, ревизия 0, например ISO/GCM/RVZ. Укажите регион диска: USA — GLME01, PAL — GLMP01, Япония — GLMJ01. |
| Super Mario Galaxy | [nebula](https://github.com/keepvaibin/nebula) | Wii, ревизия 0: Северная Америка RMGE01, Европа RMGP01 или Япония RMGJ01. Образы: ISO, RVZ, WIA, WBFS, CISO или GCZ. |
| Super Mario Sunshine | [sms-pc-port](https://github.com/chasem-dev/sms-pc-port) | GameCube, США, GMSE01 ревизии 0. Выберите образ ISO, GCM или Dolphin CISO. |

**L4 открывает меню порта** в Breath of the Wild, Tears of the Kingdom, The Wind Waker HD, Skyward Sword HD, Twilight Princess, Astral Chain, Bloodborne, Luigi’s Mansion и Super Mario Galaxy (Nebula). В **Super Mario Sunshine** сначала поставьте игру на паузу, затем нажмите **L4**. В **God of War: Chains of Olympus** и **Ghost of Sparta** ярлык Steam сразу запускает игру. Меню настроек порта на L4 у этих игр нет.

Хотите добавить игру? [Как предложить порт](docs/request-a-port.ru.md).

## Выбор игровых файлов

**Дополнительные файлы** открываются на отдельном экране. У каждого указано назначение. Например, `title.keys` понадобится, если распаковщик запросит ключ игры. Здесь же можно выбрать свою обложку для ярлыка Steam.

Нажмите на ключ или прошивку, чтобы открыть экран этого файла. В заголовке видно его имя, ниже — игра и текущий выбор. **Выбрать для этой игры** задаёт отдельный путь для порта. **Заменить для всех игр Nintendo Switch** меняет общий путь у игр, которые его используют. Кнопка «Назад» возвращает к тому же файлу в списке.

## Как пользоваться плагином

| Задача | Что сделать |
| --- | --- |
| Установить игру | Откройте **Установить игру**, выберите порт и укажите исходные файлы в проводнике Decky. Проверьте параметры сборки и запустите её. Для ярлыка можно выбрать обложку PNG или JPEG. По умолчанию плагин создаст обложку с названием игры. |
| Добавить ярлык в Steam | После сборки откройте панель Port Workshop. Плагин добавит игру в библиотеку Steam. Существующий ярлык он находит по пути запуска. |
| Проверить обновления | На главном экране нажмите **Проверить обновления**. Для одной игры откройте её карточку в разделе **Мои игры**. |
| Обновить игры | Откройте **Обновления**, отметьте игры, нажмите **Далее** и подтвердите обновление. |
| Пересобрать игры | Откройте **Мои игры → Действия… → Пересобрать**, отметьте игры и нажмите **Далее**. Проверьте список и подтвердите пересборку. |
| Посмотреть ход сборки | Откройте **Очередь и история**. В карточке задания видны состояние, местное время, версии, описание релиза и последние строки журнала. |

Задания выполняются по очереди, даже если закрыть панель. При ошибке сборщик переходит к следующей игре. Прерванную сборку можно запустить повторно.

В **Мои игры → Импорт сохранений** можно выбрать файл сохранения в формате порта или папку со структурой указанного каталога. Для отдельного слота выберите его подпапку. Перед заменой создаётся резервная копия. **Удалить игру** показывает пути установки, переносит их вместе с содержимым в корзину и удаляет ярлык Steam. Резервные копии сохранений хранятся в `~/.local/share/port-workshop/save-backups/`.

В Wind Waker HD по умолчанию включена подготовка шейдеров Vulkan. Для Wind Waker HD выберите папку, WUA, WUX или WUD и нажмите **Пересобрать**, чтобы использовать новый дамп. Если источник не выбран, порт пересобирается из установленных файлов.

## Настройки плагина

Port Workshop — независимый плагин сообщества для Decky Loader. Интерфейс доступен на русском и английском. Язык можно сменить в настройках под шестерёнкой в заголовке главного экрана. Общие файлы консоли можно выбрать в настройках или прямо при установке. Совместимые порты подхватят их автоматически. Нажмите на выбранный файл, чтобы заменить его для одной игры или для всех игр, использующих общий путь.

## Требования и хранение файлов

Для работы нужны учётная запись обычного пользователя Steam Deck, Python 3.12+, systemd user session. Для сборок из Git используется rootless Podman с отдельным контейнером Debian. Системные пакеты SteamOS менять не требуется.

Пакеты берутся из релизов Linux x86-64. SHA-256 проверяется перед распаковкой. Для Sunshine берётся текущий коммит, для обеих God of War — тег релиза.

Плагин обнаруживает существующие установки по структуре каталогов, использованной на Steam Deck, для которого настраивались порты. Новые игры и рабочие каталоги располагаются в `~/games/PortWorkshop`. SQLite, заявки и полные журналы хранятся локально в `~/.local/share/port-workshop`. Сборки и копии сохранений в builds занимают место. На время сборки подключите питание.

## Разработка

Выполните npm ci и npm run build. Скрипт python3 package_plugin.py создаёт ZIP Decky в текущей директории по явному списку файлов. Публикуйте только исходный проект и собранный этим скриптом архив. Не включайте локальные каталоги games, домашнюю папку, SQLite или журналы тестирования.

## Лицензия

Оригинальный код Port Workshop распространяется по лицензии MIT. Её условия разрешают использовать, изменять и распространять этот код с сохранением уведомления об авторских правах и текста лицензии. [LICENSE](LICENSE)

В собранный интерфейс входит библиотека `@decky/api` под LGPL-2.1. Исходники библиотеки, тексты лицензий и инструкции по пересборке приложены к релизу. Для портов и других сторонних компонентов действуют условия их правообладателей. [Сведения о сторонних компонентах](THIRD_PARTY.md)

Для сборки используйте игровые файлы, на использование которых у вас есть право. Дампы, ключи, прошивки и созданные из игры исполняемые файлы хранятся на устройстве пользователя. В публичный репозиторий и архивы релизов входят код плагина, документация и файлы сборки.
