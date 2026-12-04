/*
 * Piano Keys - overtake module
 *
 * Turns Move's 4x8 pad grid into two octaves of piano keyboard:
 *   row 4 (top)   : black keys  -  C# D# -  F# G# A# -
 *   row 3         : white keys  C  D  E  F  G  A  B  C   (octave B, one octave up)
 *   row 2         : black keys  -  C# D# -  F# G# A# -
 *   row 1 (bottom): white keys  C  D  E  F  G  A  B  C   (octave A)
 * Unused positions (between E-F and B-C) stay dark.
 *
 * Notes are sent on one or more chosen MIDI channels (or, with Ch = Auto, on the channel of the
 * track selected on Move: track N = channel N) to Move's own tracks (cable-2 injection), to the
 * USB-A port, or to both. The track is only ever changed with the track buttons, never by a
 * channel setting.
 * On start the selected track's button is pressed on Move's behalf, so Move leaves
 * Session mode and enters Note mode on that track.
 *
 * LEDs: module.json has skip_led_clear, so Schwung leaves Move's LEDs alone on start (and starts the
 * module at once); the module itself clears only the knob rings (also after every track change, as
 * Move redraws them then) and the step icons and paints the
 * pads, the steps and the knob bank buttons. The track buttons, Play / Record and everything else
 * stay Move's. To keep Move's repaints (the playhead, played notes) from flickering over the module's
 * pads, steps and Left / Right buttons, the module runs in a Schwung co-run for its whole life that
 * strips Move's LED writes (CC / note and RGB sysex) for just those groups (see beginBaseCoRun). On exit the module first turns off every LED it
 * manages (pads, steps, bank buttons), as Move only sends the LEDs that change; then Move is put
 * into Session mode and back into Note mode on the selected track (Menu, then the track button, on
 * Move's behalf), which makes it repaint its pads and steps.
 *
 * Controls:
 *   Track buttons 1-4   select that Move track (Move lights them itself; the bottom row of the
 *                       screen shows "Track: N"). With Ch = Auto the channel follows the track;
 *                       with fixed channels they stay as set. Holding one for 1 s returns the
 *                       channel to Auto (the track's channel follows it again)
 *   Left / Right        knob bank L / R (starts on L, back to L on a Set change); the 8 knobs
 *                       send the CCs of the active bank; the button of the active bank is lit.
 *                       The knob screen stays open on a bank change and shows the new bank's values
 *   Step buttons 1-16   toggle channels 1-16 on/off on release (switching the only active channel
 *                       off goes back to Auto); holding one for 1 s at once leaves only
 *                       that channel on (also from Auto); every active channel gets
 *                       notes, aftertouch and knob CCs. Active steps are lit (with Ch = Auto the
 *                       step of the selected track's channel).
 *                       A note-on arriving on the external MIDI input flashes the step of its
 *                       channel green (bright on an active step, dim on an inactive one).
 *   Up / Down           octave (lowest note shifts by 12)
 *   Jog turn            move the highlighted (inverted) label: Preset / Ch / From / Prg / Out / AT
 *   [Help] (top right)  selectable with the jog; click opens a short button list, the jog scrolls it
 *                       line by line, click (or Back) closes it
 *   Jog click           toggle editing: the value of the highlighted label becomes active and
 *                       the jog changes it (Preset = 0-9: stores the current settings and loads
 *                       the chosen preset, no program change is sent; From = lowest note, Prg = program change 0-127)
 *                       Out = output target, AT = pad pressure: Off / Poly AT / Channel AT /
 *                       CC1 / CC2 ... CC127 (pressure sent as that CC)
 *   Menu (Note/Session) Tools screen for the Set (or, when the knob screen is shown, for that knob):
 *                       Rename (Schwung's on-screen keyboard), Reset (asks for a jog click to confirm,
 *                       Back / jog turn / Menu cancels), All notes off (CC 123 on all channels to the
 *                       selected output(s)) and Black layout (a jog click toggles C# on the second pad
 *                       (2, default) or on the first pad (1, one more black key fits)). Jog turn picks,
 *                       jog click runs, Back or Menu closes; touching a knob or pressing
 *                       Capture / Undo / Mute / Delete closes it. The last row, Move mode, starts the
 *                       Move mode (below), like holding Menu for 0.8 s
 *   Move mode           everything except the pads, Menu and Up / Down goes to Move (co-run: screen,
 *                       knobs, track buttons, Back, steps, Shift, transport, ...), so Move can be used
 *                       with the module's pads. Holding Menu leaves it; a Menu tap exits the module as
 *                       Back does and presses Menu on Move's behalf (Session mode). Shift + Step 1 / 9 /
 *                       13 and Sample do the same with their own button. The module's screen shows
 *                       "Move mode on / Hold Menu: back / Tap Menu: Session" for 2 s first; once Move
 *                       has the screen, the Session / Note switch and a press of the selected track's
 *                       button make Move repaint its pad and step LEDs, as on exit. Needs
 *                       Out = Move or Move+USB and a Schwung with shadow_corun_set_led_cede_mask
 *   Back                exit the module (in the Move mode Back belongs to Move)
 *   Play / Record       passed through to Move (module.json button_passthrough 85, 86), LEDs included
 *   Capture / Undo /    sent to Move only (not to USB), whatever the Ch setting, to the track selected
 *   Mute / Delete (X)   on Move, with Shift too (Shift is injected around the button, so Move's own
 *                       Shift variants work). The screen goes to Move (co-run) while the button is held
 *                       and for a moment after, so Move shows its own feedback; then the module's
 *                       screen returns. All notes off shows a notice for 2.5 s instead; a
 *                       lingering knob screen gets its 1.2 s again
 *   Knobs 1-8           send MIDI CC (bank L default CC 71-78, bank R CC 79-86, relative -> absolute 0..127)
 *   Knob touch (Ch = Auto and Out = Move or Move+USB): the knobs and the screen go to Move (co-run
 *                       with Move's native editor), the knob does its native job on the selected
 *                       track. Back, a jog turn or click, or NATIVE_HOLD_MS after the last release
 *                       returns (the LEDs under the knobs are cleared). Shift + touch opens the
 *                       module's own knob screen instead (below), which stays while Shift is held
 *   Back                a Back within 1 s of any screen going away (knob screen, notice, help, Tools,
 *                       reset question, name keyboard, Move's screen) is ignored, so it does not
 *                       exit the module
 *   Knob touch          the knob screen replaces the main screen while the knob is held and for 1.2 s
 *                       after: Name / Ch / CC / Value of that knob. Jog turn picks the row, jog click
 *                       edits it ("(editing)" top right; Name opens the name keyboard instead).
 *                       While editing, touching another knob shows that knob and the jog keeps
 *                       changing the same row. Back leaves editing. Ch: Pad = the channels the pads
 *                       play on, or one fixed channel 1-16 for that knob. Names and channels are
 *                       saved per knob and per Set
 *
 * Each of the 10 presets keeps Ch, From, Prg, Out, AT, the knob CC numbers, names, channels and values
 * (new CC or Set reset: 64). Knob values are written to disk on a Set change or on exit, not on
 * every turn. Presets are saved to disk and restored on start.
 */

import {
    MidiNoteOn, MidiNoteOff, MidiCC, MidiPC, MidiPolyAftertouch, MidiChAftertouch, MidiCCOn, MidiCCOff,
    MoveShift, MoveMenu, MoveBack, MoveCapture, MoveUndo, MoveMute, MoveDelete, MoveKnob1, MoveKnob1Touch, MoveStep1,
    MoveMainKnob, MoveMainButton, MoveUp, MoveDown, MoveLeft, MoveRight,
    MoveRow1, MoveRow4,
    MovePads, White, Black, Green, LightMagenta, DarkMutedTeal
} from '/data/UserData/schwung/shared/constants.mjs';

import {
    isNoiseMessage, isCapacitiveTouchMessage,
    setLED, setButtonLED, invalidateLedCache, decodeDelta
} from '/data/UserData/schwung/shared/input_filter.mjs';

import { announce } from '/data/UserData/schwung/shared/screen_reader.mjs';

import {
    openTextEntry, closeTextEntry, isTextEntryActive, handleTextEntryMidi, tickTextEntry, drawTextEntry
} from '/data/UserData/schwung/shared/text_entry.mjs';

const WHITE_KEY_COLOR = White;
const BLACK_KEY_COLOR = LightMagenta;   /* palette #FF2BD4 (magenta) */
const PRESSED_COLOR = Green;    /* palette #00FF00 (green) */
const MIDI_IN_FLASH_ACTIVE = Green;   /* step LED flash on incoming notes: bright green on an active channel */
const MIDI_IN_FLASH_IDLE = DarkMutedTeal;   /* palette #276622 (dim green) on an inactive channel */
const MIDI_IN_FLASH_MS = 100;

const FIRST_PAD = MovePads[0];
const FIRST_STEP = MoveStep1;   /* step buttons 1-16 = notes 16..31 */
const PAD_COUNT = 32;
const STEP_COUNT = 16;
const CHANNEL_COUNT = 16;        /* one step button per MIDI channel */
const MIDI_MAX = 127;
const BASE_NOTE = 48;            /* lowest C at octave offset 0 */
const FROM_MIN = 0;              /* lowest note of the keyboard */
const FROM_MAX = 96;
const LEDS_PER_FRAME = 16;
/* The host ticks at 500 Hz (every 2 ms); the LEDs are updated once per LED_INTERVAL_MS */
const LED_INTERVAL_MS = 8;
/* Move's firmware can overwrite pad LEDs when it plays the injected notes, so
   pad LEDs are re-sent continuously: slowly at rest, faster right after a pad event
   (per LED frame: 2 pads = the whole grid in ~130 ms; 16 pads for BOOST_FRAMES frames) */
const REFRESH_IDLE = 2;
const REFRESH_BOOST = 16;
const BOOST_FRAMES = 20;
/* Move's "Auto" MIDI-in channel plays whichever track is selected on Move, whatever the
   channel number. The module owns the track buttons, so it presses them on Move's behalf */
const TRACK_PRESS_MS = 40;
const TRACK_RETRY_MS = 250;
const TRACK_MAX_TRIES = 4;
const TRACK_IGNORE_MS = 400;     /* ignore echoes of our own injected track press */
const TRACK_ECHO_MS = 30;        /* a track button release this soon after our injected release may be its echo */
const AUTO_POLL_MS = 30;         /* how often Move's selected track is re-read */
const DRAW_INTERVAL_MS = 64;     /* display redraw rate cap (~16 Hz, the rate the host pushes the screen) */
const RIGHT_COL_X = 64;          /* left edge of the Ch and Prg items: screen center */
const ITEM_GAP = 3;              /* pixels between an item's label and value */
/* LEDs re-sent round-robin in case Move overwrites them: 16 steps + the Left / Right buttons */
const AUX_LED_COUNT = 18;
const AUX_REFRESH_PER_FRAME = 2;
/* The Left / Right buttons have white LEDs (brightness 0-127): lit = the knob bank is active */
const BANK_LED_ON = 124;
const BANK_LED_OFF = Black;

/* Semitone offsets within one octave's pair of rows; null = unused pad */
const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12];
/* Black key layouts: 0 = C# on the first pad of the row (one more black key fits),
   1 = C# on the second pad (default), so the black keys sit between the white keys like on a piano */
const BLACK_OFFSETS = [
    [1, 3, null, 6, 8, 10, null, 13],
    [null, 1, 3, null, 6, 8, 10, null]
];
const LAYOUT_COUNT = BLACK_OFFSETS.length;
const DEFAULT_BLACK_LAYOUT = 1;

const ALL_NOTES_OFF_CC = 123;
const NOTICE_MS = 2500;          /* how long a notice stays on screen */
const KNOB_COUNT = 8;
const KNOB_CC_FIRST = MoveKnob1; /* MoveKnob1..MoveKnob8 = CC 71..78 */
const KNOB_TOUCH_FIRST = MoveKnob1Touch;   /* knob touch = notes 0..7 */
const KNOB_BANKS = 2;            /* Left = bank L, Right = bank R */
const KNOB_TOTAL = KNOB_COUNT * KNOB_BANKS;
const KNOB_BANK_SPOKEN = ['Left', 'Right'];
const KNOB_START_VALUE = 64;
const DEFAULT_KNOB_CC = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86];
const MAX_KNOB_STEP = 8;
const KNOB_NAME_MAX = 14;        /* characters kept of a knob name */
/* Rows of the knob screen, in jog navigation order */
const KR_NAME = 0;
const KR_CH = 1;
const KR_CC = 2;
const KR_VALUE = 3;
const KNOB_ROW_COUNT = 4;
const KNOB_ROW_SPOKEN = ['Name', 'Channel', 'CC', 'Value'];
const INFO_HOLD_MS = 1200;
const STEP_HOLD_MS = 1000;       /* a step button held this long selects only its channel */
const STEP_DONE = -1;            /* stepDownAt value: the hold was already acted on */
const TRACK_HOLD_MS = 1000;      /* a track button held this long returns the channel to Auto */
const SAVE_DELAY_MS = 800;
const SETTINGS_DIR = '/data/UserData/schwung/piano-keys';
const SETTINGS_FILE = SETTINGS_DIR + '/settings.json';

