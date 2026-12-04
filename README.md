# Piano Keys – Schwung module for Ableton Move

An overtake module that turns the 32 pads into a piano keyboard instead of Move's original in-key / chromatic mode. Works as a simple MIDI controller, can send things even on multiple MIDI channels. Knobs and aftertouch can be set to different CCs. When Ch is Auto and Out includes Move (Move or Move+USB), touching a knob hands the knobs over to Move, so they control Move's own parameters instead of sending CC (Shift + touch opens the module's own knob screen instead).

<p align="center">
  <img src="images/Piano_Keys.png" alt="Piano Keys on Ableton Move" width="700">
</p>

```
Row 4  –   C#   D#  –   F#  G#   A#  –      (black, magenta)   upper octave
Row 3  C   D    E   F   G   A    B   C      (white)            upper octave
Row 2  –   C#   D#  –   F#  G#   A#  –      (black, magenta)   lower octave
Row 1  C   D    E   F   G   A    B   C      (white)            lower octave
```

Unused pads (between E–F and B–C, and the first pad of the black rows) stay dark. A pressed key lights up green.

The black key layout is switched in the Tools screen (**Menu** button, row **Black layout**; saved, applies to all presets). The default is layout 2, where C# is on the second pad, so the black keys sit between the white keys like on a piano. In layout 1 the first pad is C#, which lets one more black key (the upper C#) fit on each black row:

```
Layout 2 (default, C# on the second pad)   Layout 1 (C# on the first pad)
Black row:  –   C#  D#   –   F#  G#  A#   –        C#  D#   –   F#  G#  A#   –   C#
White row:  C   D   E    F   G   A   B    C        C   D    E   F   G   A    B   C
```

## Controls

| Control | Function |
|---|---|
| Track buttons 1–4 | Select that Move track. With Ch = Auto the channel follows the track (track N = channel N); with fixed channels the channel setting is not changed. The track buttons' LEDs are Move's own (the module does not paint them); the selected track is shown in the bottom row of the screen (`Track: N`) |
| Left / Right | Select knob bank L / R: the 8 knobs send the CCs of the active bank (16 CCs in total). Starts on L and returns to L when the Set changes; the button of the active bank is lit (the other is dark). The knob screen stays open on a bank change and shows the new bank's values (an edit in progress carries on) |
| Step buttons 1–16 | Toggle MIDI channels 1–16 on release; switching off the only active channel returns to Ch = Auto; holding a step for 1 s instead leaves only that channel on (also from Auto); notes, aftertouch and knob CCs go to every active channel. Active steps are lit and show the channels the pads play on (with Ch = Auto the step of the selected track's channel). A note-on received on the external MIDI input (USB-A) flashes the step of its channel for 100 ms: bright green on an active step, dim green on an inactive one (CCs and other messages do not flash) |
| Jog turn | Moves the highlighted (inverted) label: Preset / Ch / From / Prg / Out / AT |
| [Help] (top right) | Selectable with the jog turn (Set stays the initial selection). Jog click opens a short list of the buttons that cannot be changed on the main screen; the jog scrolls it line by line, the bottom line always reads "Click: exit" (jog click or Back closes it) |
| Jog click | Toggles editing: the value of the highlighted label becomes inverted and the jog changes it (Preset 0–9, Ch, From = lowest note, Prg = program change 0–127 sent on every change, Out, AT = pad pressure Off / Poly / Chan / CC1 / CC2 … CC127, default Poly). Program change and pressure CC are saved. Changing the Preset stores the current settings in the old preset and loads the new one (Ch, From, Prg, Out, AT and the knob CC numbers); no program change is sent on a preset switch, the stored Prg only applies to later changes. The label on screen is "Set:"; the channel list shows "multi" when the channel numbers do not fit |
| Menu (Note/Session button) | A tap (acted on at release) opens the Tools screen for the Set, or, when the knob screen is shown (knob touched, being edited, within its 1.2 s follow-up, or Shift still held), for that knob. The Set or knob is named in the title (`Tools: Set 3`, `Tools: Knob 2`). Jog turn picks, jog click runs, Back (or Menu again) closes it; touching a knob or pressing Capture / Undo / Mute / Delete closes it too. **Rename**: renames the Set or the knob with Schwung's on-screen keyboard (jog turn = pick, jog click = enter, OK = confirm, Back = cancel; the pads and other buttons are ignored while it is open; lower and upper case letters; Set names up to 16 characters, shown after "Set:", an empty name shows the Set number; knob names up to 14 characters). **Reset**: asks for a confirmation ("Reset Set …?" / "Reset Knob …?"); a jog click confirms, Back, Menu or a jog turn cancels (back to Tools). A Set reset clears the name and sets Ch = Auto, From, Prg, Out, AT and the knob CC numbers back to their defaults (the other Sets are untouched); a knob reset clears name, Ch = Pad, default CC, value 64 (nothing is sent). **All notes off**: releases the held pads and sends CC 123 on all 16 channels to the selected output(s); the display shows "All notes off". **Black layout**: the fourth row, showing the current layout (`Black layout: 2`); a jog click toggles C# on the second pad (2, default) or on the first pad (1, one more black key fits), and the Tools screen stays open with the new value. **Move mode**: the last row; a jog click starts the Move mode (see below), the same as holding Menu for 0.8 s. The screen reader announces the tool, the question, the result and the cancellation |
| Up / Down | Octave (From shifts by 12 semitones) |
| Capture | Sent to Move only when Move is an output target (Out = Move or Move+USB), whatever the Ch setting; it acts on the track selected on Move (`Track: N` on the screen). Never sent to USB, so external synths are unaffected. While the button is held and for ~2.5 s after, the screen goes to Move (Schwung co-run), so Move shows its own feedback; then the module's screen returns (the LEDs under the knobs are cleared, as Move may have lit them). Pressed with Shift, the buttons reach Move with Shift too (Shift is injected around the press, otherwise it is never passed on), so Move's own Shift variants work |
| Undo | Sent to Move like Capture; the screen goes to Move while the button is held and for ~1.5 s after |
| Mute | Sent to Move like Capture (screen to Move while held and ~1.5 s after) |
| Play / Record | Handled by Move itself (start/stop, record), LEDs included: the module does not touch them |
| X (Delete) | Sent to Move like Capture (screen to Move while held and ~1.5 s after) |
| Back | Exit the module (in Move mode Back belongs to Move: hold Menu to leave the mode first). A Back within 1 s after any other screen went away (the knob screen, a notice, Help, Tools, the reset question, the name keyboard, or the hand-over to Move), whether by itself or by a Back/click, is ignored, so a late press meant for that screen does not exit the module |
| Knobs 1–8 | Send MIDI CC of the active bank (default CC 71–78 in bank L, CC 79–86 in bank R; value 0–127, faster turn = bigger steps; each bank keeps its own values, saved per Set) |
| Touch knob (Ch = Auto, Out = Move or Move+USB) | Hands the knobs and the screen over to Move (Schwung co-run), so the knob does its native job on the track selected on Move. The module keeps the pads, buttons and jog, and forwards the touch to Move. Back, a jog turn or click, or 2 s after the last release, returns to the module's screen (the LEDs under the knobs are cleared). A Back pressed within 1 s of the return is ignored, so a late press does not exit the module by accident. **Shift + touch** opens the module's own knob screen (next row) without the hand-over; the knob screen stays while Shift is held. Needs a Schwung that offers `shadow_corun_begin_cede`; otherwise the module's knob screen is used |
| Touch knob (otherwise) | The knob screen replaces the main screen while the knob is held and for 1.2 s after: `Knob N`, `Name:`, `Ch:`, `CC:`, `Value:` and `CC bank:`. The jog turn picks a row and the jog click edits it (`(editing)` appears top right; the Name row opens Schwung's on-screen keyboard instead, up to 14 characters). `Ch: Pad` sends on the channels the pads play on, `Ch: 1`–`16` fixes one channel for that knob. While editing, touching another knob shows that knob and the jog keeps changing the same row; jog click or Back ends editing. Name, channel, CC and value are saved per knob and per Set |
| Shift + Volume touch + jog click | Exit (built into Schwung) |

**Move mode**: holding **Menu** for 0.8 s (or Tools → Move mode) hands Move everything except the pads, Menu and Up / Down. First the module's screen shows "Move mode on / Hold Menu: back / Tap Menu: Session" for 2 s; then Move gets the screen, and the module makes Move repaint its pad and step LEDs (the Session / Note switch and a press of the selected track's button are sent on Move's behalf), so they show Move's own colors again. The screen, knobs, track buttons, Back, the step buttons, transport, Capture / Undo / Mute / Delete, Loop, Copy, the jog and so on work as on a stock Move, while the pads keep playing the piano (on the channel of the track selected on Move with Ch = Auto) and Up / Down keep shifting the octave. The module's own screen and LEDs are replaced by Move's (except the pads); the LEDs of the knobs, steps, tracks and transport are Move's again. **Holding Menu** (0.8 s) leaves the Move mode and brings the module's screen back (the hold that started it only enters); from there Back exits the module as usual (a Back within 1 s after leaving is ignored). A **Menu tap** (acted on at release) is for the Session mode: the module exits like Back (Session/Note switch and the track button) and then presses Menu on Move's behalf, so Move ends up in Session mode. Because the pads belong to the module, Move's pad functions (Session view, drum pad selection, step entry with pads) are not available while the module runs. Buttons that would take Move out of its Note mode are handled the same way: **Shift + Step 1, Step 9 or Step 13** and **Sample** make the module exit like Back and then press that button on Move's behalf, so Move opens that function itself (Set menu, key/scale menu, sampling, …). Move mode needs Out = Move or Move+USB and a Schwung that offers `shadow_corun_set_led_cede_mask` (otherwise a notice is shown). The screen reader announces "Move mode on" and "Move mode off".

**Auto channel** (Ch: Auto): the module assumes track N ↔ channel N, so the pads play on the channel of the track selected on Move (the matching step LED is lit). The module starts on the track selected on Move. On start the module also presses that track's button on Move's behalf, so if Move was in Session mode it switches to Note mode on the selected track (in Note mode this changes nothing). Start and exit are therefore consistent: Move is in Note mode on the selected track both when the module starts and when it exits. During takeover the track buttons belong to the module, so use the track buttons to switch tracks. The track is only ever changed with the track buttons: a channel setting, even 1–4, never presses a track button on Move's behalf. Use the jog and the step buttons to set fixed channels. Pressing a step button leaves Auto and selects that channel; further steps add or remove channels; pressing the only active channel's step again returns to Auto. With fixed channels the track buttons still switch the Move track but leave the channels as set.

Notes, pressure, program change and the knob CCs (with Ch: Pad) go to the selected output(s) on the channels shown by the lit steps: with Ch = Auto the channel of the selected track (track N = channel N, also to USB), with step-button channels (Ch not Auto) exactly those channels. Knobs with a fixed channel always send on it. The buttons Capture / Undo / Mute / Delete go to the track selected on Move whenever Move is an output target, whatever Ch is set to; with channels that do not belong to that track (e.g. only channel 16) they still act on it, but its sound only follows if its MIDI In is Auto or that channel.

**Track selection**: if a Move track's MIDI In channel is "Auto", it plays whatever channel arrives as long as it is the *selected* track. Since the module owns the track buttons, whenever you pick a track with a track button it presses that button on Move's behalf (and retries until Move reports that track selected). A channel setting never selects a track. The module cannot see the tracks' MIDI In settings: for the sound to follow, set each track's MIDI In to its own channel (1–4) in Move; a track whose MIDI In is Off plays nothing.

**LEDs**: the module declares `skip_led_clear`, so Schwung does not clear any LED when the module starts (and starts it at once, without the ~0.5 s loading delay); Move's own LEDs, including the track buttons and Play / Record, stay Move's, and the module does not suppress Move's LED sysex. The module itself clears only what it does not use (the rings under the knobs and the step icons), paints the pads and the steps and lights the button of the active knob bank. Move may repaint a pad or step LED now and then (e.g. the playhead on the steps), so the module re-sends them round-robin (a few USB-MIDI packets per 8 ms frame). The pads are not cleared on exit. On Back the module asks Schwung for a native LED repaint (`shadow_set_skip_led_clear`) instead of the usual replay of the pre-start LED state, clears the steps and the bank buttons, then switches Move to Session mode (the Note/Session toggle) and presses the selected track's button on Move's behalf (so the selection does not change), which returns Move to Note mode and makes it redraw its pads and steps, and exits ~0.3 s later. If Schwung ends the module itself (Shift + Volume touch + jog click), the pads are cleared and Schwung restores Move's LEDs as usual.

Notes go to Move's own tracks by default (cable-2 injection), so the track listening on the chosen channel plays them. The Out setting (jog) also lets you send them to a USB-A device.

**Notices**: All notes off shows its message on the whole screen for 2.5 s, whichever screen was shown (main, Knob, Help). Then the previous screen returns; if it was the Knob screen without editing or touch, it stays for its usual 1.2 s before the main screen comes back. Capture, Undo, Mute and Delete show no notice of their own: Move's screen is shown instead (see the button table).

**Knob CCs**: they use the same channel and output target as the notes. Exception: with Ch = Auto and Out = Move or Move+USB, touching a knob hands the knobs and the screen over to Move (Schwung co-run), so that knob works as Move's native knob on the track selected on Move and the module sends no CC for it. This lasts until Back, a jog turn or click, or 2 s after the last release. Hold Shift while touching to use the module's knob screen and CCs instead. With fixed channels (Ch not Auto) or Out = USB the knobs always send CC. This needs a Schwung that offers `shadow_corun_begin_cede`; without it the knobs always send CC. The 10 presets (channels, From, program, output, pressure mode and CC, knob CC assignments, names, channels and values) and their names, the active preset and the black key layout are saved to `/data/UserData/schwung/piano-keys/settings.json` and restored on the next start. Knob values are kept in memory while turning and written to the file when the Set changes or the module exits (not on every turn); to save them on exit, leave the module with the Back button; changing a knob's CC number or resetting the Set sets the value back to 64.

## Screen reader

When Schwung's screen reader (TTS) is on, the module announces its state: on start (track, channel, lowest note, output), on every jog selection and edit, track selection (track and channel), channel and step toggles, octave, output, black key layout, Capture / Undo / Mute / Delete (the button and the track), the Tools screen and its tools, Move mode on and off, knob touch or turn (knob, name, CC number, channel when fixed, value), the knob screen rows (jog selection and editing: Name, Channel, CC, Value), knob renaming, and knob bank changes (also with the new bank's value of the selected row). Pad notes are not announced.

## Installation

```bash
./scripts/install.sh [move.local]   # scp to /data/UserData/schwung/modules/overtake/piano-keys/
./scripts/build.sh                  # dist/piano-keys-module.tar.gz (for Schwung Manager)
```

After installing, restart Schwung and pick "Piano Keys" from the overtake modules.

## Release (install from GitHub in Schwung)

You can install this module from Schwung's web UI with Install Custom Module on the bottom of the Module screen.


## License

[MIT](LICENSE)

## Info

Developed with help of an AI, testing in progress (by human)...