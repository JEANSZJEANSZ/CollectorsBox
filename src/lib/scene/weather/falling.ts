/**
 * What falls or drifts outside the window, drawn on one plane just behind the glass.
 * Shapes are measured in centimetres and are larger than life, because on a phone the whole window
 * is only about 90 pixels wide. `WIND` is how far things blow sideways for each centimetre they fall.
 */
export const FALLING = {
	rain: { RAIN: '', WIND: '0.07', HEAVY: '0.0' },
	storm: { RAIN: '', WIND: '0.26', HEAVY: '1.0' },
	snow: { SNOW: '' },
	fog: { FOG: '' },
	petals: { PETALS: '', SPARSE: '0.22' },
	leaves: { LEAVES: '', SPARSE: '0.2' }
} satisfies Record<string, Record<string, string>>;

export const WIDTH = 190;
export const HEIGHT = 230;

export const VERTEX = `varying vec2 vAt; void main() { vAt = uv * vec2(${WIDTH}.0, ${HEIGHT}.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export const FRAGMENT = `
	varying vec2 vAt;
	uniform float time, strength, night;
	uniform vec3 air, top, bottom;
	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
	float noise(vec2 p) {
		vec2 i = floor(p), f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
	}
	// Lays a colour over what is there already. Colours are multiplied by their own opacity.
	void lay(inout vec4 under, vec3 color, float a) { under = vec4(color * a, a) + under * (1.0 - a); }

	#ifdef RAIN
		// Streaks in narrow columns, each with its own speed and rhythm.
		float streaks(vec2 p, float column, float speed, float len, float width, float px) {
			p.x += p.y * WIND;
			float c = floor(p.x / column);
			float h = hash(vec2(c, column));
			float gap = len * (2.0 + 1.6 * h);
			float y = p.y + time * speed * (0.85 + 0.3 * h) + h * 517.0;
			float drop = floor(y / gap);
			float k = fract(y / gap) * gap / len; // 0 at the bottom of the streak, 1 at its thin top
			float x = (fract(p.x / column) - 0.3 - 0.4 * hash(vec2(c, drop))) * column;
			float w = max(width, px * 0.6);
			return (1.0 - smoothstep(w * 0.35, w, abs(x))) * smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.35, 1.0, k));
		}
		// Drops running down the glass: they wait, then slip, and leave a wet trail that dries up.
		vec2 runs(vec2 p, float px) {
			const float COLUMN = 21.0;
			float c = floor(p.x / COLUMN);
			float h = hash(vec2(c, 3.0));
			float t = time * (0.05 + 0.035 * h) + h * 9.0;
			float round_ = floor(t), k = fract(t);
			float slip = k + 0.045 * sin(k * 31.4) ;
			float y = p.y - (${HEIGHT}.0 * (1.08 - 1.16 * slip));
			float x = (fract(p.x / COLUMN) - 0.25 - 0.5 * hash(vec2(c, round_))) * COLUMN + sin(p.y * 0.12 + h * 6.0) * 1.3;
			float r = max(1.7 + 0.5 * h, px * 1.1);
			float bead = 1.0 - smoothstep(r * 0.75, r, length(vec2(x, y * (y > 0.0 ? 0.6 : 1.0))));
			float trail = (1.0 - smoothstep(r * 0.3, r * 0.6, abs(x))) * step(0.0, y) * exp(-y / 34.0);
			return vec2(bead, trail);
		}
	#endif

	#ifdef SNOW
		float flakes(vec2 p, float cell, float speed, float radius, float px) {
			p += vec2(sin(time * 0.35 + p.y * 0.02) * 5.0 + time * 1.5, time * speed);
			vec2 id = floor(p / cell);
			vec2 at = (0.3 + 0.4 * vec2(hash(id), hash(id + 5.0))) * cell;
			at.x += sin(time * (0.5 + hash(id + 9.0)) + id.y) * cell * 0.1;
			float r = max(radius * (0.7 + 0.5 * hash(id + 2.0)), px * 0.9);
			return (1.0 - smoothstep(r * 0.55, r, distance(mod(p, cell), at))) * step(0.22, hash(id + 13.0));
		}
	#endif

	#if defined(PETALS) || defined(LEAVES)
		mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
		// Tumbling shapes, one at most in each square; returns the spot on the shape, and its own random number.
		vec3 tumble(vec2 p, float cell, float speed, float wind) {
			p += vec2(time * wind, time * speed);
			vec2 id = floor(p / cell);
			float h = hash(id + cell);
			vec2 at = (0.36 + 0.28 * vec2(hash(id + 1.0), hash(id + 5.0))) * cell;
			at.x += sin(time * (0.7 + 0.5 * h) + h * 40.0) * cell * 0.12;
			vec2 q = turn(h * 6.28 + sin(time * (0.5 + h) + h * 20.0) * 1.1 + time * 0.25 * (h - 0.5)) * (mod(p, cell) - at);
			// Turning over in the air makes it look narrower.
			q.y /= 0.45 + 0.55 * abs(cos(time * (0.6 + 0.6 * h) + h * 30.0));
			return vec3(q, h < SPARSE ? -1.0 : fract(h * 57.0));
		}
	#endif

	void main() {
		vec2 p = vAt;
		float px = fwidth(p.y); // size of a pixel, in centimetres
		vec4 c = vec4(0.0);

		#ifdef RAIN
			float far = streaks(p + 31.0, 5.0, 210.0, 20.0, 0.45, px);
			float near = streaks(p, 10.0, 290.0, 34.0, 0.8, px);
			vec3 wet = mix(bottom * 1.5 + 0.1, air, 0.6);
			// A veil of fine rain, thicker towards the ground.
			lay(c, bottom * 1.1, (0.28 + 0.1 * HEAVY) * (1.0 - smoothstep(20.0, 170.0, p.y)));
			lay(c, wet, far * (0.4 + 0.15 * HEAVY));
			lay(c, wet, near * (0.72 + 0.1 * HEAVY));
			vec2 run = runs(p, px);
			lay(c, wet, run.y * 0.4);
			lay(c, min(wet * 1.25, 1.0), run.x * 0.9);
		#endif

		#ifdef SNOW
			// A snowy hill with a few firs, far away.
			float hill = 66.0 + 9.0 * sin(p.x * 0.031 + 0.6) + 3.0 * sin(p.x * 0.083);
			lay(c, mix(air, bottom, 0.25), 1.0 - smoothstep(hill - px, hill + px, p.y));
			lay(c, air, flakes(p + 40.0, 12.0, 13.0, 1.0, px) * 0.75);
			lay(c, air, flakes(p + 11.0, 18.0, 19.0, 1.7, px) * 0.9);
			lay(c, air, flakes(p, 29.0, 27.0, 2.9, px));
		#endif

		#ifdef FOG
			// Two rows of round treetops, sinking into the mist.
			vec3 mist = mix(bottom, air, 0.12);
			for (int i = 0; i < 2; i++) {
				float n = float(i);
				float wide = 19.0 + 8.0 * n;
				float x = p.x / wide + n * 0.37;
				float h = 0.0;
				for (int j = -1; j <= 1; j++) {
					// Each crown reaches past its neighbours, so there are no gaps down to the ground.
					float id = floor(x) + float(j);
					float off = x - id - 0.5;
					h = max(h, 112.0 - 33.0 * n + 24.0 * hash(vec2(id, n)) - (15.0 + 5.0 * n) * off * off * 1.6);
				}
				h += 3.0 * noise(p / 3.5);
				float tree = 1.0 - smoothstep(h - 1.5 - px, h + 1.5 + px, p.y);
				vec3 leaf = mix(mix(vec3(0.09, 0.17, 0.15), vec3(0.006, 0.011, 0.024), night), mist, 0.48 - 0.3 * n - 0.12 * night);
				lay(c, leaf, tree * smoothstep(-5.0, 75.0 - 15.0 * n, p.y));
			}
			float drift = noise(vec2(p.x / 62.0 + time * 0.045, p.y / 20.0)) * 0.6 + noise(vec2(p.x / 30.0 - time * 0.035, p.y / 11.0 + 4.0)) * 0.4;
			lay(c, mist, smoothstep(0.3, 0.75, drift) * (0.62 - 0.3 * smoothstep(60.0, 190.0, p.y)));
			lay(c, mist, 0.8 * (1.0 - smoothstep(25.0, 85.0, p.y)));
		#endif

		#ifdef PETALS
			for (int i = 0; i < 3; i++) {
				float n = float(i);
				vec3 q = tumble(p + n * 37.0, 21.0 + 8.0 * n, 13.0 + 5.0 * n, 6.0 + 2.0 * n);
				if (q.z < 0.0) continue;
				float size = max(2.6 + 1.1 * n, px * 1.9);
				vec2 s = q.xy / size;
				// An egg shape with a small notch at its wide end.
				float d = length(vec2(s.x, s.y * (1.35 - 0.3 * s.x))) + 0.35 * smoothstep(0.35, 0.0, abs(s.y)) * smoothstep(0.55, 1.0, s.x);
				float soft = px / size;
				vec3 pink = mix(vec3(0.88, 0.2, 0.38), vec3(1.0, 0.6, 0.7), clamp(s.x * 0.5 + 0.35 + 0.3 * q.z, 0.0, 1.0));
				lay(c, pink * mix(vec3(1.0), air, 0.4), 1.0 - smoothstep(1.0 - soft, 1.0 + soft, d));
			}
		#endif

		#ifdef LEAVES
			for (int i = 0; i < 3; i++) {
				float n = float(i);
				vec3 q = tumble(p + n * 53.0, 27.0 + 8.0 * n, 17.0 + 6.0 * n, 9.0 + 4.0 * n);
				if (q.z < 0.0) continue;
				float size = max(4.4 + 1.7 * n, px * 3.0);
				vec2 s = q.xy / size;
				float soft = px / size * 1.4;
				// Pointed at both ends, with a stalk and a darker vein.
				float blade = abs(s.y) - 0.52 * (1.0 - s.x * s.x);
				float stalk = max(abs(s.y) - 0.07, abs(s.x + 1.2) - 0.35);
				float a = (1.0 - smoothstep(-soft, soft, blade)) * step(abs(s.x), 1.0);
				a = max(a, 1.0 - smoothstep(-soft, soft, stalk));
				vec3 color = q.z < 0.3 ? vec3(0.72, 0.13, 0.05) : q.z < 0.6 ? vec3(0.9, 0.34, 0.05) : q.z < 0.85 ? vec3(0.93, 0.56, 0.1) : vec3(0.42, 0.2, 0.09);
				color *= 1.0 - 0.35 * (1.0 - smoothstep(0.03, 0.03 + soft, abs(s.y)));
				lay(c, color * mix(vec3(1.0), air, 0.35), a);
			}
		#endif

		c *= strength;
		if (c.a < 0.004) discard;
		gl_FragColor = vec4(c.rgb / c.a, c.a);
		#include <colorspace_fragment>
	}`;