const AT_OFF = 0;
const AT_POLY = 1;
const AT_CHANNEL = 2;
const AT_CC = 3;                 /* pressure sent as a MIDI CC instead */
const AT_NAMES = ['Off', 'Poly', 'Chan', 'CC'];
const AT_POLY_STATUS = MidiPolyAftertouch;
const AT_CHANNEL_STATUS = MidiChAftertouch;
const AT_SEND_INTERVAL_MS = 20;

const OUT_MOVE = 0;
const OUT_USB = 1;
const OUT_NAMES = ['Move', 'USB', 'Move+USB'];
const PROGRAM_STATUS = MidiPC;

/* Selectable display items, in jog navigation order */
const IT_PRESET = 0;
const IT_CHANNEL = 1;
const IT_FROM = 2;
const IT_PROGRAM = 3;
const IT_OUT = 4;
const IT_AT = 5;
const IT_HELP = 6;
const NAV_ORDER = [IT_HELP, IT_PRESET, IT_CHANNEL, IT_FROM, IT_PROGRAM, IT_OUT, IT_AT];
/* Buttons whose function cannot be changed on the jog-selectable main screen */
const HELP_LINES = [
    'Up/Down: octave',
    'Left/Right: bank (lit)',
    'Tracks 1-4: track',
    'Hold track: Ch Auto',
    'Steps 1-16: multi Ch',
    'Menu: tools',
    'Hold Menu: Move mode',
    'Knobs 1-8: send CC',
    'Touch knob: edit it',
    'Mute/X: to Move',
    'Capture/Undo: to Move',
    'Play/Rec: to Move',
    'Back: exit module'
];
const HELP_VISIBLE = 4;
const PRESET_COUNT = 10;
const NAME_MAX = 16;             /* characters kept of a typed Set name; all of them fit after "Set:" */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ITEM_NAMES = ['Preset', 'Channel', 'From', 'Program', 'Output', 'Aftertouch', 'Help'];
const OUT_SPOKEN = ['Move', 'USB', 'Move and USB'];
const AT_SPOKEN = ['Off', 'Polyphonic', 'Channel'];

let preset = 0;                  /* active preset 0..9 */
let navChannel = 0;              /* jog / step button position: 0 = Auto, 1..16 */
let channelMask = 0;             /* bit n = MIDI channel n+1; ignored in Auto mode */
let autoMode = true;             /* Ch = Auto: channel = the track selected on Move (track N = channel N) */
let fromNote = BASE_NOTE;        /* note of the lowest C key */
let program = 0;                 /* last program change value sent */
let selItem = IT_CHANNEL;        /* highlighted item */
let helpOpen = false;            /* help screen shown instead of the main screen */
let helpTop = 0;                 /* first visible help line */
let editing = false;             /* jog changes the value of selItem instead of moving the selection */
let output = OUT_MOVE;
let blackLayout = DEFAULT_BLACK_LAYOUT;             /* index into BLACK_OFFSETS; global, not part of a preset */
let resetPending = false;        /* Reset chosen in the Tools screen: waiting for the confirming jog click */
let resetKnobSlot = -1;          /* with resetPending: knob slot to reset; -1 = the whole Set */
let noticeLines = [];            /* message shown in place of the knob info */
let noticeUntil = 0;
let toolsOpen = false;           /* Tools screen shown (Menu) */
let toolsSel = 0;                /* highlighted tool */
let toolsKnob = -1;              /* knob the tools act on; -1 = the Set */
let pressureMode = AT_POLY;
let pressureCC = 1;              /* CC number used in AT_CC mode, 1..127 */
let shiftHeld = false;
let lastAutoChannel = 1;
let moveInfoAt = 0;
let moveInfoCache = null;
let lastDraw = 0;

let knobBank = 0;                /* active knob bank; always starts (and returns after a Set change) on L */
const knobCC = DEFAULT_KNOB_CC.slice();           /* bank * 8 + knob -> CC number */
const presets = [];                               /* stored settings of the inactive presets */
const presetNames = new Array(PRESET_COUNT).fill('');   /* preset -> Set name; '' = unnamed */
const knobValue = new Array(KNOB_TOTAL).fill(KNOB_START_VALUE); /* bank * 8 + knob -> last sent value of the active Set */
let knobValuesDirty = false;     /* knob values changed since the last save */
const knobTouched = new Array(KNOB_COUNT).fill(false);
const knobName = new Array(KNOB_TOTAL).fill('');  /* bank * 8 + knob -> name; '' = unnamed */
const knobChannel = new Array(KNOB_TOTAL).fill(0); /* bank * 8 + knob -> MIDI channel 1..16; 0 = the pad channels */
let lastKnob = -1;               /* knob shown on the knob screen */
let knobSel = KR_VALUE;          /* highlighted row of the knob screen */
let knobEditing = false;         /* jog changes the highlighted row instead of moving the selection */
let infoUntil = 0;               /* the knob screen stays until then after the last touch or jog action */
let exiting = false;
let exitAt = 0;
const EXIT_SETTLE_MS = 300;      /* wait after the track press so Move's repaint reaches the hardware */
const SESSION_SETTLE_MS = 250;   /* wait after switching Move to Session mode before the track press */
let exitSteps = [];              /* pending injected USB-MIDI packets {at, pkt} */
let repaintSteps = [];           /* the same for the repaint when the Move mode starts */

/* Move mode: everything except the pads, Menu, Up / Down and what is needed to watch Shift, the
   steps and Sample goes to Move (co-run). Menu is held to enter it and held to leave it; a tap in
   the Move mode exits the module and presses Menu on Move's behalf (Session mode) */
const MOVE_MODE_HOLD_MS = 800;
const MOVE_MODE_NOTICE_MS = 2000;   /* how long the module's screen tells how to come back before Move gets it */
const MENU_DONE = -1;            /* menuDownAt value: the press was already acted on */
const MOVE_SAMPLE_CC = 118;      /* Record / Sample button */
/* Shift + one of these steps, or Sample, would take Move away from its Note mode: the module
   exits (as Back does) and presses the button on Move's behalf instead */
const MOVE_EXIT_STEPS = [1, 9, 13];
let moveMode = false;
let moveModeStartAt = 0;         /* moveMode is on but the co-run starts only then (the notice is shown); 0 = running */
let menuDownAt = 0;              /* time Menu was pressed; 0 = not held, MENU_DONE = acted on */
let moveShiftOn = false;         /* Shift is held on Move's side (injected for a forwarded button, mirrored in Move mode) */
const moveStepsDown = new Set(); /* steps forwarded to Move and not yet released */
let saveAt = 0;
let lastSavedText = '';          /* what the settings file holds; an identical save is skipped */
let refreshCursor = 0;
let auxCursor = 0;
const midiInFlashUntil = new Array(CHANNEL_COUNT).fill(0);   /* channel 0-15 -> end of its step LED flash */
const stepDownAt = new Array(STEP_COUNT).fill(0);         /* step 0-15 -> time it was pressed; 0 = not held, STEP_DONE = hold done */
const trackDownAt = new Array(4).fill(0);   /* track 0-3 -> time its button was pressed; 0 = not held, STEP_DONE = hold done */
let trackSyncPending = false;
let forcedTrack = 0;             /* track 1-4 just picked with its button, not yet selected on Move; 0 = none */
let trackSyncTries = 0;
let trackSyncAt = 0;
let trackReleaseCC = -1;
let trackReleaseAt = 0;
let trackIgnoreUntil = 0;
let trackEchoUntil = 0;
let trackEchoPending = false;    /* the echo of our injected release is still expected */
let trackEchoesSeen = false;     /* Move's input shows our injected track presses back */
let boostFrames = 0;
let lastLedFrame = 0;

const pressure = new Array(PAD_COUNT).fill(0);   /* pad index -> latest pressure */
const pressureSent = new Array(PAD_COUNT).fill(0);
let channelSent = 0;
let channelSentMask = 0;
let channelSentCC = null;        /* CC used for the last send; null = channel pressure */
let lastPressureSend = 0;
let pressureDirty = false;

const held = new Array(PAD_COUNT).fill(null);   /* pad index -> {chs, note} */
const stepLit = new Array(STEP_COUNT).fill(-1);  /* last color sent per step LED */
const lit = new Array(PAD_COUNT).fill(-1);       /* last color sent per pad */
const bankLit = [-1, -1];                /* last brightness sent per bank button (Left, Right) */

/* Forget what was painted, so the next LED frame sends everything again */
function forgetLeds() {
    lit.fill(-1);
    stepLit.fill(-1);
    bankLit.fill(-1);
}

/* Pad index -> semitone offset from the base note, or null if unused */
function padOffset(padIndex) {
    const row = padIndex >> 3;
    const col = padIndex & 7;
    const table = (row & 1) ? BLACK_OFFSETS[blackLayout] : WHITE_OFFSETS;
    const rel = table[col];
    return rel === null ? null : rel + 12 * (row >> 1);
}

/* Pad -> note table, rebuilt only when From or the black key layout changed */
const padNotes = new Array(PAD_COUNT).fill(null);
let padNotesFrom = -1;
let padNotesLayout = -1;

function padNote(padIndex) {
    if (padNotesFrom !== fromNote || padNotesLayout !== blackLayout) {
        padNotesFrom = fromNote;
        padNotesLayout = blackLayout;
        for (let i = 0; i < PAD_COUNT; i++) {
            const offset = padOffset(i);
            const note = offset === null ? -1 : fromNote + offset;
            padNotes[i] = note >= 0 && note <= MIDI_MAX ? note : null;
        }
    }
    return padNotes[padIndex];
}

function padColor(padIndex) {
    if (padNote(padIndex) === null) return Black;
    if (held[padIndex]) return PRESSED_COLOR;
    return (padIndex >> 3) & 1 ? BLACK_KEY_COLOR : WHITE_KEY_COLOR;
}

/* Move's info from the host, read at most every AUTO_POLL_MS; null when unavailable */
function moveInfo() {
    if (typeof host_get_move_info !== 'function') return null;
    const now = Date.now();
    if (now - moveInfoAt >= AUTO_POLL_MS) {
        moveInfoAt = now;
        const info = host_get_move_info();
        moveInfoCache = info && info.valid ? info : null;
    }
    return moveInfoCache;
}

/* Track selected on Move, 0-3; -1 when not known */
function selectedMoveTrack() {
    const info = moveInfo();
    return info && info.selectedTrack >= 0 && info.selectedTrack <= 3 ? info.selectedTrack : -1;
}

function autoChannel() {
    if (forcedTrack) return lastAutoChannel;   /* Move has not switched to the picked track yet */
    const track = selectedMoveTrack();
    if (track >= 0) lastAutoChannel = track + 1;
    return lastAutoChannel;
}

/* Active 1-based channels */
function currentChannels() {
    if (autoMode) return [autoChannel()];
    const list = [];
    for (let i = 0; i < CHANNEL_COUNT; i++) {
        if (channelMask & (1 << i)) list.push(i + 1);
    }
    return list;
}

function activeMask() {
    return autoMode ? 1 << (autoChannel() - 1) : channelMask;
}

function maskOf(chs) {
    return chs.reduce((m, ch) => m | (1 << (ch - 1)), 0);
}

function channelSpeech() {
    const chs = currentChannels();
    return autoMode ? 'Auto' : chs.join(', ');
}

function itemSpeech(item) {
    switch (item) {
        case IT_PRESET: return presetSpeech();
        case IT_CHANNEL: return channelSpeech();
        case IT_FROM: return noteName(fromNote);
        case IT_PROGRAM: return String(program);
        case IT_OUT: return OUT_SPOKEN[output];
        case IT_HELP: return 'press to open';
        default: return pressureMode === AT_CC ? `CC ${pressureCC}` : AT_SPOKEN[pressureMode];
    }
}

function announceItem(item) {
    announce(`${ITEM_NAMES[item]}: ${itemSpeech(item)}`);
}

