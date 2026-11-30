# <img src="docs/screenshots/port-workshop.svg" width="36" height="36" alt=""> Port Workshop

Build native game ports from your own files, add them to your Steam library, and update them together in Steam Deck Gaming Mode.

**[Download Decky ZIP](https://github.com/wyaredaze/Port-Workshop/releases/download/v0.2.25/PortWorkshop-0.2.25.zip)** · [Quick start](#quick-start) · [12 supported games](#supported-games) · [Request a port](docs/request-a-port.md) · [Русский](README.ru.md)

<p>
<a href="docs/screenshots/en-overview.png"><img src="docs/screenshots/preview/en-overview.png" alt="Port library and available updates" width="24%"></a>
<a href="docs/screenshots/en-install.png"><img src="docs/screenshots/preview/en-install.png" alt="Build Breath of the Wild and add it to Steam" width="24%"></a>
<a href="docs/screenshots/en-selection.png"><img src="docs/screenshots/preview/en-selection.png" alt="Choose two games to update and compare versions" width="24%"></a>
<a href="docs/screenshots/en-build.png"><img src="docs/screenshots/preview/en-build.png" alt="Build progress and log" width="24%"></a>
</p>

Captured on Steam Deck in Gaming Mode with Port Workshop 0.2.19, a sample library and original cover art. Select a screenshot to enlarge.

## Quick start

1. **Install the plugin.** [Download the Decky ZIP](https://github.com/wyaredaze/Port-Workshop/releases/download/v0.2.25/PortWorkshop-0.2.25.zip). In Decky settings, choose **Developer → Install Plugin from ZIP** and select the archive. If Developer is hidden, enable Developer Mode.
2. **Choose your game.** In Gaming Mode, press **…** and open **Decky → Port Workshop → Install a game**. Select a port. The wizard shows which files that game needs.
3. **Build and play.** Review the settings and select **Build and add to Steam**. Follow progress in **Queue and history**. Once the build finishes, open Port Workshop to finish adding the shortcut, then launch the game from your Steam library.

## Supported games

| Game | Upstream port | Files to prepare |
| --- | --- | --- |
| The Legend of Zelda: Breath of the Wild | [SavageWindRecomp](https://github.com/Revivedx/SavageWindRecomp) | Switch NSP/XCI with local prod.keys (add the 1.9.0 update NSP if separate), or an extracted 1.9.0 dump. [Choose a source](#installing-breath-of-the-wild) |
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

## Installing Breath of the Wild

Open **Install a game → Zelda · Breath of the Wild** and choose the source for your Nintendo Switch copy.

| What you have | What to select |
| --- | --- |
| An NSP or XCI file | Choose **Game file (NSP/XCI) → Choose game dump (NSP/XCI)**. If the dump already includes update **1.9.0** and your Switch settings have `prod.keys`, the game file is all you need to select. If the update is separate, select its NSP in **Update 1.9.0 (NSP)**. Port Workshop extracts the files locally. |
| An extracted 1.9.0 dump | Choose **Game dump folder** and select the parent folder containing both `exefs/` and `romfs/`. This path needs no keys. |

**Optional files** opens a separate screen explaining each item. For example, select `title.keys` if the extractor requests a title key, or supply artwork for the Steam shortcut.

Select a key or firmware entry to open its own screen. The header names the file, and the status shows whether it comes from console settings or a game override. **Choose for this game** changes only that port. **Replace for all Nintendo Switch games** updates the shared path for games using it. Back returns focus to the same entry.

## Using the plugin

| Task | Where to go |
| --- | --- |
| Install a port | Choose **Install a game**. Pick a port, select the required files, review the build options, and confirm. Open the panel after the build to finish adding the Steam shortcut. You can supply a local PNG or JPEG cover or use the generated title card. |
| Check for updates | The first row on the home screen shows available updates or lets you check again. Open a game under **My games** to check just that port or read its release notes. |
| Update or rebuild | Open **Updates**, select games, press **Next**, then confirm the update. To rebuild, open **My games → Actions… → Rebuild**, choose the games, press **Next**, review the list and start the rebuild. |
| Follow a build | Open **Queue and history** to see the queue, versions and results. Open a job for progress, release notes and the build log. Jobs run sequentially and continue when the panel is closed. After an interruption you can retry the job. |

Port Workshop is an independent community plugin for Decky Loader. The interface supports English and Russian. Switch languages using the settings gear in the home screen header. Set shared console files under Settings, or choose them during installation. Compatible ports reuse these paths. Select a configured file to change it for one game or for every game using the shared path.

Use a Steam Deck with Decky Loader, Python 3.12 or newer, and a user systemd session. Ports built from Git also need rootless Podman for the Debian build container.

## Game files and storage

Each adapter asks for its own inputs. Skyward Sword uses prepared ExeFS and RomFS. Wind Waker accepts a prepared folder, WUA, or WUX/WUD with locally supplied keys, and offers Vulkan shader preparation. PSP ports use the corresponding disc image. Sunshine expects a US GMSE01 Rev 0 disc, and Bloodborne expects an extracted game containing `eboot.bin`. Use game files you have the right to use.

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
