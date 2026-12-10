# Сторонние компоненты

В скомпилированном интерфейсе есть код @decky/api 1.1.3, SteamDeckHomebrew Team (LGPL-2.1). Соответствующий исходный код из npm-пакета и полный текст лицензии находятся в licenses/loader-api. Исходный интерфейс плагина и конфигурация Rollup входят также в установочный архив. Для пересборки с изменённой библиотекой выполните npm ci, внесите изменения в библиотеку, соберите её и выполните npm run build. Версии зафиксированы в package-lock.json.

Компоненты @decky/ui (LGPL-2.1), React и JSX предоставляет установленный Decky Loader / Steam. Rollup использует @decky/rollup (BSD-3-Clause). Конфигурация сборки основана на decky-plugin-template (BSD-3-Clause). Тексты лицензий Decky находятся в licenses/.

## Каталог

Плагин хранит адреса upstream и собственные адаптеры. Пакеты, исходники портов, их подмодули, игровые данные, ключи и изображения обложек не входят в поставку. Запрошенные пользователем материалы загружаются непосредственно на его устройство. У исходных проектов и отдельных компонентов могут быть разные условия. Сведения ниже относятся к проверенным репозиториям на 10 декабря 2026 года.

- [valentderah/totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp) — MIT.
- [captainj-sparrow/astral-chain-pc-recomp](https://github.com/captainj-sparrow/astral-chain-pc-recomp) — MIT.
- [ZeldaWWHDRecomp/ZeldaWWHDRecomp](https://github.com/ZeldaWWHDRecomp/ZeldaWWHDRecomp) — MPL-2.0.
- [TwilitRealm/dusklight](https://github.com/TwilitRealm/dusklight) — CC0-1.0.
- [rob646464/luigis-mansion-recompiled](https://github.com/rob646464/luigis-mansion-recompiled) — единой лицензии проекта не указано; см. NOTICE.md и лицензии компонентов.
- [keepvaibin/nebula](https://github.com/keepvaibin/nebula) — GPL-3.0.
- [ayozetr/bloodborne_linux](https://github.com/ayozetr/bloodborne_linux) — GPL-3.0.
- [chasem-dev/sms-pc-port](https://github.com/chasem-dev/sms-pc-port) — MIT.
- [chasem-dev/sms-launcher](https://github.com/chasem-dev/sms-launcher) — MIT (используется для получения манифеста стабильного коммита Super Mario Sunshine).
- [DrummingBird1/gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) — GPL-3.0.
- [loteran/Triforce](https://github.com/loteran/Triforce) — см. репозиторий upstream и лицензии его компонентов.
- [Apolinario/SkyRecomp](https://codefloe.com/Apolinario/SkyRecomp/src/tag/v2.2.0/LICENSE) — MIT (поддержка Skyward Sword HD в каталоге временно приостановлена; для компонентов действуют отдельные уведомления).
- [Savage Wind Recomp](https://github.com/Revivedx/SavageWindRecomp/blob/main/LICENSE) — собственный код проекта распространяется по MIT. Для сторонних компонентов действуют их лицензии. Плагин получает официальный AppImage с GitHub Releases.
- [nsromexefs v0.1.1](https://github.com/SirEdmundiumRockwell/nsromexefs/releases/tag/v0.1.1) — MIT (используется на этапе сборки для NSP/XCI Breath of the Wild; контрольная сумма SHA-256 проверяется перед запуском).
