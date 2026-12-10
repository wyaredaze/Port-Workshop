<h1 align="center"><img src="docs/workshop-coop.webp" alt="Port Workshop" width="100%"></h1>

<div align="center">

Build native game ports from your own files, add them to your Steam library, and update them together in Steam Deck Gaming Mode.

**[Download Decky ZIP](https://github.com/wyaredaze/Port-Workshop/releases/latest)** · [Quick start](#quick-start) · [12 supported games](#supported-games) · [Request a port](docs/request-a-port.md) · [Русский](README.ru.md)

</div>

## Quick start

1. **Install the plugin.** Open the [latest release](https://github.com/wyaredaze/Port-Workshop/releases/latest) and download the **PortWorkshop** ZIP under **Assets**. In Decky settings, choose **Developer → Install Plugin from ZIP** and select the archive. If Developer is hidden, enable Developer Mode.
2. **Choose your game.** In Gaming Mode, press **…** and open **Decky → Port Workshop → Install a game**. Select a port. The wizard shows which files that game needs.
3. **Build and play.** Review the settings and select **Build and add to Steam**. Follow progress in **Queue and history**. Once the build finishes, open Port Workshop to finish adding the shortcut, then launch the game from your Steam library.

<details>
<summary>Steam Deck screenshots</summary>

<p>
<a href="docs/screenshots/en-overview.png"><img src="docs/screenshots/preview/en-overview.png" alt="Port library and available updates" width="24%"></a>
<a href="docs/screenshots/en-install.png"><img src="docs/screenshots/preview/en-install.png" alt="Build Breath of the Wild and add it to Steam" width="24%"></a>
<a href="docs/screenshots/en-selection.png"><img src="docs/screenshots/preview/en-selection.png" alt="Choose two games to update and compare versions" width="24%"></a>
<a href="docs/screenshots/en-build.png"><img src="docs/screenshots/preview/en-build.png" alt="Build progress and log" width="24%"></a>
</p>

Captured on Steam Deck in Gaming Mode with Port Workshop 0.2.19, a sample library and original cover art. Select a screenshot to enlarge.

</details>

## Supported games

| Game | Upstream port | Files to prepare |
| --- | --- | --- |
| The Legend of Zelda: Breath of the Wild | [SavageWindRecomp](https://github.com/Revivedx/SavageWindRecomp) | Switch 1.9.0. Select NSP/XCI and prod.keys; add the 1.9.0 NSP if separate. For an extracted dump, choose the folder containing exefs/ and romfs/. |
| The Legend of Zelda: Tears of the Kingdom | [totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp) | Switch base game (NSP/XCI/NSZ/XCZ), prod.keys and an NSP/NSZ update: 1.1.0, 1.2.1 or 1.4.3. |
| The Legend of Zelda: The Wind Waker HD | [ZeldaWWHDRecomp](https://github.com/ZeldaWWHDRecomp/ZeldaWWHDRecomp) | Wii U, USA/EUR/JPN, base version 0. Choose a folder with code/, content/ and meta/, or a WUA. WUX/WUD images also need the disc key and Wii U common key. |
| The Legend of Zelda: Twilight Princess | [dusklight](https://github.com/TwilitRealm/dusklight) | GameCube or Wii retail disc, ISO or RVZ. All commercial releases except the Korean Wii disc are supported. |
| The Legend of Zelda: Ocarina of Time | [Triforce](https://github.com/loteran/Triforce) | Switch 2 version 1.1.1. Select a `.nup` dump or an extracted folder containing `exefs/` and `romfs/`. |
| Astral Chain | [astral-chain-pc-recomp](https://github.com/captainj-sparrow/astral-chain-pc-recomp) | Switch base game 1.0.0 (XCI/NSP), update 1.0.1 (NSP) and prod.keys. The update is required for a first install. |
| Bloodborne | [bloodborne_linux](https://github.com/ayozetr/bloodborne_linux) | PS4 with update 1.09. Select the folder containing the original eboot.bin. Verified by bbport: US CUSA00900 and EU GOTY CUSA03173. Other editions must pass its executable check. [Compatibility](https://github.com/ayozetr/bloodborne_linux/blob/0.70-linux.9/docs/COMPATIBILITY.md) |
| God of War: Chains of Olympus | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP ISO/CHD. US UCUS98653; European UCES00842 has preview support in the upstream 1.6.0 release. |
| God of War: Ghost of Sparta | [gow-psp-recomp](https://github.com/DrummingBird1/gow-psp-recomp) | PSP ISO/CHD. US UCUS98737; European UCES01401 and UCES01473 (v1.01) have preview support upstream. |
| Luigi’s Mansion | [luigis-mansion-recompiled](https://github.com/rob646464/luigis-mansion-recompiled) | GameCube Rev 0, e.g. ISO/GCM/RVZ. Match the region setting to the disc: USA GLME01, PAL GLMP01 or Japan GLMJ01. |
| Super Mario Galaxy | [nebula](https://github.com/keepvaibin/nebula) | Wii Rev 0: North America RMGE01, Europe RMGP01 or Japan RMGJ01. Disc images: ISO, RVZ, WIA, WBFS, CISO or GCZ. |
| Super Mario Sunshine | [sms-pc-port](https://github.com/chasem-dev/sms-pc-port) | GameCube USA, GMSE01 Rev 0. Select an ISO, GCM or Dolphin CISO image. |

Support for Skyward Sword HD is paused. Existing installations and Steam shortcuts are preserved.

**Press L4 to open the port menu** in Breath of the Wild, Tears of the Kingdom, The Wind Waker HD, Twilight Princess, Ocarina of Time (Triforce), Astral Chain, Bloodborne, Luigi’s Mansion, and Super Mario Galaxy (Nebula). In **Super Mario Sunshine**, pause the game first, then press **L4**. For **God of War: Chains of Olympus** and **Ghost of Sparta**, the Steam shortcut starts the game directly. Neither port has an in-game settings menu on L4.

Missing a game? [Request a port](docs/request-a-port.md).

## Choosing game files

**Optional files** opens a separate screen explaining each item. For example, select `title.keys` if the extractor requests a title key, or supply artwork for the Steam shortcut.

Select a key or firmware entry to open its own screen. The header names the file, and the status shows whether it comes from console settings or a game override. **Choose for this game** changes only that port. **Replace for all Nintendo Switch games** updates the shared path for games using it. Back returns focus to the same entry.

## Using the plugin

| Task | Where to go |
| --- | --- |
| Install a port | Choose **Install a game**. Pick a port, select the required files, review the build options, and confirm. Open the panel after the build to finish adding the Steam shortcut. You can supply a local PNG or JPEG cover or use the generated title card. |
| Check for updates | The first row on the home screen shows available updates or lets you check again. Open a game under **My games** to check just that port or read its release notes. |
| Update or rebuild | Open **Updates**, select games, press **Next**, then confirm the update. To rebuild, open **My games → Actions… → Rebuild**, choose the games, press **Next**, review the list and start the rebuild. |
| Follow a build | Open **Queue and history** to see the queue, versions and results. Open a job for progress, release notes and the build log. Jobs run sequentially and continue when the panel is closed. After an interruption you can retry the job. |

### Updates and automatic sleep

**Update** reuses installed game data when the port supports it (including Tears of the Kingdom, Astral Chain, Breath of the Wild, Ocarina of Time, Wind Waker HD, Luigi's Mansion, and Super Mario Galaxy). **Rebuild** is the action to choose when you want to reprocess a dump. Source ports can reuse a compatible build directory. Switching Sunshine from 32 to 64 bits requires a fresh build.

Games already queued or updating drop out of the available-update count. Follow them in **Queue and history**. If an update fails, the game becomes available to retry. Tears of the Kingdom supports both the standard and PGO Linux AppImages. Sunshine follows the game revision pinned by the stable SMS Launcher release.

The Deck stays awake during installs, updates and rebuilds, including between jobs. Closing the panel lets the queue continue. Your usual automatic sleep timer applies again when the queue finishes or the worker exits, including after an error.

**My games → Import saves** accepts a native save file or a folder with the same layout as the displayed save directory. Choose a slot subfolder if needed. Matching files are backed up before replacement. **Uninstall game** previews the installation paths and moves their contents to Trash, then removes the Steam shortcut. Save backups are kept in `~/.local/share/port-workshop/save-backups/`.

In Wind Waker HD, Vulkan shader preparation is enabled by default. Selecting a folder, WUA, WUX or WUD and choosing **Rebuild** imports that source. With no source selected, the port rebuilds from the installed game files.

## Plugin settings

Port Workshop is an independent community plugin for Decky Loader. The interface supports English and Russian. Switch languages using the settings gear in the home screen header. Set shared console files under Settings, or choose them during installation. Compatible ports reuse these paths. Select a configured file to change it for one game or for every game using the shared path.

## Requirements and storage

Use a Steam Deck with Decky Loader, Python 3.12 or newer, and a user systemd session. Ports built from Git also need rootless Podman for the Debian build container.

Each adapter asks for its own inputs. Wind Waker accepts a prepared folder, WUA, or WUX/WUD with locally supplied keys, and offers Vulkan shader preparation. PSP ports use the corresponding disc image. Sunshine expects a US GMSE01 Rev 0 disc, and Bloodborne expects an extracted game containing `eboot.bin`. Use game files you have the right to use.

Release-based adapters obtain their Linux x86-64 packages from upstream and check SHA-256 before extraction. Sunshine tracks the game commit pinned by the latest stable SMS Launcher release and the two God of War ports use release tags. New installs and build workspaces live in `~/games/PortWorkshop`. The local database, job requests and logs live in `~/.local/share/port-workshop`. Some existing installations are detected from known directory layouts. Builds and save backups take disk space. Connect the Deck to power for long builds.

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
