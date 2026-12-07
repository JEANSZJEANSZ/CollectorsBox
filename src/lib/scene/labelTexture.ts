import * as THREE from 'three';

/** Small canvas texture with centered text; used for month box labels and the calendar. */
export function labelTexture(
	lines: { text: string; size: number; y: number; color?: string }[],
	bg: string | null,
	w = 256,
	h = 128
): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	if (bg) {
		g.fillStyle = bg;
		g.fillRect(0, 0, w, h);
	}
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	for (const l of lines) {
		g.fillStyle = l.color ?? '#3a2a20';
		g.font = `700 ${l.size}px ui-rounded, "Segoe UI", system-ui, sans-serif`;
		g.fillText(l.text, w / 2, l.y);
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