function selectSingleChannel(ch) {
    navChannel = ch;
    autoMode = ch === 0;
    channelMask = ch === 0 ? 0 : 1 << (ch - 1);
    scheduleSave();
    announceItem(IT_CHANNEL);
}

/* Selects the track on Move; the channel setting is left alone (with Auto it follows the track) */
function selectTrack(track) {
    lastAutoChannel = track;
    forcedTrack = typeof move_midi_inject_to_move === 'function' ? track : 0;
    requestTrackSync();
    if (!nativeActive) startStaleClear(false, TRACK_LED_CLEARS);
    announce(autoMode ? `Track ${track}, channel ${track}` : `Track ${track}`);
}

function toggleChannel(index) {
    if (autoMode) {
        autoMode = false;
        channelMask = 1 << index;
    } else {
        const next = channelMask ^ (1 << index);
        if (next === 0) {            /* the only channel switched off: back to Auto */
            selectSingleChannel(0);
            return;
        }
        channelMask = next;
    }
    navChannel = index + 1;
    scheduleSave();
    announce(`Channel ${index + 1} ${channelMask & (1 << index) ? 'on' : 'off'}`);
}

/* A short press toggles the channel on release; a hold of STEP_HOLD_MS leaves only it, at once
   (pollStepHold), and its release then does nothing (stepDownAt = STEP_DONE) */
function handleStep(index, pressed) {
    if (pressed) {
        stepDownAt[index] = Date.now();
        return;
    }
    const downAt = stepDownAt[index];
    stepDownAt[index] = 0;
    if (downAt > 0) toggleChannel(index);
}

function pollStepHold() {
    const now = Date.now();
    for (let i = 0; i < STEP_COUNT; i++) {
        if (stepDownAt[i] > 0 && now - stepDownAt[i] >= STEP_HOLD_MS) {
            stepDownAt[i] = STEP_DONE;
            selectSingleChannel(i + 1);
        }
    }
    for (let i = 0; i < trackDownAt.length; i++) {
        if (trackDownAt[i] > 0 && now - trackDownAt[i] >= TRACK_HOLD_MS) {
            trackDownAt[i] = STEP_DONE;
            if (!autoMode) selectSingleChannel(0);
        }
    }
}

function requestTrackSync() {
    trackSyncPending = true;
    trackSyncTries = 0;
    trackSyncAt = 0;
}

/* Packets for Move's own controls on cable 0: buttons are CCs, steps and knob touches are notes */
function ccPacket(cc, value) {
    return [0x0B, MidiCC, cc, value];
}

function notePacket(note, on, velocity = 127) {
    return on ? [0x09, MidiNoteOn, note, velocity] : [0x08, MidiNoteOff, note, 0];
}

function injectCC(cc, value) {
    move_midi_inject_to_move(ccPacket(cc, value));
}

function injectNote(note, on, velocity) {
    move_midi_inject_to_move(notePacket(note, on, velocity));
}

/* Track buttons 1-4 are the CCs MoveRow1 down to MoveRow4 */
function trackButtonCC(track) {
    return MoveRow1 - (track - 1);
}

function trackOfButton(cc) {
    return MoveRow1 - cc + 1;
}

/* Queues a press and release of a button; returns the time after */
function queueButtonPress(steps, cc, at) {
    steps.push({ at, pkt: ccPacket(cc, MidiCCOn) },
               { at: at + TRACK_PRESS_MS, pkt: ccPacket(cc, MidiCCOff) });
    return at + TRACK_PRESS_MS;
}

/* Move only repaints its pads and steps when something changes, and the module's own LEDs
   replaced them (they are turned off on exit first, so that every one counts as changed). Switching to Session mode and pressing the
   selected track's button makes Move redraw them in Note mode without changing the track */
function beginExit(replay) {
    let at = Date.now();
    if (typeof move_midi_inject_to_move === 'function') {
        at = queueRepaint(exitSteps, at);
        if (replay) at = queueReplay(replay, at + EXIT_SETTLE_MS);
    }
    exitAt = at + EXIT_SETTLE_MS;
}

/* Queues the Session / Note switch and the press of the selected track's button into steps;
   returns the time after */
function queueRepaint(steps, at) {
    /* The Note/Session toggle (CC 50, labelled Menu in the constants) switches Move to
       Session mode; the track button then brings it back to Note mode with a full repaint */
    queueButtonPress(steps, MoveMenu, at);
    return queueButtonPress(steps, trackButtonCC(autoChannel()), at + SESSION_SETTLE_MS);
}

/* The button that made the module exit (Shift + step, or a CC) pressed on Move's behalf, now
   that Move is back in Note mode; returns the time after it */
function queueReplay(replay, at) {
    const press = TRACK_PRESS_MS;
    if (replay.step !== undefined) {
        const note = FIRST_STEP + replay.step;
        exitSteps.push({ at, pkt: ccPacket(MoveShift, MidiCCOn) },
                       { at: at + press, pkt: notePacket(note, true) },
                       { at: at + 2 * press, pkt: notePacket(note, false) },
                       { at: at + 3 * press, pkt: ccPacket(MoveShift, MidiCCOff) });
        return at + 3 * press;
    }
    return queueButtonPress(exitSteps, replay.cc, at);
}

/* Presses a track button on Move's behalf; the release follows from syncMoveTrack, and the
   echoes of the press are ignored for a while */
function pressTrackButton(cc, now) {
    injectCC(cc, MidiCCOn);
    trackReleaseCC = cc;
    trackReleaseAt = now + TRACK_PRESS_MS;
    trackIgnoreUntil = trackReleaseAt + TRACK_IGNORE_MS;
}

/* Pressing the selected track's button on Move's behalf takes Move from Session mode to
   Note mode on that track (and changes nothing when it is already in Note mode) */
function enterNoteMode() {
    if (typeof move_midi_inject_to_move !== 'function') return;
    pressTrackButton(trackButtonCC(autoChannel()), Date.now());
}

/* Select the target track on Move itself by injecting a track button press, retried
   until host_get_move_info reports it selected (one attempt when that is unavailable) */
function syncMoveTrack() {
    if (typeof move_midi_inject_to_move !== 'function') return;
    const now = Date.now();
    if (trackReleaseCC >= 0) {
        if (now < trackReleaseAt) return;
        injectCC(trackReleaseCC, MidiCCOff);
        trackReleaseCC = -1;
        trackEchoUntil = now + TRACK_ECHO_MS;
        trackEchoPending = trackEchoesSeen;
        trackIgnoreUntil = now + TRACK_IGNORE_MS;
        trackSyncAt = now + TRACK_RETRY_MS;
        return;
    }
    if (!trackSyncPending || now < trackSyncAt) return;

    /* forcedTrack: the track just picked with its button, 0 = none */
    const track = selectedMoveTrack();
    const known = track >= 0;
    if (forcedTrack === 0 || (known && track + 1 === forcedTrack) ||
        trackSyncTries >= (known ? TRACK_MAX_TRIES : 1)) {
        trackSyncPending = false;
        forcedTrack = 0;
        return;
    }
    trackSyncTries++;
    pressTrackButton(trackButtonCC(forcedTrack), now);
}

/* Send a channel message on every channel in chs */
function sendOnChannels(statusHigh, chs, d1, d2) {
    for (const ch of chs) sendMidi(statusHigh | (ch - 1), d1, d2);
}

/* Send a 3-byte channel message to the selected output(s), on cable 2 */
function sendMidi(status, d1, d2) {
    const packet = [0x20 | (status >> 4), status, d1, d2];
    if (output !== OUT_USB && typeof move_midi_inject_to_move === 'function') {
        move_midi_inject_to_move(packet);
    }
    if (output !== OUT_MOVE) {
        move_midi_external_send(packet);
    }
}

function noteName(note) {
    return NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1);
}

function noteOff(entry) {
    sendOnChannels(MidiNoteOff, entry.chs, entry.note, 0);
}

function resetPressure(padIndex) {
    pressure[padIndex] = 0;
    pressureSent[padIndex] = 0;
    pressureDirty = true;
}

function clearPressure() {
    pressure.fill(0);
    pressureSent.fill(0);
    pressureDirty = false;
}

function releaseAll() {
    for (let i = 0; i < held.length; i++) {
        if (held[i]) {
            noteOff(held[i]);
            held[i] = null;
            pressure[i] = 0;
            pressureSent[i] = 0;
        }
    }
    resetChannelPressure();
}

function handlePad(type, padIndex, velocity) {
    if (type === MidiNoteOn && velocity > 0) {
        const note = padNote(padIndex);
        if (note === null) return;
        if (held[padIndex]) noteOff(held[padIndex]);
        const chs = currentChannels();
        held[padIndex] = { chs, note };
        pressure[padIndex] = 0;
        pressureSent[padIndex] = 0;
        sendOnChannels(MidiNoteOn, chs, note, velocity);
    } else if (held[padIndex]) {
        /* Release with the note/channel that was pressed, whatever changed since */
        noteOff(held[padIndex]);
        held[padIndex] = null;
        resetPressure(padIndex);
        if (!held.some(Boolean)) resetChannelPressure();
    }
}

/* Channel-wide pressure: channel aftertouch, or a CC in AT_CC mode */
function sendChannelLevel(chIndex, cc, value) {
    if (cc === null) sendMidi(AT_CHANNEL_STATUS | chIndex, value, 0);
    else sendMidi(MidiCC | chIndex, cc, value);
}

function sendChannelPressure(value) {
    let mask = 0;
    for (const entry of held) {
        if (entry) mask |= maskOf(entry.chs);
    }
    if (mask === 0 || (value === channelSent && mask === channelSentMask)) return;
    const cc = pressureMode === AT_CC ? pressureCC : null;
    /* Channels that lost their last held note get a pressure reset */
    for (let i = 0; i < CHANNEL_COUNT; i++) {
        if ((channelSentMask & ~mask) & (1 << i)) sendChannelLevel(i, channelSentCC, 0);
        if (mask & (1 << i)) sendChannelLevel(i, cc, value);
    }
    channelSent = value;
    channelSentMask = mask;
    channelSentCC = cc;
}

/* Zero the channel-wide pressure on the channels (and CC) it was last sent on */
function resetChannelPressure() {
    if (channelSent !== 0) {
        for (let i = 0; i < CHANNEL_COUNT; i++) {
            if (channelSentMask & (1 << i)) sendChannelLevel(i, channelSentCC, 0);
        }
    }
    channelSent = 0;
    channelSentMask = 0;
}

/* Forward pressure, rate limited; runs from tick so the final value is never lost */
function flushPressure() {
    if (!pressureDirty) return;
    const now = Date.now();
    if (now - lastPressureSend < AT_SEND_INTERVAL_MS) return;
    lastPressureSend = now;
    pressureDirty = false;

    if (pressureMode === AT_POLY) {
        for (let i = 0; i < held.length; i++) {
            const entry = held[i];
            if (entry && pressure[i] !== pressureSent[i]) {
                pressureSent[i] = pressure[i];
                sendOnChannels(AT_POLY_STATUS, entry.chs, entry.note, pressure[i]);
            }
        }
    } else {
        let max = 0;
        for (let i = 0; i < held.length; i++) {
            if (held[i] && pressure[i] > max) max = pressure[i];
        }
        sendChannelPressure(max);
    }
}

function handlePressure(padIndex, value) {
    if (pressureMode === AT_OFF || !held[padIndex] || pressure[padIndex] === value) return;
    pressure[padIndex] = value;
    pressureDirty = true;
}

function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
}

function defaultPreset() {
    return {
        autoMode: true, navChannel: 0, channelMask: 0, fromNote: BASE_NOTE, program: 0,
        output: OUT_MOVE, pressureMode: AT_POLY, pressureCC: 1, knobCC: DEFAULT_KNOB_CC.slice(),
        knobValue: new Array(KNOB_TOTAL).fill(KNOB_START_VALUE),
        knobName: new Array(KNOB_TOTAL).fill(''), knobChannel: new Array(KNOB_TOTAL).fill(0)
    };
}

/* Current live settings as a preset */
function snapshotPreset() {
    return {
        autoMode, navChannel, channelMask, fromNote, program, output, pressureMode, pressureCC,
        knobCC: knobCC.slice(), knobValue: knobValue.slice(),
        knobName: knobName.slice(), knobChannel: knobChannel.slice()
    };
}

