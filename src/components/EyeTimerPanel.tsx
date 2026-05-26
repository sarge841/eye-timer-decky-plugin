import { useState, useEffect } from "react";
import {
    PanelSection,
    PanelSectionRow,
    ToggleField,
    SliderField,
    Dropdown,
    ButtonItem,
    Focusable,
    Button
} from "@decky/ui";
import { addEventListener, removeEventListener, callable } from "@decky/api";
import { FaPlay, FaPause, FaUndo, FaForward, FaVolumeUp, FaEye } from "react-icons/fa";
import { TimerState, PluginSettings } from "../types";
import { playSelectedSound } from "../utils/sounds";

// Backend API Callables
const getStateCall = callable<[], TimerState>('get_state');
const startTimerCall = callable<[], TimerState>('start_timer');
const pauseTimerCall = callable<[], TimerState>('pause_timer');
const resetTimerCall = callable<[], TimerState>('reset_timer');
const skipPhaseCall = callable<[], TimerState>('skip_phase');
const saveSettingsCall = callable<[PluginSettings], TimerState>('save_settings');

const SOUND_OPTIONS = [
    { data: 'zen_bell', label: 'Zen Bell' },
    { data: 'melodic_chime', label: 'Melodic Chime' },
    { data: 'double_beep', label: 'Double Beep' },
    { data: 'retro_arcade', label: 'Retro Arcade' },
    { data: 'hd2_alarm', label: 'Menacing' },
    { data: 'cyber_alert', label: 'Cyber Alert' },
    { data: 'morning_breeze', label: 'Morning Breeze' },
    { data: 'sonar_ping', label: 'Sonar Ping' },
    { data: 'echoing_gong', label: 'Echoing Gong' },
    { data: 'alarm.mp3', label: 'Classic Alarm (File)' }
];

