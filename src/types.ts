export interface PluginSettings {
    work_duration_min: number;
    rest_duration_sec: number;
    notification_enabled: boolean;
    toast_sound_enabled: boolean;
    sound_enabled: boolean;
    sound_choice: string;
    volume: number;
    test_mode: boolean;
}

export interface TimerState {
    active: boolean;
    paused: boolean;
    state: 'work' | 'rest';
    time_remaining: number;
    settings: PluginSettings;
}

export interface TimerTickEvent {
    time_remaining: number;
    state: 'work' | 'rest';
}

export interface TimerCompletedEvent {
    volume: number;
    sound_choice: string;
    sound_enabled: boolean;
    notification_enabled: boolean;
    toast_sound_enabled: boolean;
    work_duration_min: number;
    rest_duration_sec: number;
}
