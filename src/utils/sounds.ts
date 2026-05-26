// Audio synthesis utilities for Steam Deck Eye Timer
// Utilizes native Web Audio API for highly robust and lightweight chimes

let audioCtx: AudioContext | null = null;

/**
 * Lazily initialize and return the AudioContext instance
 */
function getAudioContext(): AudioContext {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    // Resume context if suspended (common browser security policy)
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

/**
 * Zen Bell: A beautiful metallic chime that decays slowly, simulating a singing bowl
 */
function playZenBell(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.4;

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(gainVal, now + 0.03); // Quick strike
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 2.5); // Warm, slow decay

    // Layer multiple sine waves to create rich metallic bell harmonics
    const harmonics = [
        { mult: 1.00, gain: 1.0 },
        { mult: 2.00, gain: 0.5 },
        { mult: 2.50, gain: 0.35 },
        { mult: 3.00, gain: 0.2 },
        { mult: 4.00, gain: 0.1 }
    ];
    
    const baseFreq = 440; // A4 node

    const oscs = harmonics.map(h => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * h.mult, now);

        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(h.gain, now);

        osc.connect(oscGain);
        oscGain.connect(gainNode);
        return osc;
    });

    gainNode.connect(ctx.destination);

    oscs.forEach(osc => {
        osc.start(now);
        osc.stop(now + 2.5);
    });
}

/**
 * Melodic Chime: An ascending 3-note major chord, perfect for announcing work resuming
 */
function playMelodicChime(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 major triad
    const noteDuration = 0.45;
    const gainVal = (volume / 100) * 0.35;

    notes.forEach((freq, idx) => {
        const triggerTime = now + idx * 0.15; // Offset start of each note
        const osc = ctx.createOscillator();
        osc.type = 'triangle'; // Softer, warmer square wave variant
        osc.frequency.setValueAtTime(freq, triggerTime);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, triggerTime);
        gainNode.gain.linearRampToValueAtTime(gainVal, triggerTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, triggerTime + noteDuration);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(triggerTime);
        osc.stop(triggerTime + noteDuration);
    });
}

/**
 * Double Beep: Two crisp and clean classic digital warning beeps
 */
function playDoubleBeep(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.25;

    const beepTimes = [now, now + 0.18];
    const duration = 0.08;

    beepTimes.forEach(t => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, t); // B5 note

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, t);
        gainNode.gain.linearRampToValueAtTime(gainVal, t + 0.01);
        gainNode.gain.setValueAtTime(gainVal, t + duration - 0.01);
        gainNode.gain.linearRampToValueAtTime(0.0001, t + duration);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + duration + 0.02);
    });
}

/**
 * Generic oscillator player utility
 */
function playOscillator(
    ctx: AudioContext,
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    volumeGain: number,
    outputNode: AudioNode
) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(volumeGain, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gainNode);
    gainNode.connect(outputNode);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
}

/**
 * Retro Arcade: Upward arpeggio sequence simulating nostalgic arcade game sounds (replaces digital chirp)
 */
function playRetroArcade(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.22;

    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C4, E4, G4, C5, E5, G5, C6 arpeggio
    const noteDur = 0.07;
    const spacing = 0.045;

    notes.forEach((freq, idx) => {
        const t = now + idx * spacing;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, t);
        gainNode.gain.linearRampToValueAtTime(gainVal, t + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t + noteDur);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + noteDur + 0.02);
    });
}

/**
 * Menacing: Dynamic translated low bass and stepping triangle alarms (octave higher, boosted volume)
 */
function playHd2Alarm(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.18 * 8.0; // 2x volume boost

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(gainVal, now);
    masterGain.connect(ctx.destination);

    const step1 = 5;
    const step1duration = 0.75;
    const step2duration = 0.75;
    const shape = 'triangle';
    
    // Octave higher array
    const notes = [220, 233, 220, 262, 247, 233, 262, 247];
    notes.forEach((freq, i) => {
        let startTime = 0;
        let duration = 0;
        if (i <= step1) {
            startTime = now + (i * 0.20);
            duration = step1duration;
        } else {
            startTime = now + ((i - step1) * 0.10) + (step1 * 0.20);
            duration = step2duration;
        }
        playOscillator(ctx, freq, shape, startTime, duration, 0.8, masterGain);
    });
}

/**
 * Cyber Alarm: Fast dual frequency sweeping saw alert
 */
