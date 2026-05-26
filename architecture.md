# Steam Deck Eye Timer - Codebase Architecture Guide

Welcome, AI Agent! This document serves as a complete architectural blueprint and design reference for the **Steam Deck Eye Timer** Decky Loader plugin. Use this guide to quickly understand the codebase's components, file layout, and data-flow model.

---

## 1. Overview
The **Steam Deck Eye Timer** is a health-focused Decky Loader plugin that helps players prevent eye strain using custom intervals (inspired by the 20-20-20 rule). It tracks active play sessions, alerts users to take breaks using audio chimes and SteamOS toasts, and monitors SteamOS suspend/resume transitions to pause the timer state accurately.

---

## 2. Architecture & Data Flow

```mermaid
graph TD
    %% Frontend (QAM UI & Background listeners)
    subgraph Frontend [React TSX Frontend]
        Index[index.tsx - Entrypoint]
        Panel[EyeTimerPanel.tsx - QAM UI]
        Sounds[sounds.ts - Audio Helper]
    end

    %% Backend (Python Daemon)
    subgraph Backend [Python Backend - main.py]
        Loop[_eye_timer_handler - asyncio loop]
        Suspend[_suspend_monitor - power events]
        Settings[SettingsManager - persistent storage]
    end

    %% Communication Channels
    Index -- Calls APIs --> Backend
    Panel -- Calls APIs --> Backend
    Backend -- Emits Events --> Index
    Backend -- Emits Tick --> Panel

    %% Client Actions
    Index -- Plays Audio --> Sounds
    Index -- Spawns Toast --> SteamOS[SteamOS Toast System]
```

### Communication Protocol
- **APIs (Callables)**: Frontend calls Python methods synchronously via `@decky/api`'s `callable<Args, Return>('method_name')`.
- **Events (Emits)**: Python pushes asynchronous updates to React using `decky.emit("event_name", payload)`.

---

## 3. Core Components & Files

### 📂 Backend (Python)
- **[main.py](file:///home/jcabrera/Documents/code/sd_eye_timer/main.py)**: The central plugin engine. Runs inside the Decky Loader Python environment.
  - **`_eye_timer_handler`**: An `asyncio` task ticking once per second. Handles state transitions (`work` <-> `rest`) and counts down.
  - **`_suspend_monitor`**: Automatically detects Steam Deck sleep/wake transitions. Pauses/re-adjusts timer `end_time` so time elapsed while suspended doesn't count as active play.
  - **`SettingsManager`**: Reads and commits configurations persistently to the Steam Deck settings folder.
  - **`Callable API`**: Exposes `get_state`, `start_timer`, `pause_timer`, `reset_timer`, `skip_phase`, and `save_settings`.

### 📂 Frontend (React & TypeScript)
- **[src/index.tsx](file:///home/jcabrera/Documents/code/sd_eye_timer/src/index.tsx)**: The plugin bootstrap.
  - Returns the plugin title view and sidebar icon.
  - Configured with `alwaysRender: true` to ensure event listeners persist in the background.
  - Listens for transition events (`sd_eye_timer_work_ended`, `sd_eye_timer_rest_ended`) to play chimes and trigger SteamOS toasts.
- **[src/components/EyeTimerPanel.tsx](file:///home/jcabrera/Documents/code/sd_eye_timer/src/components/EyeTimerPanel.tsx)**: Renders the settings and control buttons in the Steam Quick Access Menu (QAM).
  - Displays remaining countdown time.
  - Embeds the Quick Actions row: **Start/Pause**, **Skip**, and **Reset** (uses compact `<Button>` structures styled specifically to avoid spilling offscreen).
  - Embeds configuration fields: Toggles for notifications/sound, sliders for volume and durations, sound selector dropdown, and a manual chime test button.
- **[src/types.ts](file:///home/jcabrera/Documents/code/sd_eye_timer/src/types.ts)**: Declares data shapes for plugin states, configurations, and emitted events.
- **[src/utils/sounds.ts](file:///home/jcabrera/Documents/code/sd_eye_timer/src/utils/sounds.ts)**: Handles synthesis and playback of highly robust Web Audio API sound alerts (Zen Bell, Melodic Chime, Double Beep, Retro Arcade arpeggios, custom Menacing Alarm, Cyber Alert, Morning Breeze, Sonar Ping, and Echoing Gong) and fallback MP3 sound files.

---

## 4. Key Data Models & Events

### ⚙️ PluginSettings
```typescript
interface PluginSettings {
    work_duration_min: number;    // Play session duration in minutes (e.g. 20)
    rest_duration_sec: number;    // Eye rest duration in seconds (e.g. 20)
    notification_enabled: boolean;// Show SteamOS corner popups
    toast_sound_enabled: boolean; // Play the standard SteamOS notification chime sound
    sound_enabled: boolean;       // Play audio alerts
    sound_choice: string;         // Audio chime key (e.g. 'zen_bell')
    volume: number;               // Alert volume (0 to 100)
    test_mode: boolean;           // Sets work to 3s & rest to 3s for easy testing
}
```

### ⚡ Emitted Asynchronous Events
1. **`sd_eye_timer_tick`**: Dispatched every second during an active countdown.
   - *Payload*: `{ time_remaining: number, state: 'work' | 'rest' }`
2. **`sd_eye_timer_state_changed`**: Fired whenever the timer transitions between active/paused/idle states or settings are updated.
   - *Payload*: `TimerState`
3. **`sd_eye_timer_work_ended`**: Sent when a play session expires. Triggers the rest chime and toast.
   - *Payload*: `TimerCompletedEvent` (includes current duration configurations to format dynamic toasts)
4. **`sd_eye_timer_rest_ended`**: Sent when a rest interval completes. Triggers the work chime and toast.
   - *Payload*: `TimerCompletedEvent`

---

## 5. Development & Build Specifications

### Build Tools
- **Bundler**: Rollup (`rollup.config.js`)
- **Transpiler**: TypeScript (`tsconfig.json`) via `@rollup/plugin-typescript`
- **Compiler check**: Strict type compliance checks are verified on build.

```bash
# Clean build project
npm run build
```

### Deployment
Deployment uses the custom [deploy.sh](file:///home/jcabrera/Documents/code/sd_eye_timer/deploy.sh) script targeting the default IP `10.3.1.164` (mapped to user ssh host `deck` in configuration).
The script:
1. Runs a local `npm run build` step.
2. Copies outputs into `/home/deck/tmp/sd_eye_timer`.
3. Runs `sudo` commands over SSH to place contents under `/home/deck/homebrew/plugins/sd_eye_timer` and restarts the Decky Loader `plugin_loader` service.

---

## 6. Pro Tips for AI Agent Modification
- **Adding a new chime sound**: 
  1. Place the sound file in `assets/`.
  2. Add the sound choice record to `SOUND_OPTIONS` in `EyeTimerPanel.tsx`.
  3. Register the file/handling pattern in `src/utils/sounds.ts`.
- **Changing Frontend Layout**: Make sure any interactive buttons placed in a row inside `Focusable` use compact layouts (`height`, `minWidth: 0`, `padding`) so they do not clip or stretch outside the QAM overlay.
- **Handling Toast Silence (Known Issue)**: Silencing SteamOS notification sounds programmatically (using `playSound`, `sound`, or `play_sound` params) is currently ignored/unreliable on recent Steam Client builds. A system chime will always play if a corner toast popup is triggered. The workaround for silent operation is to instruct users to disable "Corner Notifications" entirely in settings. Keep this commented out in `src/index.tsx` until a future SteamOS API patch exposes a robust silencing hook.
