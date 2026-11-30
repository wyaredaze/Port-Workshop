# Port Workshop — менеджер нативных игровых портов для Steam Deck

[English](README.md) · **Русский**

Собирайте нативные порты из своих игровых файлов, добавляйте их в Steam и обновляйте сразу несколько игр через меню быстрого доступа Steam Deck.

**[Скачать ZIP для Decky](https://github.com/wyaredaze/Port-Workshop/releases/download/v0.2.20/PortWorkshop-0.2.20.zip)** · **[Установить на Steam Deck](#установка)** · [12 поддерживаемых игр](#поддерживаемые-игры) · [Предложить порт](docs/request-a-port.ru.md)

<p>
<a href="docs/screenshots/overview.png"><img src="docs/screenshots/preview/overview.png" alt="Библиотека портов и доступные обновления" width="24%"></a>
<a href="docs/screenshots/install.png"><img src="docs/screenshots/preview/install.png" alt="Сборка Breath of the Wild и добавление в Steam" width="24%"></a>
<a href="docs/screenshots/selection.png"><img src="docs/screenshots/preview/selection.png" alt="Выбор двух игр для обновления и сравнение версий" width="24%"></a>
<a href="docs/screenshots/build.png"><img src="docs/screenshots/preview/build.png" alt="Ход сборки и журнал" width="24%"></a>
</p>

Снято на Steam Deck в Gaming Mode с Port Workshop 0.2.19, демонстрационной библиотекой и авторскими обложками. Нажмите на кадр, чтобы открыть его крупнее.

## Установка

Port Workshop — независимый плагин сообщества для Decky Loader. Интерфейс доступен на русском и английском. Язык можно сменить в настройках под шестерёнкой в заголовке главного экрана. Общие файлы консоли можно выбрать в настройках или прямо при установке. Совместимые порты подхватят их автоматически. Нажмите на выбранный файл, чтобы заменить его для одной игры или для всех игр, использующих общий путь.

Для работы нужны учётная запись обычного пользователя Steam Deck, Python 3.12+, systemd user session. Для сборок из Git используется rootless Podman с отдельным контейнером Debian. Системные пакеты SteamOS менять не требуется.

В Decky откройте настройки и включите режим разработчика, если раздел Developer скрыт. Через Developer → Install Plugin from ZIP выберите установочный архив PortWorkshop. После установки откройте Port Workshop в боковой панели.

## Работа

- «Установить игру» показывает доступные для установки порты. Мастер ведёт по шагам: файлы, параметры, проверка и запуск. Установленные порты находятся в «Мои игры». Выберите дамп и входные файлы в проводнике Decky. Для Wind Waker поддерживаются WUA, WUX/WUD с ключами и подготовленная папка. Для Breath of the Wild (Savage Wind) выберите подготовленную папку версии Switch 1.9.0 с каталогами `exefs` и `romfs`. Skyward Sword использует подготовленные exefs и romfs. Для PSP нужен образ соответствующей игры. Sunshine принимает американский GMSE01 Rev 0. Для Bloodborne нужна распакованная игра с eboot.bin.
- Карточка показывает конфигурацию конкретного сборщика. По умолчанию Wind Waker подготавливает шейдеры Vulkan. Настройки готовых портов в игре остаются доступны отдельно. Обложку PNG или JPEG можно выбрать с устройства. По умолчанию плагин создаёт текстовую обложку с названием игры.
- «Проверить обновления» сверяет установленные игры. Одна игра проверяется в её карточке. На главном экране откройте «Обновления», отметьте нужные игры, нажмите «Далее» и подтвердите обновление. Для пересборки откройте «Мои игры» → «Действия…» → «Пересобрать», отметьте игры, нажмите «Далее» и подтвердите список перед запуском. Задания выполняются последовательно и продолжаются при закрытой панели. Для завершения добавления ярлыка откройте панель плагина. Существующие ярлыки сопоставляются по пути запуска.
- «Очередь и история» показывает состояние, местное время, старую и новую версии, описание релиза и конец журнала каждого задания. Ошибка одной игры не останавливает остальные. После прерванной сборки запустите её повторно.
- Пакеты берутся из релизов Linux x86-64. SHA-256 проверяется перед распаковкой. Для Sunshine берётся текущий коммит, для обеих God of War — тег релиза.
- Плагин обнаруживает существующие установки по структуре каталогов, использованной на исходном Deck. Новые игры и рабочие каталоги располагаются в ~/games/PortWorkshop. SQLite, заявки и полные журналы хранятся локально в ~/.local/share/port-workshop. Сборки и копии сохранений в builds занимают место. На время сборки подключите питание.

## Поддерживаемые игры

| Игра | Репозиторий порта | Что подготовить |
| --- | --- | --- |
| The Legend of Zelda: Breath of the Wild | [SavageWindRecomp](https://github.com/Revivedx/SavageWindRecomp) | Switch 1.9.0, обновлённые ExeFS и RomFS |
| The Legend of Zelda: Tears of the Kingdom | [totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp) | NSP/XCI, обновление и локальный prod.keys |
| The Legend of Zelda: The Wind Waker HD | [ZeldaWWHDRecomp](https://github.com/ZeldaWWHDRecomp/ZeldaWWHDRecomp) | Подготовленная папка, WUA либо WUX/WUD с локальными ключами |
| The Legend of Zelda: Skyward Sword HD | [SkyRecomp](https://codefloe.com/Apolinario/SkyRecomp) | Подготовленные ExeFS и RomFS |
| The Legend of Zelda: Twilight Princess | [dusklight](https://github.com/TwilitRealm/dusklight) | Образ диска, совместимый с Dusklight |
| Astral Chain | [astral-chain-pc-recomp](https://github.com/captainj-sparrow/astral-chain-pc-recomp) | NSP/XCI и локальный prod.keys, обновление по желанию |
| Bloodborne | [bloodborne_linux](https://github.com/ayozetr/bloodborne_linux) | Распакованная игра с eboot.bin |
| God of War: Chains of Olympus | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | Образ диска PSP |
| God of War: Ghost of Sparta | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | Образ диска PSP |
| Luigi’s Mansion | [luigis-mansion-recompiled](https://github.com/rob646464/luigis-mansion-recompiled) | Образ диска и соответствующий регион |
| Super Mario Galaxy | [nebula](https://github.com/keepvaibin/nebula) | Образ диска |
| Super Mario Sunshine | [sms-pc-port](https://github.com/chasem-dev/sms-pc-port) | Диск версии USA GMSE01 Rev 0 |

Хотите добавить игру? [Как предложить порт](docs/request-a-port.ru.md).

## Разработка

Выполните npm ci и npm run build. Скрипт python3 package_plugin.py создаёт ZIP Decky в текущей директории по явному списку файлов. Публикуйте только исходный проект и собранный этим скриптом архив. Не включайте локальные каталоги games, домашнюю папку, SQLite или журналы тестирования.

## Лицензия

Оригинальный код Port Workshop распространяется по лицензии MIT. Её условия разрешают использовать, изменять и распространять этот код с сохранением уведомления об авторских правах и текста лицензии. [LICENSE](LICENSE)

В собранный интерфейс входит библиотека `@decky/api` под LGPL-2.1. Исходники библиотеки, тексты лицензий и инструкции по пересборке приложены к релизу. Для портов и других сторонних компонентов действуют условия их правообладателей. [Сведения о сторонних компонентах](THIRD_PARTY.md)

Для сборки используйте игровые файлы, на использование которых у вас есть право. Дампы, ключи, прошивки и созданные из игры исполняемые файлы хранятся на устройстве пользователя. В публичный репозиторий и архивы релизов входят код плагина, документация и файлы сборки.
