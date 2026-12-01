import type { Ability, ForgeData } from "./model.ts";
import { diceAverage, signed } from "./calc.ts";
import type { Derived } from "./calc.ts";

/**
 * Text codes (tetra-cube compatible):
 *   [MON] / [MONS]        short name / plural
 *   [STR]                 ability modifier, e.g. "+3"
 *   [STR ATK]             attack bonus (mod + PB)
 *   [STR SAVE]            save DC (8 + mod + PB)
 *   [STR 2D6]             damage: "10 (2d6 + 3)"
 *   [2D6]                 dice: "7 (2d6)"
 * Any code may carry an adjustment: [STR ATK + 1], [DEX 1D8 - 2], [WIS SAVE +2]
 */

const CODE = /\[([A-Za-z0-9 +\-]+)\]/g;

export function monName(d: ForgeData): string {
	return d.shortName.trim() || `the ${d.name.trim().toLowerCase()}`;
}

export function monPlural(d: ForgeData): string {
	return d.plural.trim() || `${monName(d)}s`;
}

function capitalizeIfSentenceStart(text: string, offset: number, value: string): string {
	const before = text.slice(0, offset).trimEnd();
	if (before === "" || /[.!?:]$/.test(before) || before.endsWith("_") || before.endsWith("*")) {
		return value.charAt(0).toUpperCase() + value.slice(1);
	}
	return value;
}

function dice(count: number, sides: number, bonus: number): string {
	const avg = Math.max(1, diceAverage(count, sides) + bonus);
	const b = bonus === 0 ? "" : ` ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}`;
	return `${avg} (${count}d${sides}${b})`;
}

export function expandCodes(text: string, d: ForgeData, der: Derived): string {
	return text.replace(CODE, (whole, inner: string, offset: number) => {
		const s = inner.trim().toUpperCase().replace(/\s+/g, " ");

		if (s === "MON") return capitalizeIfSentenceStart(text, offset, monName(d));
		if (s === "MONS") return capitalizeIfSentenceStart(text, offset, monPlural(d));

		// optional trailing adjustment "+ 1" / "-2"
		const m = s.match(/^(.*?)\s*([+-])\s*(\d+)$/);
		let core = s;
		let adj = 0;
		if (m && m[1]) {
			core = m[1].trim();
			adj = (m[2] === "-" ? -1 : 1) * Number(m[3]);
		}

		const parts = core.split(" ");
		const ab = parts[0].toLowerCase() as Ability;
		const isAbility = ab in der.mods;

		if (isAbility && parts.length === 1) return signed(der.mods[ab] + adj);
		if (isAbility && parts[1] === "ATK") return signed(der.mods[ab] + der.pb + adj);
		if (isAbility && parts[1] === "SAVE") return String(8 + der.mods[ab] + der.pb + adj);

		const diceMatch = (isAbility ? parts[1] : parts[0])?.match(/^(\d+)D(\d+)$/);
		if (diceMatch && parts.length === (isAbility ? 2 : 1)) {
			const bonus = (isAbility ? der.mods[ab] : 0) + adj;
			return dice(Number(diceMatch[1]), Number(diceMatch[2]), bonus);
		}
		return whole; // unknown code — leave as is
	});
}