/* Complete, validated preset from saved data; missing or invalid fields get defaults */
function sanitizePreset(raw) {
    const p = defaultPreset();
    if (!raw || typeof raw !== 'object') return p;
    if (Number.isInteger(raw.navChannel)) p.navChannel = clamp(raw.navChannel, 0, CHANNEL_COUNT);
    if (Number.isInteger(raw.channelMask)) p.channelMask = raw.channelMask & 0xFFFF;
    p.autoMode = raw.autoMode === false && p.channelMask !== 0 ? false : true;
    if (p.autoMode) {
        p.navChannel = 0;
        p.channelMask = 0;
    } else if (p.navChannel === 0) {
        p.navChannel = 32 - Math.clz32(p.channelMask & -p.channelMask);   /* lowest active channel */
    }
    if (Number.isInteger(raw.fromNote)) p.fromNote = clamp(raw.fromNote, FROM_MIN, FROM_MAX);
    if (Number.isInteger(raw.program)) p.program = clamp(raw.program, 0, MIDI_MAX);
    if (Number.isInteger(raw.output)) p.output = clamp(raw.output, 0, OUT_NAMES.length - 1);
    if (Number.isInteger(raw.pressureCC)) p.pressureCC = clamp(raw.pressureCC, 1, MIDI_MAX);
    if (Number.isInteger(raw.pressureMode) && raw.pressureMode >= 0 && raw.pressureMode < AT_NAMES.length) {
        p.pressureMode = raw.pressureMode;
    }
    for (let i = 0; i < KNOB_TOTAL; i++) {
        if (Array.isArray(raw.knobCC) && Number.isInteger(raw.knobCC[i])) {
            p.knobCC[i] = clamp(raw.knobCC[i], 0, MIDI_MAX);
        }
        if (Array.isArray(raw.knobValue) && Number.isInteger(raw.knobValue[i])) {
            p.knobValue[i] = clamp(raw.knobValue[i], 0, MIDI_MAX);
        }
        if (Array.isArray(raw.knobName)) p.knobName[i] = cleanKnobName(raw.knobName[i]);
        if (Array.isArray(raw.knobChannel) && Number.isInteger(raw.knobChannel[i])) {
            p.knobChannel[i] = clamp(raw.knobChannel[i], 0, CHANNEL_COUNT);
        }
    }
    return p;
}

function applyPreset(p) {
    autoMode = p.autoMode;
    navChannel = p.navChannel;
    channelMask = p.channelMask;
    fromNote = p.fromNote;
    program = p.program;
    output = p.output;
    pressureMode = p.pressureMode;
    pressureCC = p.pressureCC;
    for (let i = 0; i < KNOB_TOTAL; i++) {
        knobCC[i] = p.knobCC[i];
        knobValue[i] = p.knobValue[i];
        knobName[i] = p.knobName[i];
        knobChannel[i] = p.knobChannel[i];
    }
}

function cleanName(raw) {
    return typeof raw === 'string' ? raw.trim().slice(0, NAME_MAX) : '';
}

function cleanKnobName(raw) {
    return typeof raw === 'string' ? raw.trim().slice(0, KNOB_NAME_MAX) : '';
}

/* Value shown after "Set:": the name, or the preset number */
function presetLabel() {
    return presetNames[preset] || String(preset);
}

function presetSpeech() {
    return presetNames[preset] ? `${preset}, ${presetNames[preset]}` : String(preset);
}

function renamePreset() {
    const index = preset;
    releaseAll();
    clearPressure();
    openTextEntry({
        title: 'Set name',
        initialText: presetNames[index],
        padSelect: false,   /* the pads keep their own LEDs; only the jog types */
        onConfirm: (text) => {
            presetNames[index] = cleanName(text);
            scheduleSave();
            announce(presetNames[index] ? `Preset ${index} named ${presetNames[index]}` : `Preset ${index} name cleared`);
        },
        onCancel: () => announceItem(IT_PRESET),
        onAnnounce: announce
    });
}

function askResetPreset() {
    resetPending = true;
    resetKnobSlot = -1;
    editing = false;
    announce(`Reset Set ${presetSpeech()} to defaults? Click the jog again to confirm, Back to cancel`);
}

/* Tools on the knob screen: only that knob (of the bank shown) is reset */
function askResetKnob() {
    resetPending = true;
    resetKnobSlot = knobSlot(lastKnob);
    knobEditing = false;
    announce(`Reset knob ${lastKnob + 1}, bank ${KNOB_BANK_SPOKEN[knobBank]}, to defaults? ` +
        'Click the jog again to confirm, Back to cancel');
}

function clearResetQuestion() {
    resetPending = false;
    resetKnobSlot = -1;
}

function cancelResetPreset() {
    if (!resetPending) return false;
    clearResetQuestion();
    announce('Reset cancelled');
    return true;
}

function confirmReset() {
    closeTools();
    if (resetKnobSlot >= 0) resetKnob();
    else resetPreset();
}

/* Tools screen (Menu): acts on the shown knob, or on the Set when no knob screen is shown.
   Black layout is global, so it is the same row in both */
const TOOL_RENAME = 0;
const TOOL_RESET = 1;
const TOOL_PANIC = 2;
const TOOL_LAYOUT = 3;
const TOOL_MOVE = 4;
const TOOL_COUNT = 5;

function toolLabel(tool) {
    return ['Rename', 'Reset', 'All notes off', `Black layout: ${blackLayout + 1}`, 'Move mode'][tool];
}

function toolSpoken(tool) {
    if (tool === TOOL_MOVE) return 'Move mode, click to start';
    return tool === TOOL_LAYOUT ? `Black layout, C sharp on pad ${blackLayout + 1}` : toolLabel(tool);
}

function toolsTargetText() {
    return toolsKnob >= 0 ? `Knob ${toolsKnob + 1}` : `Set ${preset}`;
}

function openTools() {
    toolsKnob = knobScreenActive() ? lastKnob : -1;
    toolsSel = TOOL_RENAME;
    toolsOpen = true;
    announce(`Tools for ${toolsTargetText()}. ${toolSpoken(toolsSel)}`);
}

function closeTools() {
    toolsOpen = false;
    toolsKnob = -1;
}

/* Closes the Tools screen together with a reset question that came from it */
function dismissTools() {
    closeTools();
    clearResetQuestion();
}

function activateTool() {
    if (toolsSel === TOOL_MOVE) {
        closeTools();
        enterMoveMode();
    } else if (toolsSel === TOOL_LAYOUT) {
        setBlackLayout((blackLayout + 1) % LAYOUT_COUNT);
    } else if (toolsSel === TOOL_PANIC) {
        closeTools();
        allNotesOff();
    } else if (toolsSel === TOOL_RESET) {
        if (toolsKnob >= 0) {
            lastKnob = toolsKnob;
            askResetKnob();
        } else {
            askResetPreset();
        }
    } else {
        const knob = toolsKnob;
        closeTools();
        if (knob >= 0) renameKnob(knob);
        else renamePreset();
    }
}

/* Name, channel, CC and value of one knob back to the defaults; nothing is sent */
function resetKnob() {
    const slot = resetKnobSlot;
    clearResetQuestion();
    knobName[slot] = '';
    knobChannel[slot] = 0;
    knobCC[slot] = DEFAULT_KNOB_CC[slot];
    knobValue[slot] = KNOB_START_VALUE;
    scheduleSave();
    const knob = slot % KNOB_COUNT;
    if (slot >= knobBank * KNOB_COUNT && slot < (knobBank + 1) * KNOB_COUNT) {
        lastKnob = knob;
        holdKnobScreen();
    }
    announce(`Knob ${knob + 1}, bank ${KNOB_BANK_SPOKEN[bankOfSlot(slot)]}, reset to defaults`);
}

/* Active preset back to the defaults: name, channel, From, Prg, Out, AT and knob CC numbers */
function resetPreset() {
    clearResetQuestion();
    releaseAll();
    presetNames[preset] = '';
    loadPresetState(defaultPreset());
    announce(`Set ${preset} reset to defaults. Channel: ${channelSpeech()}. From ${noteName(fromNote)}. ` +
        `Output: ${OUT_SPOKEN[output]}`);
}

/* Makes p the live settings. The knob screen closes and the bank returns to L; held pads are
   released by the callers first, as the held notes belong to the old settings */
function loadPresetState(p) {
    applyPreset(p);
    clearPressure();
    closeKnobScreen();
    knobBank = 0;
    scheduleSave();
}

/* Stores the current settings in the active preset, loads another one and activates it.
   No program change is sent: the stored program only applies to later changes */
function switchPreset(next) {
    if (next === preset) return;
    releaseAll();
    presets[preset] = snapshotPreset();
    preset = next;
    loadPresetState(presets[preset]);
    announce(`Preset ${presetSpeech()}. Channel: ${channelSpeech()}. From ${noteName(fromNote)}. ` +
        `Output: ${OUT_SPOKEN[output]}`);
}

function loadSettings() {
    for (let i = 0; i < PRESET_COUNT; i++) presets[i] = defaultPreset();
    presetNames.fill('');
    preset = 0;
    blackLayout = DEFAULT_BLACK_LAYOUT;
    applyPreset(presets[0]);
    if (typeof host_read_file !== 'function') return;
    try {
        const text = host_read_file(SETTINGS_FILE);
        if (!text) return;
        lastSavedText = text;
        const data = JSON.parse(text);
        if (Array.isArray(data.presets)) {
            for (let i = 0; i < PRESET_COUNT; i++) presets[i] = sanitizePreset(data.presets[i]);
            if (Number.isInteger(data.preset)) preset = clamp(data.preset, 0, PRESET_COUNT - 1);
        } else {
            /* Settings from before presets existed become preset 0 */
            presets[0] = sanitizePreset({
                program: data.program, pressureMode: data.pressure, pressureCC: data.pressureCC, knobCC: data.cc
            });
        }
        if (Array.isArray(data.names)) {
            for (let i = 0; i < PRESET_COUNT; i++) presetNames[i] = cleanName(data.names[i]);
        }
        applyPreset(presets[preset]);
        if (Number.isInteger(data.blackLayout)) blackLayout = clamp(data.blackLayout, 0, LAYOUT_COUNT - 1);
    } catch (e) { /* corrupt file: keep defaults */ }
}

function saveSettings() {
    saveAt = 0;
    knobValuesDirty = false;
    if (typeof host_write_file !== 'function') return;
    presets[preset] = snapshotPreset();
    const text = JSON.stringify({ preset, presets, names: presetNames, blackLayout });
    if (text === lastSavedText) return;
    if (typeof host_ensure_dir === 'function') host_ensure_dir(SETTINGS_DIR);
    host_write_file(SETTINGS_FILE, text);
    lastSavedText = text;
}

function scheduleSave() {
    saveAt = Date.now() + SAVE_DELAY_MS;
}

/* Index into knobCC / knobValue of a physical knob (0-7) in the active bank */
function knobSlot(knob) {
    return knobBank * KNOB_COUNT + knob;
}

function bankOfSlot(slot) {
    return Math.floor(slot / KNOB_COUNT);
}

function closeKnobScreen() {
    lastKnob = -1;
    knobEditing = false;
    infoUntil = 0;
}

/* The knob screen, if shown, stays: it then shows the same knob of the new bank, and an
   edit in progress carries on there. Changes of the old bank are queued for saving */
function setKnobBank(bank) {
    if (bank === knobBank) return;
    knobBank = bank;
    if (knobValuesDirty) scheduleSave();
    if (knobScreenActive()) holdKnobScreen();
    announce(`Knob bank ${KNOB_BANK_SPOKEN[bank]}`);
    if (knobScreenActive()) announceKnobRow();
}

/* The knob screen replaces the main screen while a knob is touched or being edited, and for
   INFO_HOLD_MS after the last touch or jog action there (kept while Shift is held, see tick);
   help, the Tools screen and the reset question win */
function knobScreenActive() {
    if (lastKnob < 0 || helpOpen || resetPending || toolsOpen || isTextEntryActive()) return false;
    return knobTouched[lastKnob] || knobEditing || Date.now() < infoUntil;
}

function holdKnobScreen() {
    infoUntil = Date.now() + INFO_HOLD_MS;
}

function knobChannelText(slot) {
    return knobChannel[slot] ? String(knobChannel[slot]) : 'Pad';
}

function showKnobInfo(knob) {
    const slot = knobSlot(knob);
    lastKnob = knob;
    holdKnobScreen();
    const name = knobName[slot] ? `${knobName[slot]}, ` : '';
    const ch = knobChannel[slot] ? `, channel ${knobChannel[slot]}` : '';
    announce(`Knob ${knob + 1}, ${name}CC ${knobCC[slot]}${ch}, value ${knobValue[slot]}`);
}

/* Relative encoder value -> signed step; speed is encoded in the magnitude */
function knobStep(value) {
    const raw = value < 64 ? value : value - 128;
    return clamp(raw, -MAX_KNOB_STEP, MAX_KNOB_STEP);
}

