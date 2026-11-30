# Port Workshop — Steam Deck native game port manager

**English** · [Русский](README.ru.md)

Build native game ports from your own files, add them to Steam and update several games at once — all from the Steam Deck Quick Access menu.

**[Download Decky ZIP](https://github.com/wyaredaze/Port-Workshop/releases/download/v0.2.8/PortWorkshop-0.2.8.zip)** · **[Install on Steam Deck](#install)** · [12 supported games](#supported-games) · [Request a port](docs/request-a-port.md)

| Browse the port catalog | Select games to update | Track build results |
|:---:|:---:|:---:|
| [![Nine available ports in the Port Workshop catalog on Steam Deck](docs/screenshots/en-catalog.png)](docs/screenshots/en-catalog.png) | [![Two installed games selected for update](docs/screenshots/en-selection.png)](docs/screenshots/en-selection.png) | [![Build history with previous and new versions](docs/screenshots/en-result.png)](docs/screenshots/en-result.png) |

Port Workshop 0.2.8 in Steam Deck Gaming Mode. The demo library uses original cover art and sample build records.

[Update overview](docs/screenshots/en-overview.png) · [Install a port](docs/screenshots/en-install.png) · [Build progress](docs/screenshots/en-build.png)

## Install

Port Workshop is an independent community plugin for Decky Loader. The interface supports English and Russian. Switch languages at the bottom of the home screen.

Use a Steam Deck with Decky Loader, Python 3.12 or newer, and a user systemd session. Ports built from Git also need rootless Podman for the Debian build container.

1. Download the install ZIP from [GitHub Releases](https://github.com/wyaredaze/Port-Workshop/releases/latest), or build it locally using the instructions below.
2. Open Decky settings. If the Developer section is hidden, enable Developer Mode.
3. Choose **Developer → Install Plugin from ZIP**, select the install ZIP, then open **Port Workshop** in Quick Access.

## Using the plugin

| Task | Where to go |
| --- | --- |
| Install a port | Choose **New game**. Pick a port, select the required files, review the build options, and confirm. Open the panel after the build to finish adding the Steam shortcut. You can supply a local PNG or JPEG cover or use the generated title card. |
| Check for updates | Choose **Check for updates** on the home screen to check all installed ports. Open a game under **My games** to check just that port or read its release notes. |
| Update or rebuild | Use **Select updates** to review available updates, or **My games → Select multiple games** to select games yourself. Choose update or rebuild and confirm the selection. |
| Follow a build | Open **Builds** to see the queue, versions and results. Open a job for progress, release notes and the build log. Jobs run sequentially and continue when the panel is closed. After an interruption you can retry the job. |

## Supported games

| Game | Upstream port | Files to prepare |
| --- | --- | --- |
| The Legend of Zelda: Breath of the Wild | [SavageWindRecomp](https://github.com/Revivedx/SavageWindRecomp) | Switch 1.9.0, updated ExeFS + RomFS |
| The Legend of Zelda: Tears of the Kingdom | [totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp) | NSP/XCI, update and local prod.keys |
| The Legend of Zelda: The Wind Waker HD | [ZeldaWWHDRecomp](https://github.com/ZeldaWWHDRecomp/ZeldaWWHDRecomp) | Prepared folder, WUA, or WUX/WUD with local keys |
| The Legend of Zelda: Skyward Sword HD | [SkyRecomp](https://codefloe.com/Apolinario/SkyRecomp) | Prepared ExeFS and RomFS |
| The Legend of Zelda: Twilight Princess | [dusklight](https://github.com/TwilitRealm/dusklight) | Disc image supported by Dusklight |
| Astral Chain | [astral-chain-pc-recomp](https://github.com/captainj-sparrow/astral-chain-pc-recomp) | NSP/XCI and local prod.keys, optional update |
| Bloodborne | [bloodborne_linux](https://github.com/ayozetr/bloodborne_linux) | Extracted game folder with eboot.bin |
| God of War: Chains of Olympus | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP disc image |
| God of War: Ghost of Sparta | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP disc image |
| Luigi’s Mansion | [luigis-mansion-recompiled](https://github.com/rob646464/luigis-mansion-recompiled) | Disc image and matching region |
| Super Mario Galaxy | [nebula](https://github.com/keepvaibin/nebula) | Disc image |
| Super Mario Sunshine | [sms-pc-port](https://github.com/chasem-dev/sms-pc-port) | US GMSE01 Rev 0 disc |

Missing a game? [Request a port](docs/request-a-port.md).

## Game files and storage

Each adapter asks for its own inputs. Breath of the Wild (Savage Wind) uses an extracted Switch 1.9.0 folder with updated ExeFS and RomFS. Skyward Sword uses prepared ExeFS and RomFS. Wind Waker accepts a prepared folder, WUA, or WUX/WUD with locally supplied keys, and offers Vulkan shader preparation. PSP ports use the corresponding disc image. Sunshine expects a US GMSE01 Rev 0 disc, and Bloodborne expects an extracted game containing `eboot.bin`. Use game files you have the right to use.

Release-based adapters obtain their Linux x86-64 packages from upstream and check SHA-256 before extraction. Sunshine tracks a Git commit and the two God of War ports use release tags. New installs and build workspaces live in `~/games/PortWorkshop`. The local database, job requests and logs live in `~/.local/share/port-workshop`. Some existing installations are detected from known directory layouts. Builds and save backups take disk space. Connect the Deck to power for long builds.

## Build from source

Run the following from the repository root with Node.js, npm and Python installed.

```sh
npm ci
npm run build
python3 package_plugin.py
```

The packager writes a versioned install ZIP from an explicit list of project files. Publish that ZIP as the Decky release asset. Keep personal game files, keys, firmware, build output and test logs local.

## License

Original Port Workshop code is available under the [MIT License](LICENSE). The bundled Decky API library is licensed under LGPL-2.1. Its source, license text and rebuild instructions accompany the release. Upstream ports and their dependencies retain their respective licenses. [Third-party notices](THIRD_PARTY.md)
