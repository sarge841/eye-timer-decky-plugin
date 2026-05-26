import { definePlugin, toaster, addEventListener, removeEventListener } from "@decky/api";
import { staticClasses } from "@decky/ui";
import { FaEye } from "react-icons/fa";
import { EyeTimerPanel } from "./components/EyeTimerPanel";
import { playSelectedSound } from "./utils/sounds";
import { TimerCompletedEvent } from "./types";

export default definePlugin(() => {
    // Event handler when the work duration completes (time to rest eyes!)
    const handleWorkEnded = (event: TimerCompletedEvent) => {
        console.log("[EyeTimer] Work ended event received:", event);

        // Play the chime audio alert if enabled
        if (event.sound_enabled) {
            playSelectedSound(event.sound_choice || "zen_bell", event.volume);
        }

        // Show SteamOS corner notification if enabled
        if (event.notification_enabled) {
            toaster.toast({
                title: "⏰ Rest Your Eyes!",
                body: `Look 20 feet away for ${event.rest_duration_sec}s after your ${event.work_duration_min}m game session.`
                /*
                  NOTE: Silencing SteamOS notification sounds programmatically is currently 
                  ignored by the Steam Client. As a workaround, if users want silent notifications, 
                  they must turn off "Corner Notifications" entirely in settings.
                  
                  playSound: event.toast_sound_enabled,
                  sound: event.toast_sound_enabled ? 1 : 0,
                  play_sound: event.toast_sound_enabled
                */
            });
        }
    };

    // Event handler when the rest duration completes (time to go back to gaming!)
    const handleRestEnded = (event: TimerCompletedEvent) => {
        console.log("[EyeTimer] Rest ended event received:", event);

        // Play the chime audio alert if enabled
        if (event.sound_enabled) {
            playSelectedSound(event.sound_choice || "melodic_chime", event.volume);
        }

        // Show SteamOS corner notification if enabled
        if (event.notification_enabled) {
            toaster.toast({
                title: "💪 Rest Complete!",
                body: `Back to gaming! Next rest in ${event.work_duration_min}m.`
                /*
                  NOTE: Silencing SteamOS notification sounds programmatically is currently 
                  ignored by the Steam Client. As a workaround, if users want silent notifications, 
                  they must turn off "Corner Notifications" entirely in settings.

                  playSound: event.toast_sound_enabled,
                  sound: event.toast_sound_enabled ? 1 : 0,
                  play_sound: event.toast_sound_enabled
                */
            });
        }
    };

    // Register backend transition event listeners
    addEventListener('sd_eye_timer_work_ended', handleWorkEnded);
    addEventListener('sd_eye_timer_rest_ended', handleRestEnded);

    return {
        name: "Steam Deck Eye Timer",
        titleView: (
            <div className={staticClasses.Title} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FaEye size={18} />
                Eye Timer
            </div>
        ),
        content: <EyeTimerPanel />,
        icon: <FaEye />,
        alwaysRender: true, // Crucial: Keeps the frontend listening and active in the background

        onDismount: () => {
            // Unregister event listeners on dismount to prevent memory leaks
            removeEventListener('sd_eye_timer_work_ended', handleWorkEnded);
            removeEventListener('sd_eye_timer_rest_ended', handleRestEnded);
            console.log("[EyeTimer] Plugin dismounted cleanly");
        }
    };
});