/* A knob's own channel when it has one, otherwise the channels the pads play on */
function sendKnobValue(slot) {
    const fixed = knobChannel[slot] > 0;
    const chs = fixed ? [knobChannel[slot]] : currentChannels();
    sendOnChannels(MidiCC, chs, knobCC[slot], knobValue[slot]);
}

function setKnobValue(slot, next) {
    if (next === knobValue[slot]) return;
    knobValue[slot] = next;
    knobValuesDirty = true;   /* written with the next save, a Set change or on exit; no write per turn */
    sendKnobValue(slot);
}

function setKnobCC(slot, cc) {
    if (cc === knobCC[slot]) return;
    knobCC[slot] = cc;
    knobValue[slot] = KNOB_START_VALUE;   /* a new CC starts from the middle */
    knobValuesDirty = true;
}

function handleKnob(knob, value) {
    const step = knobStep(value);
    if (step === 0) return;
    const slot = knobSlot(knob);
    setKnobValue(slot, clamp(knobValue[slot] + step, 0, MIDI_MAX));
    showKnobInfo(knob);
}

function handleKnobTouch(knob, touched) {
    knobTouched[knob] = touched;
    if (touched) {
        /* Moving on to another knob: what the previous one holds is already in the arrays;
           make sure it reaches the disk */
        if (knobValuesDirty) scheduleSave();
        showKnobInfo(knob);
        return;
    }
    if (knob !== lastKnob) return;
    /* A release must not steal the display from a knob touched since */
    const other = knobTouched.indexOf(true);
    if (other >= 0) showKnobInfo(other);
    else holdKnobScreen();
}

/* Hand-over to Move: touching a knob (with Ch = Auto and Move as an output) hands the knobs and the
   screen to Move (co-run), so the knob does what it does natively on the selected track. Pressing
   Capture / Undo / Mute / Delete hands over the screen only, so Move shows its own feedback; the
   module keeps all the inputs (including the knob touch notes and the buttons, which it forwards
   to Move itself so it can see the releases). Back (consumed by Schwung), a jog turn or click, or
   a hold time after the last release (knob or button) returns to the module's screen (the LEDs under
   the knobs are then cleared, as Move may have lit them).
   Shift + touch opens the module's knob screen */
const NATIVE_HOLD_MS = 2000;
const KNOB_LED_CLEARS = 3;       /* Move may still repaint the rings right after the hand-back */
const TRACK_LED_CLEARS = 6;      /* ... and after a track change */
const KNOB_LED_CLEAR_MS = 100;
let ledTrack = -1;               /* track (0-3) the rings were last cleared for; -1 = none yet */
let knobLedClearsLeft = 0;
let knobLedClearAt = 0;
const nativeTouched = new Array(KNOB_COUNT).fill(false);
let nativeActive = false;
let nativeKnobs = false;         /* the knobs are ceded too, not only the screen */
let nativeUntil = 0;

function canHandOver() {
    return output !== OUT_USB && !isTextEntryActive() && typeof shadow_corun_begin_cede === 'function' &&
        typeof shadow_corun_end === 'function' && typeof CORUN_TARGET_MOVE_NATIVE === 'number' &&
        typeof move_midi_inject_to_move === 'function';
}

function canGoNative() {
    return autoMode && !shiftHeld && !knobEditing && !knobTouched.includes(true) &&
        !helpOpen && !resetPending && !toolsOpen && canHandOver();
}

/* Starts the hand-over, or widens a running one when the knobs are wanted too */
function beginHandOver(withKnobs) {
    const groups = CORUN_GRP_OLED | (withKnobs ? CORUN_GRP_KNOBS : 0);
    if (baseCoRun) {
        if (!coRunActive()) beginBaseCoRun();
        if (nativeActive && (!withKnobs || nativeKnobs)) return;
        setCoRunSplit(baseMasks.cede | groups, baseMasks.ledCede, true);
        if (!nativeActive) {
            nativeActive = true;
            closeKnobScreen();
        }
        nativeKnobs = withKnobs;
        return;
    }
    if (nativeActive) {
        if (!withKnobs || nativeKnobs) return;
        if (typeof shadow_corun_set_cede_mask === 'function') {
            shadow_corun_set_cede_mask(groups);
        } else {
            shadow_corun_end();
            shadow_corun_begin_cede(CORUN_TARGET_MOVE_NATIVE, autoChannel() - 1, groups, 0);
        }
    } else {
        shadow_corun_begin_cede(CORUN_TARGET_MOVE_NATIVE, autoChannel() - 1, groups, 0);
        nativeActive = true;
        closeKnobScreen();
    }
    nativeKnobs = withKnobs;
}

function injectKnobTouch(knob, on) {
    injectNote(KNOB_TOUCH_FIRST + knob, on);
}

/* LEDs Move may have left lit that mean nothing to the module: the rings under the knobs (Move
   redraws them when a track or mode changes) and, on start, the step icons. They are cleared a few
   times, as Move may still repaint right after the hand-back or the first track press; the writes
   go out from updateLeds, within its per-frame budget */
let staleIcons = false;          /* the step icons are cleared too */
let staleLeds = [];              /* button CCs still to clear */
let staleCursor = 0;

function startStaleClear(icons, clears = KNOB_LED_CLEARS) {
    staleIcons = icons || (staleIcons && knobLedClearsLeft > 0);
    knobLedClearsLeft = Math.max(knobLedClearsLeft, clears);
    knobLedClearAt = 0;
}

/* Move redraws the rings under the knobs when the track changes: they are cleared again after
   each track change, a little longer than after a hand-back as the redraw comes later */
function pollTrackLeds() {
    const track = selectedMoveTrack();
    if (track < 0 || track === ledTrack) return;
    ledTrack = track;
    if (!moveMode && !nativeActive) startStaleClear(false, TRACK_LED_CLEARS);
}

function pollKnobLeds() {
    if (!knobLedClearsLeft || Date.now() < knobLedClearAt) return;
    staleLeds = [];
    for (let k = 0; k < KNOB_COUNT; k++) staleLeds.push(KNOB_CC_FIRST + k);
    if (staleIcons) for (let i = 0; i < STEP_COUNT; i++) staleLeds.push(FIRST_STEP + i);
    staleCursor = 0;
    knobLedClearsLeft--;
    knobLedClearAt = Date.now() + KNOB_LED_CLEAR_MS;
}

/* Back to the module's own screen after Move had it; Move may have lit the rings under the knobs */
function returnToModuleScreen() {
    closeKnobScreen();
    lastDraw = 0;
    startStaleClear(false);
}

function endNative() {
    if (!nativeActive) return;
    nativeActive = false;
    for (let k = 0; k < KNOB_COUNT; k++) {
        if (!nativeTouched[k]) continue;
        nativeTouched[k] = false;
        injectKnobTouch(k, false);
    }
    releaseForwarded();
    coRunToBase();
    returnToModuleScreen();
    nativeKnobs = false;
}

/* True when the touch belongs to Move */
function handleNativeTouch(knob, touched) {
    if (touched) {
        if (!nativeActive || !nativeKnobs) {
            if (!canGoNative()) {
                endNative();   /* the module's knob screen is about to be shown */
                return false;
            }
            beginHandOver(true);
        }
        nativeTouched[knob] = true;
        injectKnobTouch(knob, true);
        announce(`Knob ${knob + 1}, Move`);
        return true;
    }
    if (!nativeTouched[knob]) return false;
    nativeTouched[knob] = false;
    injectKnobTouch(knob, false);
    nativeUntil = Date.now() + NATIVE_HOLD_MS;
    return true;
}

function pollNative() {
    if (!nativeActive) return;
    /* Schwung ended the co-run itself (Back) */
    if (typeof shadow_corun_state === 'function' && !shadow_corun_state()) {
        endNative();
        return;
    }
    if (!nativeTouched.includes(true) && forwardedHeld.size === 0 && Date.now() >= nativeUntil) endNative();
}

/* A Back within BACK_GUARD_MS of any screen going away (knob screen, notice, help, Tools, reset
   question, name keyboard, Move's screen) is ignored: the user may have meant it for that screen,
   which can also vanish by itself a moment before the press arrives. Only the main screen is
   left after that, so such a Back must not exit the module */
const BACK_GUARD_MS = 1000;
let backIgnoreUntil = 0;
let overlayShown = false;

function overlayActive() {
    return nativeActive || moveMode || helpOpen || toolsOpen || resetPending || isTextEntryActive() ||
        Date.now() < noticeUntil || knobScreenActive();
}

function pollOverlay() {
    const shown = overlayActive();
    if (overlayShown && !shown) backIgnoreUntil = Date.now() + BACK_GUARD_MS;
    overlayShown = shown;
}

function announceKnobRow(prefix = '') {
    const slot = knobSlot(lastKnob);
    const values = [knobName[slot] || 'no name', knobChannelText(slot) === 'Pad' ? 'pad channels' : knobChannelText(slot),
        String(knobCC[slot]), String(knobValue[slot])];
    announce(`${prefix}${KNOB_ROW_SPOKEN[knobSel]}: ${values[knobSel]}`);
}

function knobJogTurn(delta) {
    holdKnobScreen();
    const slot = knobSlot(lastKnob);
    if (!knobEditing) {
        knobSel = clamp(knobSel + delta, 0, KNOB_ROW_COUNT - 1);
        announceKnobRow();
        return;
    }
    if (knobSel === KR_CH) {
        knobChannel[slot] = clamp(knobChannel[slot] + delta, 0, CHANNEL_COUNT);
    } else if (knobSel === KR_CC) {
        setKnobCC(slot, clamp(knobCC[slot] + delta, 0, MIDI_MAX));
    } else if (knobSel === KR_VALUE) {
        setKnobValue(slot, clamp(knobValue[slot] + delta, 0, MIDI_MAX));
    }
    if (knobSel !== KR_VALUE) scheduleSave();   /* values wait for the next save, a Set change or exit */
    announceKnobRow();
}

function knobJogClick() {
    holdKnobScreen();
    if (knobSel === KR_NAME) {
        renameKnob(lastKnob);
        return;
    }
    knobEditing = !knobEditing;
    if (knobEditing) announceKnobRow('Editing ');
    else announceKnobRow();
}

function renameKnob(knob) {
    const slot = knobSlot(knob);
    releaseAll();
    clearPressure();
    knobTouched.fill(false);   /* touch events are not tracked while the name keyboard is open */
    openTextEntry({
        title: `Knob ${knob + 1} name`,
        initialText: knobName[slot],
        padSelect: false,
        onConfirm: (text) => {
            knobName[slot] = cleanKnobName(text);
            scheduleSave();
            holdKnobScreen();
            announce(knobName[slot] ? `Knob ${knob + 1} named ${knobName[slot]}` : `Knob ${knob + 1} name cleared`);
        },
        onCancel: () => {
            holdKnobScreen();
            announceKnobRow();
        },
        onAnnounce: announce
    });
}

function setPressure(mode, cc) {
    resetChannelPressure();
    pressureMode = mode;
    pressureCC = cc;
    clearPressure();
    scheduleSave();
}

function setOutput(next) {
    output = next;
    scheduleSave();
    announceItem(IT_OUT);
}

function setBlackLayout(next) {
    releaseAll();
    blackLayout = next;
    scheduleSave();
    announce(`Black layout: C sharp on pad ${blackLayout + 1}`);
}

function showNotice(lines, ms) {
    const until = Date.now() + (ms || NOTICE_MS);
    /* A knob screen that is only lingering (no touch, no edit) gets its follow-up time after the notice */
    if (knobScreenActive() && !knobEditing && !knobTouched[lastKnob]) infoUntil = Math.max(infoUntil, until + INFO_HOLD_MS);
    noticeLines = lines;
    noticeUntil = until;
}

/* Capture / Undo / Mute / Delete are not passed through by the host: they are forwarded here,
   only when Move is an output target, so external synths never see them. While one is held, or
   shortly after, the screen belongs to Move (see the hand-over above); the value is how long */
const FORWARDED_BUTTONS = new Map([
    [MoveCapture, { name: 'Capture', holdMs: 2500 }],
    [MoveUndo, { name: 'Undo', holdMs: 1500 }],
    [MoveMute, { name: 'Mute', holdMs: 1500 }],
    [MoveDelete, { name: 'Delete', holdMs: 1500 }]
]);
const forwardedHeld = new Set();

function canForward() {
    return output !== OUT_USB && typeof move_midi_inject_to_move === 'function';
}