function playCyberAlert(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.16;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(gainVal, now);
    masterGain.connect(ctx.destination);

    for (let i = 0; i < 2; i++) {
        const startTime = now + i * 0.6;
        const duration = 0.45;

        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(330, startTime);
        osc.frequency.linearRampToValueAtTime(440, startTime + duration * 0.5);
        osc.frequency.linearRampToValueAtTime(330, startTime + duration);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(1.0, startTime + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(gainNode);
        gainNode.connect(masterGain);

        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
    }
}

/**
 * Morning Breeze: Gentle major 7th arpeggios simulating a soothing breeze
 */
function playMorningBreeze(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.22;

    const notes = [349.23, 440.00, 523.25, 659.25, 783.99]; // F4, A4, C5, E5, G5
    notes.forEach((freq, idx) => {
        const t = now + idx * 0.22;
        const duration = 1.6;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, t);
        gainNode.gain.linearRampToValueAtTime(gainVal, t + 0.08);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t + duration);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + duration + 0.05);
    });
}

/**
 * Sonar Ping: Clean high frequency submarine style echoing sonar beep
 */
function playSonarPing(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.28;
    const duration = 2.0;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + duration * 0.8);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(gainVal, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.05);
}

/**
 * Echoing Gong: Deep resonant metallic gong with subtle beaten wobble effect
 */
function playEchoingGong(volume: number) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const gainVal = (volume / 100) * 0.45 * 2.0; // This is a quiet one so gotta increase the volume
    const duration = 3.0;

    const baseFreq = 98.00; // G2 note
    
    const partials = [
        { mult: 1.0, type: 'triangle' as OscillatorType, gain: 1.0 },
        { mult: 1.5, type: 'sine' as OscillatorType, gain: 0.6 },
        { mult: 2.1, type: 'sine' as OscillatorType, gain: 0.4 },
        { mult: 3.2, type: 'sine' as OscillatorType, gain: 0.2 },
        { mult: 4.6, type: 'sine' as OscillatorType, gain: 0.1 }
    ];

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(gainVal, now + 0.05);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    masterGain.connect(ctx.destination);

    partials.forEach(p => {
        const osc = ctx.createOscillator();
        osc.type = p.type;
        osc.frequency.setValueAtTime(baseFreq * p.mult, now);

        const lfo = ctx.createOscillator();
        lfo.frequency.value = 6.0; // 6Hz heartbeat wobble
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 2.0;

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const partialGain = ctx.createGain();
        partialGain.gain.setValueAtTime(p.gain, now);

        osc.connect(partialGain);
        partialGain.connect(masterGain);

        lfo.start(now);
        osc.start(now);

        lfo.stop(now + duration);
        osc.stop(now + duration);
    });
}

/**
 * Play a static MP3 file served from the plugin's dist directory (fallback)
 */
function playMp3File(soundFile: string, volume: number) {
    const directoryPath = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
    try {
        const audio = new Audio(directoryPath + soundFile);
        audio.volume = Math.max(0, Math.min(1, volume / 100));
        audio.play().catch(e => console.error('[EyeTimer] MP3 playback failed:', e));
    } catch (e) {
        console.error('[EyeTimer] MP3 element creation error:', e);
    }
}

/**
 * Public method to trigger the chosen sound
 * @param soundChoice Name of synthesized sound or fallback filename
 * @param volume Vol level from 0 to 100
 */
export function playSelectedSound(soundChoice: string, volume: number) {
    if (volume <= 0) return;

    console.log(`[EyeTimer] Playing sound: ${soundChoice} at volume: ${volume}`);
    
    switch (soundChoice) {
        case 'zen_bell':
            playZenBell(volume);
            break;
        case 'melodic_chime':
            playMelodicChime(volume);
            break;
        case 'double_beep':
            playDoubleBeep(volume);
            break;
        case 'retro_arcade':
            playRetroArcade(volume);
            break;
        case 'hd2_alarm':
            playHd2Alarm(volume);
            break;
        case 'cyber_alert':
            playCyberAlert(volume);
            break;
        case 'morning_breeze':
            playMorningBreeze(volume);
            break;
        case 'sonar_ping':
            playSonarPing(volume);
            break;
        case 'echoing_gong':
            playEchoingGong(volume);
            break;
        default:
            // If the sound choice matches a file (e.g. "alarm.mp3"), play as MP3
            if (soundChoice.endsWith('.mp3') || soundChoice.endsWith('.wav') || soundChoice.endsWith('.ogg')) {
                playMp3File(soundChoice, volume);
            } else {
                // Default fallback
                playZenBell(volume);
            }
            break;
    }
}
