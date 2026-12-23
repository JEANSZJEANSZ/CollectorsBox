import { SILENCE, type Mix } from './mix';
import { DEFAULT_SOUND, loadSound, loudness, saveSound } from './settings';
import { Soundscape } from './Soundscape';

/** The sound of the room: one for the whole app. Silent until someone switches it on. */
class RoomSound {
	on = $state(DEFAULT_SOUND.on);
	volume = $state(DEFAULT_SOUND.volume);

	#ctx: AudioContext | null = null;
	#scape: Soundscape | null = null;
	#mix: Mix = SILENCE;
	#stopping: ReturnType<typeof setTimeout> | undefined;
	#landed = 0;
	/** Switched on last time, but the browser has not had a tap yet. */
	#waiting = false;

	/** Call in the browser: reads what was chosen last time and waits for the first tap. Returns the way to stop. */
	begin(): () => void {
		({ on: this.on, volume: this.volume } = loadSound());
		this.#waiting = this.on;
		// Browsers only allow sound after a tap. A tap on the sound button itself is handled by `toggle`.
		const ontap = (e: MouseEvent) => {
			if (this.on && this.#ctx?.state !== 'running' && !(e.target instanceof Element && e.target.closest('[data-sound]'))) this.#start();
		};
		const onhide = () => (document.hidden ? this.#fadeOut(0.15) : this.on && this.#ctx && this.#start());
		window.addEventListener('click', ontap, true);
		document.addEventListener('visibilitychange', onhide);
		return () => {
			window.removeEventListener('click', ontap, true);
			document.removeEventListener('visibilitychange', onhide);
			this.#fadeOut();
		};
	}

	toggle() {
		// On, but not heard yet: this tap is what it was waiting for.
		if (this.#waiting) return this.#start();
		this.on = !this.on;
		this.#save();
		if (this.on) this.#start();
		else this.#fadeOut();
	}
	setVolume(volume: number) {
		this.volume = volume;
		this.#save();
		if (this.on) this.#scape?.fadeTo(loudness(volume), 0.2);
	}
	/** What there is to hear in the room now. */
	setMix(mix: Mix) {
		this.#mix = mix;
		if (this.on && this.#ctx?.state === 'running') this.#scape?.play(mix);
	}

	/** Something was put down in the room. */
	thud() {
		// A table lands together with everything on it: that is one sound.
		if (performance.now() - this.#landed < 120) return;
		this.#landed = performance.now();
		this.#once('thud', 0.8);
	}
	/** A keepsake lands on the desk. */
	tap() {
		this.#once('tap', 1);
	}
	#once(id: 'thud' | 'tap', gain: number) {
		if (this.on && this.#ctx?.state === 'running') this.#scape?.once(id, gain);
	}

	#save() {
		saveSound({ on: this.on, volume: this.volume });
	}
	#start() {
		this.#waiting = false;
		clearTimeout(this.#stopping);
		if (!this.#ctx) {
			if (typeof AudioContext === 'undefined') return;
			this.#ctx = new AudioContext();
			this.#scape = new Soundscape(this.#ctx);
		}
		const scape = this.#scape!;
		this.#ctx.resume().then(
			() => {
				if (!this.on || document.hidden) return;
				scape.play(this.#mix);
				scape.wake();
				scape.fadeTo(loudness(this.volume));
			},
			() => {} // not allowed yet; the next tap tries again
		);
	}
	/** Goes quiet, then stops the work altogether; also when the tab is out of sight. */
	#fadeOut(seconds = 0.6) {
		this.#scape?.rest();
		this.#scape?.fadeTo(0, seconds);
		clearTimeout(this.#stopping);
		this.#stopping = setTimeout(() => void this.#ctx?.suspend(), seconds * 1500);
	}
}

export const sound = new RoomSound();