/* A button pressed with Shift reaches Move with Shift too (Shift is otherwise never passed on) */
function forwardToMove(cc, value) {
    if (value > 0) {
        if (!canForward()) return false;
        if (shiftHeld) setMoveShift(true);
        forwardedHeld.add(cc);
    } else if (!forwardedHeld.delete(cc)) {
        return false;
    }
    injectCC(cc, value);
    if (forwardedHeld.size === 0) setMoveShift(false);
    return true;
}

/* Lets go of every forwarded button still held, e.g. when the hand-over or the module ends */
function releaseForwarded() {
    if (typeof move_midi_inject_to_move === 'function') {
        for (const cc of forwardedHeld) injectCC(cc, MidiCCOff);
        setMoveShift(false);
    }
    forwardedHeld.clear();
    moveShiftOn = false;
}

function handleForwardedButton(cc, value) {
    const button = FORWARDED_BUTTONS.get(cc);
    if (value > 0) {
        if (!canForward()) return;
        /* The screen is about to go to Move: whatever the module showed gives way */
        helpOpen = false;
        dismissTools();
        if (canHandOver()) beginHandOver(false);
        forwardToMove(cc, value);
        announce(`${moveShiftOn ? 'Shift plus ' : ''}${button.name}, Track ${autoChannel()}`);
    } else if (forwardToMove(cc, value) && nativeActive) {
        nativeUntil = Math.max(nativeUntil, Date.now() + button.holdMs);
    }
}

/* CC 123 on all channels to the selected output(s), after releasing the held pads */
function allNotesOff() {
    releaseAll();
    for (let ch = 0; ch < CHANNEL_COUNT; ch++) sendMidi(MidiCC | ch, ALL_NOTES_OFF_CC, 0);
    showNotice(['All notes off']);
    announce('All notes off');
}

function sendProgramChange(value) {
    for (const ch of currentChannels()) sendMidi(PROGRAM_STATUS | (ch - 1), value, 0);
}

/* Pressure options as one list: Off, Poly, Chan, CC1 ... CC127 */
function pressurePosition() {
    return pressureMode === AT_CC ? AT_CC + pressureCC - 1 : pressureMode;
}

function pressureText() {
    return pressureMode === AT_CC ? `CC${pressureCC}` : AT_NAMES[pressureMode];
}

function setFromNote(note) {
    fromNote = clamp(note, FROM_MIN, FROM_MAX);
    scheduleSave();
    announceItem(IT_FROM);
}

/* Jog turn while an item's value is active */
function adjustSelected(delta) {
    switch (selItem) {
        case IT_PRESET:
            switchPreset(clamp(preset + delta, 0, PRESET_COUNT - 1));
            break;
        case IT_CHANNEL:
            selectSingleChannel(clamp(navChannel + delta, 0, CHANNEL_COUNT));
            break;
        case IT_FROM:
            setFromNote(fromNote + delta);
            break;
        case IT_PROGRAM: {
            const next = clamp(program + delta, 0, MIDI_MAX);
            if (next === program) break;
            program = next;
            sendProgramChange(program);
            scheduleSave();
            announceItem(IT_PROGRAM);
            break;
        }
        case IT_OUT:
            setOutput(clamp(output + delta, 0, OUT_NAMES.length - 1));
            break;
        case IT_AT: {
            const pos = pressurePosition();
            const next = clamp(pos + delta, 0, AT_CC + MIDI_MAX - 1);
            if (next === pos) break;
            if (next >= AT_CC) setPressure(AT_CC, next - AT_CC + 1);
            else setPressure(next, pressureCC);
            announceItem(IT_AT);
            break;
        }
    }
}

function shiftOctave(octaves) {
    setFromNote(fromNote + 12 * octaves);
}

/* Menu (the Note/Session button): a tap opens the Tools screen and closes it again (during the
   reset question it cancels, like Back); a hold of MOVE_MODE_HOLD_MS starts the Move mode, and in
   the Move mode leaves it */
function handleMenuTap() {
    if (cancelResetPreset()) return;
    if (toolsOpen) {
        closeTools();
        announce('Tools closed');
        return;
    }
    if (helpOpen) return;
    endNative();
    openTools();
}

/* Menu press / release: a tap runs onTap on release, a hold is picked up by pollMenuHold */
function handleMenuEdge(value, onTap) {
    if (value > 0) {
        menuDownAt = Date.now();
        return;
    }
    const downAt = menuDownAt;
    menuDownAt = 0;
    if (downAt > 0) onTap();
}

function pollMenuHold() {
    if (menuDownAt > 0 && Date.now() - menuDownAt >= MOVE_MODE_HOLD_MS) {
        menuDownAt = MENU_DONE;
        if (moveMode) leaveMoveMode();
        else enterMoveMode();
    }
}

/* Move mode: Move gets the screen, the knobs, the track buttons, Back and every other button; the
   module keeps the pads, Menu, Up / Down, and watches Shift, the steps and Sample, which it passes
   on itself (except the buttons that would leave Move's Note mode, see MOVE_EXIT_STEPS).
   The LEDs of everything but the pads are Move's too */
const MOVE_MODE_KEEP = ['CORUN_GRP_PADS', 'CORUN_GRP_MENU', 'CORUN_GRP_NAV_UP', 'CORUN_GRP_NAV_DOWN',
    'CORUN_GRP_STEPS', 'CORUN_GRP_SHIFT', 'CORUN_GRP_SAMPLE'];
/* Every group Schwung knows (it does not export CORUN_GRP_ALL to JS, so the mask is built here) */
const CORUN_ALL_GROUPS = ['OLED', 'PADS', 'STEPS', 'JOG', 'TRACK_BUTTONS', 'KNOBS', 'MASTER', 'SHIFT', 'BACK', 'MENU',
    'TOUCH', 'MUTE', 'PLAY', 'REC', 'SAMPLE', 'LOOP', 'COPY', 'DELETE', 'UNDO', 'CAPTURE',
    'NAV_UP', 'NAV_DOWN', 'NAV_LEFT', 'NAV_RIGHT'].map(name => 'CORUN_GRP_' + name);

/* OR of the named CORUN_GRP_* globals; null when one of them is missing */
function groupMask(names) {
    let mask = 0;
    for (const name of names) {
        if (typeof globalThis[name] !== 'number') return null;
        mask |= globalThis[name];
    }
    return mask;
}

/* The module runs in a co-run with Move for its whole life, only to own the LEDs it paints:
   Move's own LED writes (CC / note and RGB sysex) for the pads, the steps and the Left / Right
   buttons are stripped, so its repaints (the playhead, played notes) cannot flicker over them,
   while every other LED stays Move's. Input and the screen stay the module's, except Play / Record
   (button_passthrough) that go to Move. The hand-overs and the Move mode only change the split */
const BASE_CEDE_GROUPS = ['CORUN_GRP_PLAY', 'CORUN_GRP_REC'];
const BASE_LED_OWN_GROUPS = ['CORUN_GRP_PADS', 'CORUN_GRP_STEPS', 'CORUN_GRP_NAV_LEFT', 'CORUN_GRP_NAV_RIGHT'];
const BASE_CHECK_MS = 500;
let baseCoRun = false;
let baseMasks = null;            /* { all, cede, ledCede } */
let baseCheckAt = 0;

/* Null on a Schwung without what the LED split needs: the LEDs are then not protected */
function computeBaseMasks() {
    const needed = ['shadow_corun_begin_cede', 'shadow_corun_end', 'shadow_corun_state',
        'shadow_corun_set_led_cede_mask', 'shadow_corun_overlay'];
    if (needed.some(name => typeof globalThis[name] !== 'function') ||
        typeof CORUN_TARGET_MOVE_NATIVE !== 'number' || typeof CORUN_F_OWN_BACK !== 'number') return null;
    const all = groupMask(CORUN_ALL_GROUPS);
    const cede = groupMask(BASE_CEDE_GROUPS);
    const own = groupMask(BASE_LED_OWN_GROUPS);
    if (all === null || cede === null || own === null) return null;
    return { all, cede, ledCede: all & ~own };
}

function coRunActive() {
    return typeof shadow_corun_state === 'function' && !!shadow_corun_state();
}

function beginBaseCoRun() {
    baseMasks = computeBaseMasks();
    baseCoRun = baseMasks !== null;
    if (!baseCoRun) return;
    shadow_corun_begin_cede(CORUN_TARGET_MOVE_NATIVE, autoChannel() - 1, baseMasks.cede, CORUN_F_OWN_BACK);
    setCoRunSplit(baseMasks.cede, baseMasks.ledCede, false);
}

/* Changes the split of the running co-run. Starting it gives the screen to Move, so the overlay
   call is also what keeps it, or hands it over, without ending the co-run (and its LED ownership) */
function setCoRunSplit(cede, ledCede, screenToMove) {
    shadow_corun_set_led_cede_mask(ledCede);
    shadow_corun_overlay(screenToMove ? 0 : 1, baseMasks.all & ~cede);
}

function pollBaseCoRun() {
    if (!baseCoRun || moveMode || nativeActive) return;
    const now = Date.now();
    if (now < baseCheckAt) return;
    baseCheckAt = now + BASE_CHECK_MS;
    if (!coRunActive()) beginBaseCoRun();
}

function endCoRun() {
    if (typeof shadow_corun_end === 'function' && coRunActive()) shadow_corun_end();
}

/* The hand-over or the Move mode is over: back to the base split, or no co-run at all */
function coRunToBase() {
    if (!baseCoRun || shutDown) {
        endCoRun();
    } else if (coRunActive()) {
        setCoRunSplit(baseMasks.cede, baseMasks.ledCede, false);
    } else {
        beginBaseCoRun();
    }
}

/* The co-run masks, or null when this Schwung (or the Out setting) cannot do Move mode */
function moveModeMasks() {
    if (!canHandOver() || typeof shadow_corun_set_led_cede_mask !== 'function' ||
        typeof CORUN_F_OWN_BACK !== 'number') return null;
    const all = groupMask(CORUN_ALL_GROUPS);
    const keep = groupMask(MOVE_MODE_KEEP);
    if (all === null || keep === null) return null;
    return { cede: all & ~keep, ledCede: all & ~CORUN_GRP_PADS };
}

/* Shift on Move's side, injected for a forwarded button or mirrored in the Move mode */
function setMoveShift(on) {
    if (on === moveShiftOn) return;
    moveShiftOn = on;
    injectCC(MoveShift, on ? MidiCCOn : MidiCCOff);
}

function releaseMoveForwarded() {
    if (typeof move_midi_inject_to_move === 'function') {
        for (const i of moveStepsDown) injectNote(FIRST_STEP + i, false);
        setMoveShift(false);
    }
    moveStepsDown.clear();
    moveShiftOn = false;
}

function enterMoveMode() {
    if (moveMode) return;
    const masks = moveModeMasks();
    if (!masks) {
        const needsMove = output === OUT_USB;
        showNotice(needsMove ? ['Move mode needs', 'Out: Move'] : ['Move mode needs', 'newer Schwung']);
        announce(needsMove ? 'Move mode needs Move as the output' : 'Move mode needs a newer Schwung');
        return;
    }
    endNative();
    dismissTools();
    helpOpen = false;
    editing = false;
    closeKnobScreen();
    releaseAll();
    stepDownAt.fill(0);
    trackDownAt.fill(0);
    if (trackReleaseCC >= 0) {
        injectCC(trackReleaseCC, MidiCCOff);
        trackReleaseCC = -1;
    }
    trackSyncPending = false;
    forcedTrack = 0;
    moveMode = true;
    moveModeStartAt = Date.now() + MOVE_MODE_NOTICE_MS;
    if (shiftHeld) setMoveShift(true);
    showNotice(['Move mode on', 'Hold Menu: back', 'Tap Menu: Session'], MOVE_MODE_NOTICE_MS);
    announce('Move mode on. Hold Menu to come back, tap Menu for Session mode');
}

/* Move's own LEDs are about to take over the steps and the bank buttons: they are cleared first,
   as Move only sends the LEDs whose state changes, so a lit one could stay lit */
function blankMoveOwnedLeds() {
    for (let i = 0; i < STEP_COUNT; i++) setLED(FIRST_STEP + i, Black, true);
    setButtonLED(MoveLeft, BANK_LED_OFF, true);
    setButtonLED(MoveRight, BANK_LED_OFF, true);
}

