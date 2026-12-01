/** Small touch-friendly form controls built with plain DOM (Obsidian createEl helpers). */

export function row(parent: HTMLElement, label: string, cls = ""): HTMLElement {
	const r = parent.createDiv({ cls: `sbf-row ${cls}` });
	r.createDiv({ cls: "sbf-label", text: label });
	return r.createDiv({ cls: "sbf-control" });
}

export function section(parent: HTMLElement, title: string): HTMLElement {
	const s = parent.createDiv({ cls: "sbf-section" });
	s.createDiv({ cls: "sbf-section-title", text: title });
	return s;
}

export function textInput(parent: HTMLElement, value: string, onChange: (v: string) => void, placeholder = ""): HTMLInputElement {
	const el = parent.createEl("input", { type: "text", cls: "sbf-text" });
	el.value = value;
	el.placeholder = placeholder;
	el.addEventListener("input", () => onChange(el.value));
	return el;
}

export function textArea(parent: HTMLElement, value: string, onChange: (v: string) => void, placeholder = ""): HTMLTextAreaElement {
	const el = parent.createEl("textarea", { cls: "sbf-textarea" });
	el.value = value;
	el.placeholder = placeholder;
	el.rows = 3;
	el.addEventListener("input", () => onChange(el.value));
	return el;
}

/**
 * Number field with − / + buttons (easy to hit with a finger).
 * `nullable`: empty input means "auto" (null).
 */
export function numberInput(
	parent: HTMLElement,
	value: number | null,
	onChange: (v: number | null) => void,
	opts: { step?: number; min?: number; max?: number; nullable?: boolean; placeholder?: string } = {}
): { input: HTMLInputElement; setPlaceholder: (s: string) => void } {
	const step = opts.step ?? 1;
	const wrap = parent.createDiv({ cls: "sbf-number" });
	const minus = wrap.createEl("button", { text: "−", cls: "sbf-step" });
	const input = wrap.createEl("input", { type: "number", cls: "sbf-num" });
	input.inputMode = "numeric";
	const plus = wrap.createEl("button", { text: "+", cls: "sbf-step" });
	input.value = value === null ? "" : String(value);
	if (opts.placeholder) input.placeholder = opts.placeholder;

	const clamp = (n: number) => {
		if (opts.min !== undefined) n = Math.max(opts.min, n);
		if (opts.max !== undefined) n = Math.min(opts.max, n);
		return n;
	};
	const emit = () => {
		if (input.value.trim() === "") {
			onChange(opts.nullable ? null : clamp(0));
			return;
		}
		const n = Number(input.value);
		if (!isNaN(n)) onChange(clamp(n));
	};
	const bump = (dir: number) => {
		const cur = input.value.trim() === "" ? Number(input.placeholder) || 0 : Number(input.value) || 0;
		input.value = String(clamp(cur + dir * step));
		emit();
	};
	input.addEventListener("input", emit);
	minus.addEventListener("click", (e) => { e.preventDefault(); bump(-1); });
	plus.addEventListener("click", (e) => { e.preventDefault(); bump(1); });
	return { input, setPlaceholder: (s: string) => (input.placeholder = s) };
}

export function select(parent: HTMLElement, options: [string, string][], value: string, onChange: (v: string) => void): HTMLSelectElement {
	const el = parent.createEl("select", { cls: "dropdown sbf-select" });
	for (const [v, label] of options) el.createEl("option", { value: v, text: label });
	el.value = value;
	el.addEventListener("change", () => onChange(el.value));
	return el;
}

export function toggle(parent: HTMLElement, label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
	const el = parent.createEl("label", { cls: "sbf-toggle" });
	const cb = el.createEl("input", { type: "checkbox" });
	cb.checked = value;
	el.createSpan({ text: label });
	cb.addEventListener("change", () => onChange(cb.checked));
	return el;
}

/** Chips that cycle through states on tap. states[0] is "off". */
export function cycleChip(
	parent: HTMLElement,
	label: string | (() => string),
	states: { value: string; mark: string; cls: string }[],
	value: string,
	onChange: (v: string) => void
): { el: HTMLElement; refresh: () => void } {
	const chip = parent.createEl("button", { cls: "sbf-chip" });
	let cur = value;
	const paint = () => {
		const st = states.find((s) => s.value === cur) ?? states[0];
		chip.empty();
		chip.className = `sbf-chip ${st.cls}`;
		if (st.mark) chip.createSpan({ cls: "sbf-chip-mark", text: st.mark });
		chip.createSpan({ text: typeof label === "function" ? label() : label });
	};
	paint();
	chip.addEventListener("click", (e) => {
		e.preventDefault();
		const i = states.findIndex((s) => s.value === cur);
		cur = states[(i + 1) % states.length].value;
		onChange(cur);
		paint();
	});
	return { el: chip, refresh: paint };
}

export const ON_OFF = [
	{ value: "", mark: "", cls: "" },
	{ value: "on", mark: "✓", cls: "is-on" }
];
