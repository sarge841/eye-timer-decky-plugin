# Steam Deck Eye Timer Decky Plugin (`sd_eye_timer`)

A customizable eye rest timer plugin for the Steam Deck that implements the **20-20-20 rule** (resting your eyes for 20 seconds, looking 20 feet away, every 20 minutes) to keep your eyes healthy and comfortable while gaming.

The plugin runs a highly robust countdown loop in a background thread of the Decky Loader Python service, making it completely independent of whether the Quick Access Menu (QAM) is open or closed, so it works flawlessly in the background while you are playing full-screen games.

---

## Key Features

* **Background Ticking**: Powered by an asyncio task loop in a Python backend, the timer ticks down even when the QAM sidebar is closed or when playing intense full-screen games.
* **Web Audio API Synthesis**: Generates beautiful, calming, and high-fidelity sound chimes directly in the browser context (`AudioContext`) on the frontend. No large external audio files needed, eliminating SSH copy failures or permission bugs.
  * *Zen Bell*: A soft brass bell/singing bowl chime with rich physical harmonics that slowly decays.
  * *Melodic Chime*: A pleasant major arpeggio welcoming you back to your game.
  * *Double Beep*: Crisp, clean digital warning beeps.
  * *Digital Chirp*: A quick electronic pulse.
* **MP3 Fallback Support**: An fallback mechanism is implemented to easily support playing custom static `.mp3` or `.wav` assets placed in the `assets/` folder by filename (e.g. `alarm.mp3`).
* **SteamOS Native Toasts**: Shows clean notifications in the corner of your screen via the Steam Client's native toaster system. Corner notifications are fully toggleable.
* **Suspend/Resume Resiliency**: Automatically detects when the Steam Deck goes to sleep (suspends). Upon wake-up, it resets cleanly to the beginning of the work session, giving you a fresh start rather than throwing immediate notifications.
* **Fast Test Mode**: Includes a toggle to contract the timer loops down to 3 seconds of gaming and 3 seconds of resting for rapid on-device testing.

---

## Folder Structure

```
sd_eye_timer/
├── assets/                     # Sound files for MP3 fallback
│   └── alarm.mp3
├── scripts/
│   └── copy-assets.js          # Copies audio files from assets/ to dist/ post-build
├── src/
│   ├── components/
│   │   └── EyeTimerPanel.tsx   # React QAM control panel component
│   ├── utils/
│   │   └── sounds.ts           # Web Audio API synthesizers and MP3 player
│   ├── index.tsx               # Main frontend entry point and event handlers
│   └── types.ts                # TypeScript interfaces
├── decky.pyi                   # Python Decky Loader typings stub
├── settings.pyi                # Python SettingsManager typings stub
├── deploy.sh                   # Builds and deploys the plugin to Steam Deck over SSH
├── deploy_no_build.sh          # Deploys only Python/assets without rebuilding JS
├── main.py                     # Python backend: handles countdowns, suspend events, settings
├── package.json                # Node dependencies and build scripts
├── plugin.json                 # Decky Loader plugin metadata definition
├── rollup.config.js            # Frontend bundler configuration
└── tsconfig.json               # TypeScript compiler options
```

---

## Local Development and Setup

### Prerequisites

* Node.js (v18+) and a package manager like `pnpm` (recommended) or `npm`.
* A Steam Deck with **SSH enabled** (set a password for the `deck` user via `passwd` in the Steam Deck's Desktop terminal, and run `sudo systemctl enable --now sshd`).

### 1. Installation

Clone or locate this directory inside your development workspace, and install the local packages:

```bash
# Install dependencies
pnpm install

# Or if you are using npm:
npm install
```

### 2. Compiling the Frontend

To compile the TypeScript/React code and bundle it using Rollup:

```bash
# Run a one-time build
pnpm run build

# Or watch for changes continuously:
pnpm run watch
```

---

## Deployment to Steam Deck

Two deployment scripts are provided to make testing and iterative development seamless. Both support flags for specifying SSH config hosts, custom usernames, or direct IP addresses.

### Options & Flags

* `-h`, `--host HOST`: Specify an SSH host alias defined in `~/.ssh/config` (bypasses IP & default user requirements).
* `-u`, `--user USER`: Specify SSH username to connect as (defaults to `deck`).
* `-i`, `--ip IP`: Specify Steam Deck IP address.

### Full Deployment (Rebuild & Sync)

If you have made edits to the React UI components (`src/`) or TypeScript code, compile them and sync the entire package:

```bash
# Using SSH host alias from ~/.ssh/config:
./deploy.sh -h steamdeck

# Using explicit user and IP:
./deploy.sh -u myuser 192.168.1.120

# Using positional IP argument (defaults to user 'deck'):
./deploy.sh 192.168.1.120
```

*This will run `pnpm run build` locally, rsync the build package to the Steam Deck, apply proper `root:root` permissions, and restart the Decky Loader service.*

### Fast Deployment (Sync Python/Assets Only)

If you have only edited the Python backend (`main.py`) or audio assets, you can skip the local Node compilation and immediately sync:

```bash
# Using SSH host alias:
./deploy_no_build.sh -h steamdeck

# Using custom user and IP:
./deploy_no_build.sh -u myuser 192.168.1.120
```

## Known Issues & Workarounds

### 🔇 Silencing SteamOS Toast Notification Chimes
* **Issue**: On recent versions of SteamOS and Decky Loader, programmatically silencing native corner toast notification sounds (using parameters like `playSound: false`) is ignored by the Steam Client. The Steam Client will play its default notification chime sound every time a toast popup is displayed, even if a custom Web Audio API chime is playing concurrently.
* **Workaround**: If you wish to use silent notifications or only want to hear the custom plugin alert chime (like "Menacing" or "Zen Bell"), you should disable **"Corner Notifications"** entirely in the plugin's configuration panel. If "Corner Notifications" is enabled, a system notification sound will be played by SteamOS alongside any custom alert. This is an upstream Steam client limitation that will be addressed in a future update.

---

## Testing Your Plugin

1. Open the Quick Access Menu (QAM) on your Steam Deck (clicking the `...` button).
2. Click the **Decky** plug icon and select **Steam Deck Eye Timer**.
3. Toggle the **Fast Test Mode** switch. This sets work and rest durations to 3 seconds.
4. Click **Start**. Close the QAM and open a game.
5. In 3 seconds, you will hear the Zen Bell strike and receive a corner notification to rest your eyes.
6. 3 seconds later, you will hear the Melodic Chime and receive a notification that your rest is complete.