/* The screen is Move's from here on, so the notice above has had its time first */
function startMoveCoRun() {
    const masks = moveModeMasks();
    moveModeStartAt = 0;
    if (!masks) {
        leaveMoveMode();
        return;
    }
    blankMoveOwnedLeds();
    if (baseCoRun && coRunActive()) {
        setCoRunSplit(masks.cede, masks.ledCede, true);
    } else {
        shadow_corun_begin_cede(CORUN_TARGET_MOVE_NATIVE, autoChannel() - 1, masks.cede, CORUN_F_OWN_BACK);
        shadow_corun_set_led_cede_mask(masks.ledCede);
    }
    /* Move's own step LEDs were replaced by the module's and are only repainted when
       something changes: the Session / Note switch and the track press make it redraw them */
    queueRepaint(repaintSteps, Date.now());
}

function pollRepaint() {
    const now = Date.now();
    while (repaintSteps.length && repaintSteps[0].at <= now) move_midi_inject_to_move(repaintSteps.shift().pkt);
}

/* A repaint cut short must not leave Move in Session mode */
function finishRepaint() {
    while (repaintSteps.length) move_midi_inject_to_move(repaintSteps.shift().pkt);
}

/* Back to the module's own screen and LEDs; Move may have lit the rings under the knobs meanwhile */
function leaveMoveMode(quiet) {
    if (!moveMode) return;
    const coRun = moveModeStartAt === 0;
    moveMode = false;
    moveModeStartAt = 0;
    finishRepaint();
    releaseMoveForwarded();
    releaseAll();
    if (coRun) coRunToBase();
    returnToModuleScreen();
    invalidateLedCache();
    forgetLeds();
    if (!quiet) announce('Move mode off');
}

/* Starts the co-run once the notice has been shown; leaves when Schwung ended the co-run itself */
function pollMoveMode() {
    if (!moveMode) return;
    if (moveModeStartAt) {
        if (Date.now() >= moveModeStartAt) startMoveCoRun();
    } else if (typeof shadow_corun_state === 'function' && !shadow_corun_state()) {
        leaveMoveMode();
    }
}

function handleMoveStep(index, on, velocity) {
    const note = FIRST_STEP + index;
    if (on) {
        if (shiftHeld && MOVE_EXIT_STEPS.includes(index + 1)) {
            exitModule({ step: index });
            return;
        }
        moveStepsDown.add(index);
        injectNote(note, true, velocity);
    } else if (moveStepsDown.delete(index)) {
        injectNote(note, false);
    }
}

/* Input in Move mode: true when consumed. Pads, pad pressure, Up and Down go the normal way */
function handleMoveModeInput(data, type) {
    if (type === MidiNoteOn || type === MidiNoteOff) {
        const note = data[1];
        if (note >= FIRST_PAD && note < FIRST_PAD + PAD_COUNT) return false;
        if (note >= FIRST_STEP && note < FIRST_STEP + STEP_COUNT) {
            handleMoveStep(note - FIRST_STEP, type === MidiNoteOn && data[2] > 0, data[2]);
        }
        return true;
    }
    if (type !== MidiCC) return false;
    const cc = data[1];
    if (cc === MoveShift) {
        shiftHeld = data[2] > 0;
        setMoveShift(shiftHeld);
    } else if (cc === MoveMenu) {
        /* A hold leaves the mode (pollMenuHold); a tap, on release, ends the module and presses
           Menu on Move's behalf, so the user can go on to Session mode */
        handleMenuEdge(data[2], () => exitModule({ cc: MoveMenu }));
    } else if (cc === MOVE_SAMPLE_CC) {
        if (data[2] > 0) exitModule({ cc });
    } else {
        return cc !== MoveUp && cc !== MoveDown;
    }
    return true;
}

/* Back, and the buttons that must not reach Move's own screens while its pads are the module's:
   the module ends, and replay (see queueReplay) is pressed on Move's behalf after the exit steps.
   On exit Schwung normally replays the LED state from before the module started. A native repaint
   request skips that replay, so the module's LEDs are turned off first (see shutdown) and Move's
   repaint (queueRepaint) then sends its colors for them. The exit is delayed so the LED writes reach the
   hardware first (pending writes are dropped on exit) */
function exitModule(replay) {
    exiting = true;
    shutdown();
    if (typeof shadow_set_skip_led_clear === 'function') shadow_set_skip_led_clear(1);
    beginExit(replay);
}

function handleCC(cc, value) {
    if (cc === MoveShift) {
        shiftHeld = value > 0;
        return;
    }

    /* While Move has the screen, a jog turn or click only brings the module's screen back; with the
       knobs ceded too, knob CCs (stragglers from before the hand-over) change nothing */
    if (nativeActive) {
        if ((cc === MoveMainKnob || cc === MoveMainButton) && value > 0) endNative();
        if (cc === MoveMainKnob || cc === MoveMainButton) return;
        if (nativeKnobs && cc >= KNOB_CC_FIRST && cc < KNOB_CC_FIRST + KNOB_COUNT) return;
    }

    /* Menu: a tap on release (Tools), a hold starts the Move mode (pollMenuHold) */
    if (cc === MoveMenu) {
        handleMenuEdge(value, handleMenuTap);
        return;
    }

    /* Jog click toggles between moving the selection and editing its value.
       Shift + jog click does nothing here; with Vol touched it is Schwung's exit combo */
    if (cc === MoveMainButton) {
        if (shiftHeld) return;
        if (resetPending) {
            if (value > 0) confirmReset();
            return;
        }
        if (toolsOpen) {
            if (value > 0) activateTool();
            return;
        }
        if (knobScreenActive()) {
            if (value > 0) knobJogClick();
            return;
        }
        if (value > 0) {
            if (helpOpen) {
                helpOpen = false;
                announce('Help closed');
            } else if (selItem === IT_HELP) {
                helpOpen = true;
                helpTop = 0;
                announce(`Help. ${HELP_LINES[0]}`);
            } else if (!editing) {
                editing = true;
                announce(`Editing ${ITEM_NAMES[selItem]}`);
            } else {
                editing = false;
                announceItem(selItem);
            }
        }
        return;
    }

    if (cc === MoveMainKnob) {
        const delta = decodeDelta(value);
        if (delta === 0) return;
        if (cancelResetPreset()) return;
        if (toolsOpen) {
            toolsSel = clamp(toolsSel + delta, 0, TOOL_COUNT - 1);
            announce(toolSpoken(toolsSel));
            return;
        }
        if (knobScreenActive()) {
            knobJogTurn(delta);
            return;
        }
        if (helpOpen) {
            helpTop = clamp(helpTop + delta, 0, HELP_LINES.length - HELP_VISIBLE);
            announce(HELP_LINES[helpTop]);
        } else if (editing) {
            adjustSelected(delta);
        } else {
            const pos = clamp(NAV_ORDER.indexOf(selItem) + delta, 0, NAV_ORDER.length - 1);
            selItem = NAV_ORDER[pos];
            announceItem(selItem);
        }
        return;
    }

    if (cc >= KNOB_CC_FIRST && cc < KNOB_CC_FIRST + KNOB_COUNT) {
        handleKnob(cc - KNOB_CC_FIRST, value);
        return;
    }

    /* A track button release ends its hold, but our own injected press may come back as an echo
       (learned from the echo of the press), and its release must not end a real hold: one release
       inside the echo window is taken for the echo, the other one is the real one */
    if (cc >= MoveRow4 && cc <= MoveRow1) {
        if (value > 0 && trackReleaseCC === cc) trackEchoesSeen = true;
        if (value === 0) {
            if (trackEchoPending && Date.now() < trackEchoUntil) trackEchoPending = false;
            else trackDownAt[trackOfButton(cc) - 1] = 0;
        }
    }

    if (cc >= MoveRow4 && cc <= MoveRow1 && Date.now() < trackIgnoreUntil) return;

    if (FORWARDED_BUTTONS.has(cc)) {
        handleForwardedButton(cc, value);
        return;
    }

    if (value === 0) return;

    if (cc === MoveBack) {   /* a screen that just ended (by itself or by this hand-over) must not count as an exit */
        pollNative();
        pollOverlay();
    }
    if (cc === MoveBack && baseCoRun && nativeActive) {   /* the hand-over ends; Back is not an exit */
        endNative();
        pollOverlay();
        return;
    }
    if (cc === MoveBack && cancelResetPreset()) return;

    if (cc === MoveBack && toolsOpen) {
        closeTools();
        announce('Tools closed');
        return;
    }

    if (cc === MoveBack && helpOpen) {
        helpOpen = false;
        return;
    }

    if (cc === MoveBack && knobEditing && knobScreenActive()) {
        knobEditing = false;
        holdKnobScreen();
        announceKnobRow();
        return;
    }

    if (cc === MoveBack) {
        if (Date.now() < backIgnoreUntil) return;
        exitModule();
        return;
    }

    if (toolsOpen && (cc === MoveLeft || cc === MoveRight)) return;   /* the tools act on the bank shown when opened */
    if (cc === MoveUp) shiftOctave(1);
    else if (cc === MoveDown) shiftOctave(-1);
    else if (cc === MoveRight) setKnobBank(1);
    else if (cc === MoveLeft) setKnobBank(0);
    else if (cc >= MoveRow4 && cc <= MoveRow1) {
        trackDownAt[trackOfButton(cc) - 1] = Date.now();
        selectTrack(trackOfButton(cc));
    }
}

globalThis.onMidiMessageInternal = function (data) {
    if (exiting) return;
    const type = data[0] & 0xF0;

    /* The name keyboard takes every input; only Shift is still tracked */
    if (isTextEntryActive()) {
        stepDownAt.fill(0);          /* the release would not arrive */
        trackDownAt.fill(0);
        if (type === MidiCC && data[1] === MoveShift) shiftHeld = data[2] > 0;
        else handleTextEntryMidi(data);
        return;
    }

    if (moveMode && handleMoveModeInput(data, type)) return;

    /* Knob touch: handled before the filters, which drop capacitive touch */
    if ((type === MidiNoteOn || type === MidiNoteOff) &&
        data[1] >= KNOB_TOUCH_FIRST && data[1] < KNOB_TOUCH_FIRST + KNOB_COUNT) {
        if (type === MidiNoteOn && data[2] > 0 && toolsOpen) dismissTools();
        if (handleNativeTouch(data[1] - KNOB_TOUCH_FIRST, type === MidiNoteOn && data[2] > 0)) return;
        handleKnobTouch(data[1] - KNOB_TOUCH_FIRST, type === MidiNoteOn && data[2] > 0);
        return;
    }

    if (type === AT_POLY_STATUS) {
        const padIndex = data[1] - FIRST_PAD;
        if (padIndex >= 0 && padIndex < PAD_COUNT) handlePressure(padIndex, data[2]);
        return;
    }

    /* Host-level channel pressure (broadcast): apply to every held pad */
    if (type === AT_CHANNEL_STATUS) {
        for (let i = 0; i < held.length; i++) handlePressure(i, data[1]);
        return;
    }

    if (isNoiseMessage(data)) return;
    if (isCapacitiveTouchMessage(data)) return;

    if (type === MidiNoteOn || type === MidiNoteOff) {
        const padIndex = data[1] - FIRST_PAD;
        if (padIndex >= 0 && padIndex < PAD_COUNT) {
            handlePad(type, padIndex, data[2]);
            boostFrames = BOOST_FRAMES;
        }
        else if (data[1] >= FIRST_STEP && data[1] < FIRST_STEP + STEP_COUNT) {
            handleStep(data[1] - FIRST_STEP, type === MidiNoteOn && data[2] > 0);
        }
    } else if (type === MidiCC) {
        handleCC(data[1], data[2]);
    }
};

/* Incoming external MIDI: a note-on flashes the step LED of its channel */
globalThis.onMidiMessageExternal = function (data) {
    if (exiting) return;
    if ((data[0] & 0xF0) === MidiNoteOn && data[2] > 0) {
        midiInFlashUntil[data[0] & 0x0F] = Date.now() + MIDI_IN_FLASH_MS;
    }
};

function stepColor(active, i, now) {
    const on = active & (1 << i);
    if (now < midiInFlashUntil[i]) return on ? MIDI_IN_FLASH_ACTIVE : MIDI_IN_FLASH_IDLE;
    return on ? White : Black;
}

function bankLedColor(bank) {
    return knobBank === bank ? BANK_LED_ON : BANK_LED_OFF;
}

function paintStep(i, active, now) {
    const color = stepColor(active, i, now);
    setLED(FIRST_STEP + i, color, true);
    stepLit[i] = color;
}

function paintBank(bank) {
    const color = bankLedColor(bank);
    setButtonLED(MoveLeft + bank, color, true);
    bankLit[bank] = color;
}

/* One LED frame. Without Schwung's LED queue (skip_led_clear) every write goes straight into the
   ~64 packet MIDI buffer, so a frame is kept to LEDS_PER_FRAME changes plus the refresh writes.
   The track buttons, Play / Record and the rest are Move's: the module never writes them */
