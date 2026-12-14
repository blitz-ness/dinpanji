# Dinpanji on your computer

A small app for Windows, Mac and Linux that sits in the tray and notes when the
computer is in use: minutes at the computer, minutes after 11 PM, and the
longest stretch without a five-minute break. It never reads what is on the
screen, which apps are open or what you type. Those daily minutes reach the
phone app through your own Google Drive, and the phone's check-up, profile and
predictions count late nights at the laptop the same way as late nights on the
phone.

## Getting it

Every change to the desktop app builds installers in the **Desktop** workflow
in the Actions tab. Open the latest run, download the file for your system
under **Artifacts** and unzip it. Version tags also add them to the release.

| System | File | First open |
| --- | --- | --- |
| Windows 10 and 11 | `Dinpanji_x.y.z_x64-setup.exe` or `.msi` | The builds are not code-signed yet, so SmartScreen says it doesn't know the app. Choose **More info > Run anyway**. |
| macOS 10.15 or newer (Intel and Apple chips) | `Dinpanji_x.y.z_universal.dmg` | Open the dmg and drag Dinpanji to Applications. Since it isn't notarised, the first time **right-click > Open** and confirm, or allow it under **System Settings > Privacy & Security**. |
| Linux | `.deb` (Debian, Ubuntu), `.rpm` (Fedora) or `.AppImage` | Install the package, or make the AppImage executable and run it. |

## Using it

1. Open Dinpanji. The window shows today's minutes, last night after 11 PM and your longest stretch.
2. Choose **Connect Google Drive** and sign in with the same Google account the phone syncs with. If your phone seals sync with a passphrase, type it once; it stays in the computer's keychain.
3. Tick **Start with the computer** so it keeps counting after a restart. Closing the window keeps it running in the tray; **Quit** in the tray menu stops it.
4. **Pause for an hour** in the window or the tray stops counting, for a meeting you'd rather not log or a shared screen.

The phone shows the minutes in the check-up under **Watch, phone and computer** after the next sync. Two or more computers add up.

## Work apps

For the work-life balance part, the companion can also count minutes in the
apps you use for work. It is off until you tick **Count minutes in work apps**.

- It notes the name of the app in front: the program's file name on Windows
  (`slack`, `outlook`), the app's name on a Mac (`zoom.us`, `microsoft teams`)
  and the window class on Linux. Window titles and what is inside an app are
  never read.
- Common work apps (Slack, Teams, Outlook, Zoom, Office, VS Code) count as
  work from the start. Apps you use show in the window so you can mark each as
  **Work**, **Both** or **Not work**; your choices sync with the phone.
- Only daily totals for work and "both" apps leave the computer: minutes,
  minutes outside your working hours (set on the phone), and the first and
  last time you used one. The list of other apps stays on the computer for 14
  days, and turning the switch off forgets it.
- On Linux this works on X11. Wayland doesn't let one app see another's
  windows, so there only overall time is counted.

## Break reminders

Under **Breaks**, choose **Remind me to take a break** after 60, 75 or 90
minutes. It is off until you choose. When the computer has been in use that
long without two minutes or more away from it, a system notification
suggests a short break, and another follows every half hour if you keep
going. Two minutes away starts the count again, and **Pause for an hour**
stops reminders too. The setting stays on this computer; nothing about it is
synced. On a Mac, the first reminder asks to allow Dinpanji's notifications.

## How it knows the computer is in use

Every 30 seconds it asks the system how long ago the last key press or mouse
move was. Under two minutes counts as in use. A laptop that sleeps is not
counted.

- **Windows and macOS:** the system answers directly.
- **Linux:** GNOME's idle monitor, then the X11 screensaver extension on X11
  sessions, then the freedesktop screensaver interface (KDE). If none answers,
  the window says the computer can't tell, and no minutes are counted.

## Where data lives

- The spans of time in use, and work-app times when that is on, stay in the app's data folder on the computer for 14 days (`activity.json`).
- Only daily totals go to Drive, in the computer's own sync file, sealed with your passphrase if you use one.
- The Google sign-in and the sync passphrase stay in the system keychain (Keychain, Credential Manager or the Secret Service). On Linux without a Secret Service, they go in a file only your user can read.

## Building it yourself

You need Node.js 22, Rust 1.80 or newer, and on Linux the WebKitGTK packages
listed in `.github/workflows/desktop.yml`.

```sh
npm install                 # in the repo root: the app reuses src/core and src/sync
cd desktop
npm install
npx tauri dev               # run it
npx tauri build             # installers in src-tauri/target/release/bundle
```

Google sign-in needs a **Desktop app** OAuth client ([google-sign-in.md](google-sign-in.md)).
Without one, the app still counts minutes but keeps them on the computer.
