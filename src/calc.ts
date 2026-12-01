import { ABILITIES, SKILLS } from "./model.ts";
import type { Ability, ForgeData, Size } from "./model.ts";

export function mod(score: number): number {
	return Math.floor((score - 10) / 2);
}

export function signed(n: number): string {
	return n >= 0 ? `+${n}` : `${n}`;
}

export function crToNumber(cr: string): number {
	if (cr.includes("/")) {
		const [a, b] = cr.split("/").map(Number);
		return b ? a / b : 0;
	}
	const n = Number(cr);
	return isNaN(n) ? 0 : n;
}

export function pbForCr(cr: string): number {
	const n = crToNumber(cr);
	if (n < 1) return 2;
	return Math.floor((Math.ceil(n) - 1) / 4) + 2;
}

const XP: Record<string, number> = {
	"0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100,
	"5": 1800, "6": 2300, "7": 2900, "8": 3900, "9": 5000, "10": 5900, "11": 7200,
	"12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000, "17": 18000,
	"18": 20000, "19": 22000, "20": 25000, "21": 33000, "22": 41000, "23": 50000,
	"24": 62000, "25": 75000, "26": 90000, "27": 105000, "28": 120000, "29": 135000,
	"30": 155000
};

export function xpForCr(cr: string): number {
	return XP[cr] ?? 0;
}

export const HIT_DIE: Record<Size, number> = {
	Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12, Gargantuan: 20
};

export function diceAverage(count: number, sides: number): number {
	return Math.floor((count * (sides + 1)) / 2);
}

/** Armor: base AC and max Dex bonus (null = unlimited, 0 = none) */
export const ARMOR: Record<string, { label: string; base: number; maxDex: number | null; text?: string }> = {
	none: { label: "None", base: 10, maxDex: null },
	natural: { label: "Natural armor", base: 10, maxDex: null, text: "natural armor" },
	mage: { label: "Mage armor", base: 13, maxDex: null, text: "13 with mage armor" },
	padded: { label: "Padded", base: 11, maxDex: null, text: "padded armor" },
	leather: { label: "Leather", base: 11, maxDex: null, text: "leather armor" },
	studded: { label: "Studded leather", base: 12, maxDex: null, text: "studded leather" },
	hide: { label: "Hide", base: 12, maxDex: 2, text: "hide armor" },
	chainshirt: { label: "Chain shirt", base: 13, maxDex: 2, text: "chain shirt" },
	scale: { label: "Scale mail", base: 14, maxDex: 2, text: "scale mail" },
	breastplate: { label: "Breastplate", base: 14, maxDex: 2, text: "breastplate" },
	halfplate: { label: "Half plate", base: 15, maxDex: 2, text: "half plate" },
	ring: { label: "Ring mail", base: 14, maxDex: 0, text: "ring mail" },
	chainmail: { label: "Chain mail", base: 16, maxDex: 0, text: "chain mail" },
	splint: { label: "Splint", base: 17, maxDex: 0, text: "splint" },
	plate: { label: "Plate", base: 18, maxDex: 0, text: "plate" }
};

export interface Derived {
	mods: Record<Ability, number>;
	pb: number;
	xp: number;
	ac: number;
	acClass: string;
	hitDie: number;
	hp: number;
	hitDiceText: string;
	saves: Partial<Record<Ability, number>>;
	skills: Record<string, number>;
	passivePerception: number;
	initiative: number;
}

export function derive(d: ForgeData): Derived {
	const mods = {} as Record<Ability, number>;
	for (const a of ABILITIES) mods[a] = mod(d.abilities[a]);
	const pb = d.pbOverride ?? pbForCr(d.cr);

	// AC
	const armor = ARMOR[d.armor] ?? ARMOR.none;
	const dexPart = armor.maxDex === null ? mods.dex : Math.min(mods.dex, armor.maxDex);
	let ac = armor.base + dexPart + (d.armor === "natural" ? d.naturalBonus : 0) + (d.shield ? 2 : 0);
	if (d.acOverride !== null) ac = d.acOverride;
	let acClass = d.acNote.trim();
	if (!acClass) {
		const parts: string[] = [];
		if (d.armor === "mage") {
			// "12 (15 with mage armor)" style: base shows without mage armor
			const base = 10 + mods.dex + (d.shield ? 2 : 0);
			const withMage = 13 + mods.dex + (d.shield ? 2 : 0);
			if (d.acOverride === null) ac = base;
			parts.push(`${withMage} with mage armor`);
		} else if (armor.text) parts.push(armor.text);
		if (d.shield) parts.push("shield");
		acClass = parts.join(", ");
	}

	// HP
	const hitDie = HIT_DIE[d.size] ?? 8;
	const conBonus = d.hitDice * mods.con;
	const hp = d.hpOverride ?? Math.max(1, diceAverage(d.hitDice, hitDie) + conBonus);
	const hitDiceText = conBonus === 0
		? `${d.hitDice}d${hitDie}`
		: `${d.hitDice}d${hitDie} ${conBonus > 0 ? "+" : "-"} ${Math.abs(conBonus)}`;

	const saves: Partial<Record<Ability, number>> = {};
	for (const a of d.saves) saves[a] = mods[a] + pb;

	const skills: Record<string, number> = {};
	for (const [skill, prof] of Object.entries(d.skills)) {
		if (!prof) continue;
		const ab = SKILLS[skill];
		if (!ab) continue;
		skills[skill] = mods[ab] + pb * prof;
	}
	const perception = skills["perception"] ?? mods.wis;

	return {
		mods,
		pb,
		xp: xpForCr(d.cr),
		ac,
		acClass,
		hitDie,
		hp,
		hitDiceText,
		saves,
		skills,
		passivePerception: 10 + perception,
		initiative: d.initOverride ?? mods.dex
	};
}