function updateLeds() {
    const now = Date.now();
    if (now - lastLedFrame < LED_INTERVAL_MS) return;
    lastLedFrame = now;

    let budget = LEDS_PER_FRAME;
    const active = activeMask();
    /* The steps and the bank buttons are Move's in Move mode */
    if (!moveMode) {
        for (let b = 0; b < KNOB_BANKS && budget > 0; b++) {
            if (bankLit[b] !== bankLedColor(b)) {
                paintBank(b);
                budget--;
            }
        }
        for (let i = 0; i < STEP_COUNT && budget > 0; i++) {
            if (stepLit[i] !== stepColor(active, i, now)) {
                paintStep(i, active, now);
                budget--;
            }
        }
        while (staleCursor < staleLeds.length && budget > 0) {
            setButtonLED(staleLeds[staleCursor++], Black, true);
            budget--;
        }
    }

    for (let i = 0; i < PAD_COUNT && budget > 0; i++) {
        const color = padColor(i);
        if (lit[i] !== color) {
            setLED(FIRST_PAD + i, color, true);
            lit[i] = color;
            budget--;
        }
    }

    const refreshCount = boostFrames > 0 ? REFRESH_BOOST : REFRESH_IDLE;
    if (boostFrames > 0) boostFrames--;
    for (let n = 0; n < refreshCount; n++) {
        const color = padColor(refreshCursor);
        setLED(FIRST_PAD + refreshCursor, color, true);
        lit[refreshCursor] = color;
        refreshCursor = (refreshCursor + 1) % PAD_COUNT;
    }

    if (moveMode) return;

    /* Step and bank LEDs are re-sent too: Move paints its own steps (the playhead, the sequence)
       and the cache can't see that */
    for (let n = 0; n < AUX_REFRESH_PER_FRAME; n++) {
        if (auxCursor < STEP_COUNT) paintStep(auxCursor, active, now);
        else paintBank(auxCursor - STEP_COUNT);
        auxCursor = (auxCursor + 1) % AUX_LED_COUNT;
    }
}

/* Widths of the fixed strings, measured on first use (text_width is only available at runtime) */
let fixedWidths = null;
const labelWidths = new Map();   /* item label -> width */

function widths() {
    if (!fixedWidths) {
        fixedWidths = {
            help: text_width('[Help]'),
            setFree: 126 - (2 + text_width('Set:') + ITEM_GAP),
            chFree: 126 - (2 + text_width('Ch:') + ITEM_GAP)
        };
    }
    return fixedWidths;
}

function labelWidth(label) {
    let w = labelWidths.get(label);
    if (w === undefined) {
        w = text_width(label);
        labelWidths.set(label, w);
    }
    return w;
}

/* Bottom row of the main screen: the track selected on Move */
function drawBottomInfo() {
    print(2, 50, `Track: ${autoChannel()}`, 1);
}

/* "Label: value" row of the knob screen; same highlighting as drawItem */
function drawKnobRow(row, y, label, value) {
    const labelW = labelWidth(label);
    const selected = knobSel === row;
    drawText(2, y, label, selected && !knobEditing);
    const left = 2 + labelW + ITEM_GAP;
    let shown = value;
    while (shown.length > 1 && left + text_width(shown) > 126) shown = shown.slice(0, -1);
    drawText(left, y, shown, selected && knobEditing && row !== KR_NAME);
}

function drawKnobScreen() {
    const slot = knobSlot(lastKnob);
    print(2, 0, `Knob ${lastKnob + 1}`, 1);
    if (knobEditing) {
        const text = '(editing)';
        print(126 - text_width(text), 0, text, 1);
    }
    drawKnobRow(KR_NAME, 10, 'Name:', knobName[slot] || '-');
    drawKnobRow(KR_CH, 20, 'Ch:', knobChannelText(slot));
    drawKnobRow(KR_CC, 30, 'CC:', String(knobCC[slot]));
    drawKnobRow(KR_VALUE, 40, 'Value:', String(knobValue[slot]));
    print(2, 50, `CC bank: ${KNOB_BANK_SPOKEN[knobBank]}`, 1);
}

/* Text, inverted (white box, black text) when highlighted */
function drawText(x, y, text, inverted) {
    if (inverted) {
        fill_rect(x - 1, Math.max(0, y - 1), text_width(text) + 2, 9, 1);
        print(x, y, text, 0);
    } else {
        print(x, y, text, 1);
    }
}

/* "label value": the label is inverted while the item is selected, the value while it is
   being edited. A negative x right-aligns the item to the screen edge. */
function drawItem(item, x, y, label, value) {
    const gap = ITEM_GAP;
    const labelW = labelWidth(label);
    const width = labelW + gap + text_width(value);
    const left = x < 0 ? 128 + x - width : x;
    const selected = selItem === item;
    drawText(left, y, label, selected && !editing);
    drawText(left + labelW + gap, y, value, selected && editing);
}

function drawHelp() {
    print(2, 0, '[HELP]', 1);
    const range = `${helpTop + 1}-${helpTop + HELP_VISIBLE}/${HELP_LINES.length}`;
    print(126 - text_width(range), 0, range, 1);
    for (let i = 0; i < HELP_VISIBLE; i++) print(2, 10 + i * 10, HELP_LINES[helpTop + i], 1);
    print(2, 54, 'Click: exit', 1);
}

function drawResetConfirm() {
    if (resetKnobSlot >= 0) {
        const bank = bankOfSlot(resetKnobSlot);
        print(2, 0, `Reset Knob ${resetKnobSlot % KNOB_COUNT + 1} ${KNOB_BANK_SPOKEN[bank]}?`, 1);
        print(2, 14, 'Name, Ch, CC, value', 1);
    } else {
        print(2, 0, `Reset Set ${preset}?`, 1);
        print(2, 14, 'Name and values go', 1);
    }
    print(2, 24, 'back to defaults.', 1);
    print(2, 40, 'Jog click: reset', 1);
    print(2, 52, 'Back/turn: cancel', 1);
}

function drawTools() {
    print(2, 0, `Tools: ${toolsTargetText()}`, 1);
    for (let i = 0; i < TOOL_COUNT; i++) drawText(2, 11 + i * 10, toolLabel(i), toolsSel === i);
}

function drawUI() {
    const now = Date.now();
    if (now - lastDraw < DRAW_INTERVAL_MS) return;
    lastDraw = now;
    clear_screen();
    if (isTextEntryActive()) {
        drawTextEntry();
        return;
    }
    /* A notice (All notes off) takes the whole screen; the screen underneath is untouched
       and comes back when the notice ends */
    if (Date.now() < noticeUntil) {
        const top = noticeLines[2] ? 14 : noticeLines[1] ? 20 : 26;
        noticeLines.forEach((line, i) => print(Math.max(0, (128 - text_width(line)) >> 1), top + i * 12, line, 1));
        return;
    }
    if (helpOpen) {
        drawHelp();
        return;
    }
    if (resetPending) {
        drawResetConfirm();
        return;
    }
    if (toolsOpen) {
        drawTools();
        return;
    }
    if (knobScreenActive()) {
        drawKnobScreen();
        return;
    }
    const chs = currentChannels();
    print(2, 0, 'Piano Keys', 1);
    const { help, setFree, chFree } = widths();
    drawText(126 - help, 0, '[Help]', selItem === IT_HELP);

    /* The channel list becomes "multi" when the numbers do not fit next to the label */
    let chText = autoMode ? 'Auto' : chs.join(',');
    if (text_width(chText) > chFree) chText = 'multi';
    let setText = presetLabel();
    while (setText.length > 1 && text_width(setText) > setFree) setText = setText.slice(0, -1);
    drawItem(IT_PRESET, 2, 10, 'Set:', setText);
    drawItem(IT_CHANNEL, 2, 20, 'Ch:', chText);
    drawItem(IT_FROM, 2, 30, 'From:', noteName(fromNote));
    drawItem(IT_PROGRAM, RIGHT_COL_X, 30, 'Prg:', String(program));
    drawItem(IT_OUT, 2, 40, 'Out:', OUT_NAMES[output]);
    drawItem(IT_AT, -2, 40, 'AT:', pressureText());
    drawBottomInfo();
}

globalThis.init = function () {
    shutDown = false;
    moveInfoAt = 0;
    moveInfoCache = null;
    lastDraw = 0;
    auxCursor = 0;
    midiInFlashUntil.fill(0);
    trackSyncPending = false;
    forcedTrack = 0;
    trackReleaseCC = -1;
    trackIgnoreUntil = 0;
    trackEchoUntil = 0;
    trackEchoPending = false;
    trackEchoesSeen = false;
    ledTrack = -1;
    trackDownAt.fill(0);
    noticeUntil = 0;
    forwardedHeld.clear();
    held.fill(null);
    forgetLeds();
    clearPressure();
    channelSent = 0;
    channelSentMask = 0;
    staleLeds = [];
    staleCursor = 0;
    exiting = false;
    exitAt = 0;
    exitSteps = [];
    shiftHeld = false;
    closeTextEntry();
    selItem = IT_PRESET;
    editing = false;
    helpOpen = false;
    helpTop = 0;
    clearResetQuestion();
    toolsOpen = false;
    toolsKnob = -1;
    knobTouched.fill(false);
    nativeTouched.fill(false);
    nativeActive = false;
    nativeKnobs = false;
    moveMode = false;
    moveModeStartAt = 0;
    menuDownAt = 0;
    moveShiftOn = false;
    repaintSteps = [];
    moveStepsDown.clear();
    backIgnoreUntil = 0;
    overlayShown = false;
    beginBaseCoRun();
    startStaleClear(true);
    closeKnobScreen();
    knobSel = KR_VALUE;
    knobBank = 0;
    loadSettings();
    autoChannel();
    enterNoteMode();
    announce(`Piano Keys. Track ${autoChannel()}. ${ITEM_NAMES[IT_CHANNEL]}: ${channelSpeech()}. ` +
        `From ${noteName(fromNote)}. Output: ${OUT_SPOKEN[output]}`);
};

globalThis.onResume = function () {
    if (baseCoRun && !coRunActive()) beginBaseCoRun();
    invalidateLedCache();
    forgetLeds();
};

/* Runs from the Back handler and again from onUnload: the second run must not
   write black LEDs over what Move has repainted in the meantime */
let shutDown = false;

function shutdown() {
    if (shutDown) return;
    shutDown = true;
    leaveMoveMode(true);
    endNative();
    releaseForwarded();
    closeTextEntry();
    releaseAll();
    /* Every LED the module manages goes dark: Move only sends the LEDs whose state changes, so
       its repaint would leave a pad, step or bank button that it believes is already lit */
    blankMoveOwnedLeds();
    for (let i = 0; i < PAD_COUNT; i++) setLED(FIRST_PAD + i, Black, true);
    /* Move's repaint after this must reach the LEDs, so the co-run's LED ownership ends now */
    endCoRun();
    baseCoRun = false;
    if (!exiting) {
        /* Schwung ends the module itself (no Move repaint follows): Schwung puts Move's own
           LEDs back, as it does for modules without skip_led_clear */
        if (typeof shadow_set_skip_led_clear === 'function') shadow_set_skip_led_clear(0);
    }
    forgetLeds();
    if (trackReleaseCC >= 0) {
        if (typeof move_midi_inject_to_move === 'function') injectCC(trackReleaseCC, MidiCCOff);
        trackReleaseCC = -1;
    }
    if (saveAt || knobValuesDirty) saveSettings();
}

globalThis.onUnload = shutdown;

globalThis.tick = function () {
    if (exiting) {
        const now = Date.now();
        while (exitSteps.length && exitSteps[0].at <= now) {
            const step = exitSteps.shift();
            move_midi_inject_to_move(step.pkt);
        }
        if (exitAt && !exitSteps.length && now >= exitAt) {
            exitAt = 0;
            if (typeof host_exit_module === 'function') host_exit_module();
        }
        return;
    }
    if (saveAt && Date.now() >= saveAt) saveSettings();
    flushPressure();
    if (!moveMode) syncMoveTrack();
    pollStepHold();
    tickTextEntry();
    updateLeds();
    pollNative();
    pollMoveMode();
    pollRepaint();
    pollBaseCoRun();
    pollMenuHold();
    pollOverlay();
    pollTrackLeds();
    pollKnobLeds();
    if (shiftHeld && knobScreenActive()) holdKnobScreen();   /* the knob screen stays while Shift is held */
    if (!nativeActive && (!moveMode || moveModeStartAt)) drawUI();
};
