import { ABILITIES, ABILITY_NAMES } from "./model.ts";
import type { Entry, ForgeData } from "./model.ts";
import { derive } from "./calc.ts";
import type { Derived } from "./calc.ts";
import { expandCodes, monName } from "./codes.ts";

export type Monster = Record<string, unknown>;

function joinList(items: string[]): string {
	if (items.length <= 1) return items.join("");
	if (items.length === 2) return `${items[0]} and ${items[1]}`;
	return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function speedText(d: ForgeData): string {
	const s = d.speed;
	const parts: string[] = [`${s.walk} ft.`];
	if (s.burrow) parts.push(`burrow ${s.burrow} ft.`);
	if (s.climb) parts.push(`climb ${s.climb} ft.`);
	if (s.fly) parts.push(`fly ${s.fly} ft.${s.hover ? " (hover)" : ""}`);
	if (s.swim) parts.push(`swim ${s.swim} ft.`);
	if (s.custom.trim()) parts.push(s.custom.trim());
	return parts.join(", ");
}

function damageText(d: ForgeData, level: string, note: string): string {
	const types = Object.entries(d.damage).filter(([, l]) => l === level).map(([t]) => t);
	const parts: string[] = [];
	if (types.length) parts.push(types.join(", "));
	if (note.trim()) parts.push(note.trim());
	return parts.join("; ");
}

function sensesText(d: ForgeData, der: Derived): string {
	const s = d.senses;
	const parts: string[] = [];
	if (s.blindsight) parts.push(`blindsight ${s.blindsight} ft.${s.blindBeyond ? " (blind beyond this radius)" : ""}`);
	if (s.darkvision) parts.push(`darkvision ${s.darkvision} ft.`);
	if (s.tremorsense) parts.push(`tremorsense ${s.tremorsense} ft.`);
	if (s.truesight) parts.push(`truesight ${s.truesight} ft.`);
	parts.push(`passive Perception ${der.passivePerception}`);
	return parts.join(", ");
}

function languagesText(d: ForgeData): string {
	const langs = [...d.languages];
	if (d.languagesNote.trim()) langs.push(d.languagesNote.trim());
	let text = langs.join(", ");
	if (text && d.understandsOnly) text = `understands ${text} but can't speak`;
	if (d.telepathy) text = text ? `${text}, telepathy ${d.telepathy} ft.` : `telepathy ${d.telepathy} ft.`;
	return text || "—";
}

function entries(list: Entry[], d: ForgeData, der: Derived): Entry[] {
	return list
		.filter((e) => e.name.trim() || e.desc.trim())
		.map((e) => ({ name: expandCodes(e.name, d, der), desc: expandCodes(e.desc, d, der) }));
}

export function defaultLegendaryDesc(d: ForgeData): string {
	const mon = monName(d);
	const n = d.legendaryCount;
	return `${mon.charAt(0).toUpperCase() + mon.slice(1)} can take ${n} legendary action${n === 1 ? "" : "s"}, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. ${mon.charAt(0).toUpperCase() + mon.slice(1)} regains spent legendary actions at the start of its turn.`;
}

export function defaultMythicDesc(d: ForgeData): string {
	const mon = monName(d);
	return `If ${mon}'s mythic trait is active, it can use the options below as legendary actions.`;
}

/** Build Fantasy Statblocks frontmatter (5e layout) from form data. */
export function toMonster(d: ForgeData): Monster {
	const der = derive(d);
	const m: Monster = {
		statblock: true,
		name: d.name.trim(),
		size: d.size,
		type: d.tag.trim() ? `${d.type} (${d.tag.trim()})` : d.type,
		alignment: d.alignment,
		ac: der.ac
	};
	if (der.acClass) m.ac_class = der.acClass;
	m.hp = der.hp;
	m.hit_dice = der.hitDiceText;
	m.speed = speedText(d);
	m.stats = ABILITIES.map((a) => d.abilities[a]);

	const saves = ABILITIES.filter((a) => der.saves[a] !== undefined)
		.map((a) => ({ [ABILITY_NAMES[a]]: der.saves[a] as number }));
	if (saves.length) m.saves = saves;

	const skills = Object.keys(der.skills).sort()
		.map((s) => ({ [s]: der.skills[s] }));
	if (skills.length) m.skillsaves = skills;

	const vul = damageText(d, "vulnerable", "");
	const res = damageText(d, "resistant", d.resistNote);
	const imm = damageText(d, "immune", d.immuneNote);
	if (vul) m.damage_vulnerabilities = vul;
	if (res) m.damage_resistances = res;
	if (imm) m.damage_immunities = imm;
	if (d.conditionImmunities.length) m.condition_immunities = d.conditionImmunities.join(", ");

	m.senses = sensesText(d, der);
	m.languages = languagesText(d);
	m.cr = d.cr;
	// Initiative Tracker reads `modifier` for initiative
	m.modifier = der.initiative;

	const traits = entries(d.traits, d, der);
	const actions = entries(d.actions, d, der);
	const bonus = entries(d.bonusActions, d, der);
	const reactions = entries(d.reactions, d, der);
	if (traits.length) m.traits = traits;
	if (actions.length) m.actions = actions;
	if (bonus.length) m.bonus_actions = bonus;
	if (reactions.length) m.reactions = reactions;

	if (d.legendaryOn) {
		m.legendary_description = expandCodes(d.legendaryDesc.trim() || defaultLegendaryDesc(d), d, der);
		const leg = entries(d.legendary, d, der);
		if (leg.length) m.legendary_actions = leg;
	}
	if (d.mythicOn) {
		m.mythic_description = expandCodes(d.mythicDesc.trim() || defaultMythicDesc(d), d, der);
		const myth = entries(d.mythic, d, der);
		if (myth.length) m.mythic_actions = myth;
	}
	if (d.lairOn) {
		const lair = entries(d.lair, d, der);
		if (lair.length) m.lair_actions = lair;
		const reg = entries(d.regional, d, der);
		if (reg.length) m.regional_effects = reg;
	}
	return m;
}

/** All keys this plugin writes, so they can be removed before rewriting. */
export const MANAGED_KEYS = [
	"statblock", "name", "size", "type", "subtype", "alignment", "ac", "ac_class", "hp",
	"hit_dice", "speed", "stats", "saves", "skillsaves", "damage_vulnerabilities",
	"damage_resistances", "damage_immunities", "condition_immunities", "senses",
	"languages", "cr", "modifier", "traits", "actions", "bonus_actions", "reactions",
	"legendary_description", "legendary_actions", "mythic_description", "mythic_actions",
	"lair_actions", "regional_effects", "forge"
];