export function EyeTimerPanel() {
    const [state, setState] = useState<TimerState | null>(null);

    // Initial load and event listeners registration
    useEffect(() => {
        // Fetch current backend state
        getStateCall().then(setState).catch(err => {
            console.error("[EyeTimer] Failed to get initial state:", err);
        });

        // Listen for backend-emitted tick updates and state transitions
        const handleStateChanged = (newState: TimerState) => {
            setState(newState);
        };

        const handleTick = (tickData: { time_remaining: number; state: 'work' | 'rest' }) => {
            setState(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    time_remaining: tickData.time_remaining,
                    state: tickData.state
                };
            });
        };

        addEventListener('sd_eye_timer_state_changed', handleStateChanged);
        addEventListener('sd_eye_timer_tick', handleTick);

        return () => {
            removeEventListener('sd_eye_timer_state_changed', handleStateChanged);
            removeEventListener('sd_eye_timer_tick', handleTick);
        };
    }, []);

    if (!state) {
        return (
            <div style={{ padding: '16px', textAlign: 'center', color: '#888888' }}>
                Loading Eye Timer...
            </div>
        );
    }

    const isWork = state.state === 'work';
    const activeRunning = state.active && !state.paused;

    // Premium visual themes based on state
    const statusColor = !state.active ? '#9e9e9e' : (state.paused ? '#e69900' : (isWork ? '#00d2ff' : '#00e676'));
    const statusGlow = !state.active ? 'none' : (state.paused ? '0 0 12px #e6990044' : (isWork ? '0 0 12px #00d2ff44' : '0 0 12px #00e67644'));

    const formatTime = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const handleStartPause = async () => {
        try {
            if (activeRunning) {
                const newState = await pauseTimerCall();
                setState(newState);
            } else {
                const newState = await startTimerCall();
                setState(newState);
            }
        } catch (err) {
            console.error("[EyeTimer] Action error (Start/Pause):", err);
        }
    };

    const handleReset = async () => {
        try {
            const newState = await resetTimerCall();
            setState(newState);
        } catch (err) {
            console.error("[EyeTimer] Action error (Reset):", err);
        }
    };

    const handleSkip = async () => {
        try {
            const newState = await skipPhaseCall();
            setState(newState);
        } catch (err) {
            console.error("[EyeTimer] Action error (Skip):", err);
        }
    };

    const handleUpdateSetting = async (key: keyof PluginSettings, value: any) => {
        if (!state) return;
        try {
            const newSettings: PluginSettings = {
                ...state.settings,
                [key]: value
            };
            const newState = await saveSettingsCall(newSettings);
            setState(newState);
        } catch (err) {
            console.error(`[EyeTimer] Failed to save setting ${key}:`, err);
        }
    };

    const handleTestSound = () => {
        if (!state) return;
        playSelectedSound(state.settings.sound_choice, state.settings.volume);
    };

    return (
        <div>
            {/* Visual Glassmorphic Status Header */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px 16px',
                margin: '12px 16px',
                backgroundColor: '#ffffff08',
                borderRadius: '16px',
                border: `2px solid ${statusColor}33`,
                boxShadow: statusGlow,
                textAlign: 'center',
                gap: '8px',
                transition: 'all 0.25s ease-in-out'
            }}>
                <span style={{
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: statusColor,
                    textTransform: 'uppercase',
                    letterSpacing: '1.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                }}>
                    <FaEye size={12} />
                    {!state.active ? 'Inactive' : (state.paused ? 'Paused' : (isWork ? 'Gaming Time' : 'Resting Eyes'))}
                </span>
                <span style={{
                    fontSize: '36px',
                    fontWeight: 'bold',
                    color: '#ffffff',
                    fontFamily: 'monospace',
                    letterSpacing: '1px',
                    margin: '4px 0'
                }}>
                    {formatTime(state.time_remaining)}
                </span>
                <span style={{
                    fontSize: '11px',
                    color: '#888888',
                    lineHeight: '1.4',
                    maxWidth: '90%'
                }}>
                    {!state.active 
                        ? 'Protect your vision: start the timer' 
                        : (isWork 
                            ? 'Play games! Look away when work ends.' 
                            : 'Look 20 feet away to relax your eyes now!')}
                </span>
            </div>

            {/* Quick Actions Panel */}
            <PanelSection>
                <Focusable flow-children="row" style={{ display: 'flex', gap: '8px', padding: '0 16px 8px 16px' }}>
                    <Button
                        onClick={handleStartPause}
                        style={{ flex: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '32px', minWidth: 0, padding: 0 }}
                    >
                        {activeRunning ? (
                            <>
                                <FaPause size={10} style={{ marginRight: 6 }} />
                                Pause
                            </>
                        ) : (
                            <>
                                <FaPlay size={10} style={{ marginRight: 6 }} />
                                Start
                            </>
                        )}
                    </Button>

                    {state.active && (
                        <>
                            <Button
                                onClick={handleSkip}
                                style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '32px', minWidth: 0, padding: 0 }}
                            >
                                <FaForward size={10} />
                            </Button>
                            <Button
                                onClick={handleReset}
                                style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '32px', minWidth: 0, padding: 0 }}
                            >
                                <FaUndo size={10} />
                            </Button>
                        </>
                    )}
                </Focusable>
            </PanelSection>

            {/* Settings Customization Panel */}
            <PanelSection title="Timer Configuration">
                {/* Notification Settings */}
                <PanelSectionRow>
                    <ToggleField
                        label="Corner Notifications"
                        description="Display SteamOS popups in the corner when rests start/end"
                        checked={state.settings.notification_enabled}
                        onChange={(checked) => handleUpdateSetting('notification_enabled', checked)}
                    />
                </PanelSectionRow>

                {state.settings.notification_enabled && (
                    <PanelSectionRow>
                        <ToggleField
                            label="Notification Sounds"
                            description="Play the standard SteamOS notification sound for toasts"
                            checked={state.settings.toast_sound_enabled}
                            onChange={(checked) => handleUpdateSetting('toast_sound_enabled', checked)}
                        />
                    </PanelSectionRow>
                )}

                {/* Test Mode */}
                <PanelSectionRow>
                    <ToggleField
                        label="Fast Test Mode"
                        description="Forces 3s work / 3s rest loops for quick validation"
                        checked={state.settings.test_mode}
                        onChange={(checked) => handleUpdateSetting('test_mode', checked)}
                    />
                </PanelSectionRow>

                {/* Durations */}
                <PanelSectionRow>
                    <SliderField
                        label="Work (Game) Duration"
                        description={state.settings.test_mode ? "3 seconds (Test Mode)" : `${state.settings.work_duration_min} minutes`}
                        value={state.settings.work_duration_min}
                        min={5}
                        max={60}
                        step={5}
                        disabled={state.settings.test_mode}
                        onChange={(val) => handleUpdateSetting('work_duration_min', val)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <SliderField
                        label="Rest Duration"
                        description={state.settings.test_mode ? "3 seconds (Test Mode)" : `${state.settings.rest_duration_sec} seconds`}
                        value={state.settings.rest_duration_sec}
                        min={10}
                        max={60}
                        step={5}
                        disabled={state.settings.test_mode}
                        onChange={(val) => handleUpdateSetting('rest_duration_sec', val)}
                    />
                </PanelSectionRow>
            </PanelSection>

            <PanelSection title="Audio Configuration">
                {/* Play Sound Toggle */}
                <PanelSectionRow>
                    <ToggleField
                        label="Play Audio Alerts"
                        description="Play audio notifications on phase transitions"
                        checked={state.settings.sound_enabled}
                        onChange={(checked) => handleUpdateSetting('sound_enabled', checked)}
                    />
                </PanelSectionRow>

                {state.settings.sound_enabled && (
                    <>
                        {/* Sound Select Dropdown */}
                        <PanelSectionRow>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', padding: '0 4px' }}>
                                <span style={{ fontSize: '12px', color: '#888888' }}>Chime Melody</span>
                                <Dropdown
                                    rgOptions={SOUND_OPTIONS}
                                    selectedOption={state.settings.sound_choice}
                                    onChange={(opt) => handleUpdateSetting('sound_choice', opt.data as string)}
                                />
                            </div>
                        </PanelSectionRow>

                        {/* Volume Level */}
                        <PanelSectionRow>
                            <SliderField
                                label="Melody Volume"
                                description={`${state.settings.volume}%`}
                                value={state.settings.volume}
                                min={0}
                                max={100}
                                step={5}
                                icon={<FaVolumeUp size={14} />}
                                onChange={(val) => handleUpdateSetting('volume', val)}
                            />
                        </PanelSectionRow>

                        {/* Test Sound Trigger */}
                        <PanelSectionRow>
                            <ButtonItem
                                layout="below"
                                onClick={handleTestSound}
                            >
                                Test Chosen Chime
                            </ButtonItem>
                        </PanelSectionRow>
                    </>
                )}
            </PanelSection>
        </div>
    );
}
