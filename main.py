# Steam Deck Eye Timer - Python Backend
import os
import time
import asyncio
import decky
from settings import SettingsManager

SETTINGS_KEY_SETTINGS = "eye_timer_settings"
SETTINGS_KEY_STATE = "eye_timer_state"

DEFAULT_SETTINGS = {
    "work_duration_min": 20,
    "rest_duration_sec": 20,
    "notification_enabled": True,
    "toast_sound_enabled": False,
    "sound_enabled": True,
    "sound_choice": "zen_bell",
    "volume": 80,
    "test_mode": False
}

class Plugin:
    loop = None
    eye_timer_task = None
    suspend_monitor_task = None
    last_tick: float = 0.0

    # Internal runtime state
    timer_state = {
        "active": False,
        "paused": False,
        "state": "work",  # "work" or "rest"
        "time_remaining": 1200,
        "end_time": 0.0
    }

    async def _main(self):
        """Plugin initialization called by Decky."""
        self.loop = asyncio.get_event_loop()
        
        # Initialize settings
        settingsDir = os.environ["DECKY_PLUGIN_SETTINGS_DIR"]
        global settings
        settings = SettingsManager(name="settings", settings_directory=settingsDir)
        settings.read()

        decky.logger.info("Steam Deck Eye Timer: Initializing plugin settings and states")

        # Load saved timer state if any exists
        saved_state = await self.settings_getSetting(SETTINGS_KEY_STATE, {})
        if saved_state:
            self.timer_state["active"] = saved_state.get("active", False)
            self.timer_state["paused"] = saved_state.get("paused", False)
            self.timer_state["state"] = saved_state.get("state", "work")
            self.timer_state["time_remaining"] = saved_state.get("time_remaining", 1200)
            self.timer_state["end_time"] = saved_state.get("end_time", 0.0)

            # Recalculate remaining time for active running timers
            current_time = time.time()
            if self.timer_state["active"] and not self.timer_state["paused"]:
                remaining = self.timer_state["end_time"] - current_time
                if remaining > 0:
                    self.timer_state["time_remaining"] = int(remaining)
                else:
                    # If it already expired while the Deck or plugin was offline, reset to clean work state
                    self.timer_state["active"] = False
                    self.timer_state["state"] = "work"
                    user_settings = await self._get_settings()
                    self.timer_state["time_remaining"] = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60

        # Start background timer and suspend monitor tasks
        self.eye_timer_task = self.loop.create_task(self._eye_timer_handler())
        self.suspend_monitor_task = self.loop.create_task(self._suspend_monitor())

        decky.logger.info("Steam Deck Eye Timer: Background tasks running successfully")

    async def _unload(self):
        """Plugin unload cleanup called by Decky."""
        if self.eye_timer_task:
            self.eye_timer_task.cancel()
        if self.suspend_monitor_task:
            self.suspend_monitor_task.cancel()
        decky.logger.info("Steam Deck Eye Timer: Plugin unloaded cleanly")

    # Settings Manager access wrappers
    async def settings_read(self):
        return settings.read()

    async def settings_commit(self):
        return settings.commit()

    async def settings_getSetting(self, key: str, defaults):
        return settings.getSetting(key, defaults)

    async def settings_setSetting(self, key: str, value):
        return settings.setSetting(key, value)

    # State loading and committing helper methods
    async def _get_settings(self) -> dict:
        saved = await self.settings_getSetting(SETTINGS_KEY_SETTINGS, {})
        res = DEFAULT_SETTINGS.copy()
        res.update(saved)
        return res

    async def _save_settings(self, settings_dict: dict):
        await self.settings_setSetting(SETTINGS_KEY_SETTINGS, settings_dict)
        await self.settings_commit()

    async def _save_timer_state(self):
        await self.settings_setSetting(SETTINGS_KEY_STATE, {
            "active": self.timer_state["active"],
            "paused": self.timer_state["paused"],
            "state": self.timer_state["state"],
            "time_remaining": self.timer_state["time_remaining"],
            "end_time": self.timer_state["end_time"]
        })
        await self.settings_commit()

    # ==================== FRONTEND CALLABLE API ====================

    async def get_state(self) -> dict:
        """Returns the current state of the timer and configuration settings."""
        settings_dict = await self._get_settings()
        
        # Calculate accurate remaining time in real-time
        if self.timer_state["active"] and not self.timer_state["paused"]:
            remaining = self.timer_state["end_time"] - time.time()
            self.timer_state["time_remaining"] = max(0, int(remaining))
            
        return {
            "active": self.timer_state["active"],
            "paused": self.timer_state["paused"],
            "state": self.timer_state["state"],
            "time_remaining": self.timer_state["time_remaining"],
            "settings": settings_dict
        }

    async def start_timer(self) -> dict:
        """Starts or resumes the eye timer."""
        user_settings = await self._get_settings()
        current_time = time.time()

        if not self.timer_state["active"]:
            # Start a brand new timer
            self.timer_state["active"] = True
            self.timer_state["paused"] = False
            self.timer_state["state"] = "work"
            
            duration = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60
            self.timer_state["time_remaining"] = duration
            self.timer_state["end_time"] = current_time + duration
            decky.logger.info(f"Steam Deck Eye Timer: Started work session for {duration} seconds")
        elif self.timer_state["paused"]:
            # Resume from a paused state
            self.timer_state["paused"] = False
            self.timer_state["end_time"] = current_time + self.timer_state["time_remaining"]
            decky.logger.info(f"Steam Deck Eye Timer: Resumed session with {self.timer_state['time_remaining']} seconds remaining")

        await self._save_timer_state()
        await decky.emit("sd_eye_timer_state_changed", await self.get_state())
        return await self.get_state()

    async def pause_timer(self) -> dict:
        """Pauses the countdown of the active timer."""
        if self.timer_state["active"] and not self.timer_state["paused"]:
            self.timer_state["paused"] = True
            self.timer_state["time_remaining"] = max(0, int(self.timer_state["end_time"] - time.time()))
            
            decky.logger.info(f"Steam Deck Eye Timer: Paused session with {self.timer_state['time_remaining']} seconds remaining")
            await self._save_timer_state()
            await decky.emit("sd_eye_timer_state_changed", await self.get_state())
            
        return await self.get_state()

    async def reset_timer(self) -> dict:
        """Cancels any running state and resets back to the initial idle work configuration."""
        user_settings = await self._get_settings()
        
        self.timer_state["active"] = False
        self.timer_state["paused"] = False
        self.timer_state["state"] = "work"
        
        duration = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60
        self.timer_state["time_remaining"] = duration
        self.timer_state["end_time"] = 0.0

        decky.logger.info("Steam Deck Eye Timer: Reset session to work duration")
        await self._save_timer_state()
        await decky.emit("sd_eye_timer_state_changed", await self.get_state())
        return await self.get_state()

    async def skip_phase(self) -> dict:
        """Forcibly toggles the timer phase between work (game) and rest (eyes)."""
        user_settings = await self._get_settings()
        current_time = time.time()

        if self.timer_state["state"] == "work":
            self.timer_state["state"] = "rest"
            duration = 3 if user_settings.get("test_mode", False) else user_settings.get("rest_duration_sec", 20)
            decky.logger.info(f"Steam Deck Eye Timer: Force skipped work, starting rest for {duration}s")
        else:
            self.timer_state["state"] = "work"
            duration = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60
            decky.logger.info(f"Steam Deck Eye Timer: Force skipped rest, starting work for {duration}s")

        self.timer_state["time_remaining"] = duration
        if self.timer_state["active"] and not self.timer_state["paused"]:
            self.timer_state["end_time"] = current_time + duration
        else:
            self.timer_state["end_time"] = 0.0

        await self._save_timer_state()
        await decky.emit("sd_eye_timer_state_changed", await self.get_state())
        return await self.get_state()

    async def save_settings(self, settings_dict: dict) -> dict:
        """Saves configuration changes and syncs idle settings."""
        old_settings = await self._get_settings()
        await self._save_settings(settings_dict)
        
        # Apply durations immediately to display if timer is idle
        if not self.timer_state["active"]:
            duration = 3 if settings_dict.get("test_mode", False) else settings_dict.get("work_duration_min", 20) * 60
            self.timer_state["time_remaining"] = duration
        # If test_mode setting is changed, we force a complete reset to prevent out-of-bounds calculations
        elif old_settings.get("test_mode") != settings_dict.get("test_mode"):
            self.timer_state["active"] = False
            self.timer_state["paused"] = False
            self.timer_state["state"] = "work"
            duration = 3 if settings_dict.get("test_mode", False) else settings_dict.get("work_duration_min", 20) * 60
            self.timer_state["time_remaining"] = duration
            self.timer_state["end_time"] = 0.0

        await self._save_timer_state()
        state = await self.get_state()
        await decky.emit("sd_eye_timer_state_changed", state)
        return state

    # ==================== ASYNC BACKGROUND TASKS ====================

    async def _eye_timer_handler(self):
        """Background asyncio loop executing the active countdown, dispatches finished events."""
        try:
            while True:
                now = time.time()
                
                # Check for significant time jumps to coordinate with suspend monitor
                if self.last_tick > 0 and now - self.last_tick > 5:
                    await asyncio.sleep(0.5)
                    continue

                if self.timer_state["active"] and not self.timer_state["paused"]:
                    remaining = self.timer_state["end_time"] - now
                    self.timer_state["time_remaining"] = max(0, int(remaining))
                    
                    if remaining <= 0:
                        # Timer phase finished!
                        user_settings = await self._get_settings()
                        is_work = (self.timer_state["state"] == "work")
                        
                        if is_work:
                           # Work session ended -> Rest session starts
                           self.timer_state["state"] = "rest"
                           duration = 3 if user_settings.get("test_mode", False) else user_settings.get("rest_duration_sec", 20)
                           self.timer_state["time_remaining"] = duration
                           self.timer_state["end_time"] = now + duration
                           
                           decky.logger.info("Steam Deck Eye Timer: Work phase completed, starting rest interval")
                           # Trigger work ended event on the frontend React listener
                           await decky.emit("sd_eye_timer_work_ended", {
                               "volume": user_settings.get("volume", 80),
                               "sound_choice": user_settings.get("sound_choice", "zen_bell"),
                               "sound_enabled": user_settings.get("sound_enabled", True),
                               "notification_enabled": user_settings.get("notification_enabled", True),
                               "toast_sound_enabled": user_settings.get("toast_sound_enabled", False),
                               "work_duration_min": user_settings.get("work_duration_min", 20),
                               "rest_duration_sec": user_settings.get("rest_duration_sec", 20)
                           })
                        else:
                           # Rest session ended -> Work session starts
                           self.timer_state["state"] = "work"
                           duration = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60
                           self.timer_state["time_remaining"] = duration
                           self.timer_state["end_time"] = now + duration
                           
                           decky.logger.info("Steam Deck Eye Timer: Rest phase completed, starting work interval")
                           # Trigger rest ended event on the frontend React listener
                           await decky.emit("sd_eye_timer_rest_ended", {
                               "volume": user_settings.get("volume", 80),
                               "sound_choice": user_settings.get("sound_choice", "melodic_chime"),
                               "sound_enabled": user_settings.get("sound_enabled", True),
                               "notification_enabled": user_settings.get("notification_enabled", True),
                               "toast_sound_enabled": user_settings.get("toast_sound_enabled", False),
                               "work_duration_min": user_settings.get("work_duration_min", 20),
                               "rest_duration_sec": user_settings.get("rest_duration_sec", 20)
                           })
                        
                        await self._save_timer_state()
                        await decky.emit("sd_eye_timer_state_changed", await self.get_state())
                    else:
                        # Dispatch small periodic ticks every 1 second to update QAM display
                        await decky.emit("sd_eye_timer_tick", {
                            "time_remaining": self.timer_state["time_remaining"],
                            "state": self.timer_state["state"]
                        })
                
                await asyncio.sleep(1)
        except asyncio.CancelledError:
            decky.logger.info("Steam Deck Eye Timer: Timer task cancelled successfully")

    async def _suspend_monitor(self):
        """Monitors system clocks for time jumps, resetting active timers on Deck wake-up."""
        decky.logger.info("Steam Deck Eye Timer: Suspend monitor running")
        self.last_tick = time.time()
        
        while True:
            try:
                await asyncio.sleep(1)
                now = time.time()
                
                # If time jumped by > 5 seconds, the Deck was suspended/sleeping
                if now - self.last_tick > 5:
                    decky.logger.info(f"Steam Deck Eye Timer: Resume from suspend detected (jumped {now - self.last_tick:.1f}s)")
                    
                    if self.timer_state["active"]:
                        decky.logger.info("Steam Deck Eye Timer: Resetting countdown back to start of work session on system resume")
                        user_settings = await self._get_settings()
                        
                        self.timer_state["paused"] = False
                        self.timer_state["state"] = "work"
                        duration = 3 if user_settings.get("test_mode", False) else user_settings.get("work_duration_min", 20) * 60
                        self.timer_state["time_remaining"] = duration
                        self.timer_state["end_time"] = now + duration
                        
                        await self._save_timer_state()
                        await decky.emit("sd_eye_timer_state_changed", await self.get_state())
                        
                self.last_tick = now
            except asyncio.CancelledError:
                break
            except Exception as e:
                decky.logger.error(f"Steam Deck Eye Timer: Suspend monitor error: {e}")
