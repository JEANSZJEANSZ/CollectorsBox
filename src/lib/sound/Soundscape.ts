import { CALLS, LOOPS, SILENCE, type Mix } from './mix';
import { VOICES, type Channels, type Sound } from './voices';

/** Seconds between two calls: at least the first, at most the sum. */
const PAUSE: Record<(typeof CALLS)[number], [least: number, more: number]> = { thunder: [24, 36], birds: [3.5, 9] };
/** Seconds it takes a sound to come or go, roughly. */
const FADE = 1.2;

/** Plays the mix. Works on a live audio context, and on an offline one to measure what comes out. */
export class Soundscape {
	readonly #ctx: BaseAudioContext;
	readonly #out: GainNode;
	readonly #made = new Map<Sound, AudioBuffer>();
	readonly #loops = new Map<Sound, { source: AudioBufferSourceNode; gain: GainNode }>();
	readonly #timers = new Map<Sound, ReturnType<typeof setTimeout>>();
	#mix: Mix = SILENCE;

	constructor(ctx: BaseAudioContext) {
		this.#ctx = ctx;
		this.#out = ctx.createGain();
		this.#out.gain.value = 0;
		this.#out.connect(ctx.destination);
	}

	/** Fades everything to a loudness from 0 to 1. */
	fadeTo(gain: number, seconds = FADE) {
		glide(this.#out.gain, gain, this.#ctx.currentTime, seconds);
	}

	play(mix: Mix) {
		this.#mix = mix;
		const now = this.#ctx.currentTime;
		for (const id of LOOPS) {
			const wanted = mix[id];
			let loop = this.#loops.get(id);
			if (!loop && wanted > 0) {
				const source = this.#ctx.createBufferSource();
				const gain = this.#ctx.createGain();
				gain.gain.value = 0;
				source.buffer = this.#buffer(id);
				source.loop = true;
				source.connect(gain).connect(this.#out);
				source.start(now, Math.random() * source.buffer.duration);
				loop = { source, gain };
				this.#loops.set(id, loop);
			}
			if (!loop) continue;
			glide(loop.gain.gain, wanted, now, FADE);
			if (wanted === 0) {
				// Gone quiet: let go of it, so nothing is worked out for nobody.
				loop.source.stop(now + FADE * 1.5);
				this.#loops.delete(id);
			}
		}
		for (const id of CALLS) {
			if (mix[id] > 0) this.#wait(id);
			else this.#hush(id);
		}
	}

	/** One sound, once. */
	once(id: Sound, gain = 1, after = 0) {
		const source = this.#ctx.createBufferSource();
		const level = this.#ctx.createGain();
		source.buffer = this.#buffer(id);
		// Never quite the same twice.
		source.playbackRate.value = 0.94 + Math.random() * 0.12;
		level.gain.value = gain;
		source.connect(level).connect(this.#out);
		source.start(this.#ctx.currentTime + after);
	}

	/** Stops thinking of new calls, for as long as nobody can hear them. */
	rest() {
		for (const id of CALLS) this.#hush(id);
	}
	/** Picks up again after `rest`. */
	wake() {
		for (const id of CALLS) if (this.#mix[id] > 0) this.#wait(id);
	}

	#wait(id: (typeof CALLS)[number]) {
		if (this.#timers.has(id)) return;
		const [least, more] = PAUSE[id];
		this.#timers.set(
			id,
			setTimeout(() => {
				this.#timers.delete(id);
				if (id === 'birds') this.#made.delete(id); // another bird
				this.once(id, this.#mix[id] * (0.55 + 0.45 * Math.random()));
				this.#wait(id);
			}, (least + more * Math.random()) * 1000)
		);
	}
	#hush(id: Sound) {
		clearTimeout(this.#timers.get(id));
		this.#timers.delete(id);
	}
	#buffer(id: Sound): AudioBuffer {
		let buffer = this.#made.get(id);
		if (!buffer) {
			const { sampleRate } = this.#ctx;
			const channels: Channels = VOICES[id](sampleRate, Math.random);
			buffer = this.#ctx.createBuffer(channels.length, channels[0].length, sampleRate);
			channels.forEach((c, i) => buffer!.copyToChannel(c, i));
			this.#made.set(id, buffer);
		}
		return buffer;
	}
}

/** Moves a level smoothly from wherever it is now, so nothing ever clicks. */
function glide(param: AudioParam, to: number, now: number, seconds: number) {
	param.cancelScheduledValues(now);
	param.setTargetAtTime(to, now, seconds / 4);
}
