/** Source data of a creature as edited in the form. Stored under the `forge` frontmatter key. */

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];
export const ABILITY_NAMES: Record<Ability, string> = {
	str: "strength",
	dex: "dexterity",
	con: "constitution",
	int: "intelligence",
	wis: "wisdom",
	cha: "charisma"
};

/** 0 = none, 1 = proficient, 2 = expertise */
export type Prof = 0 | 1 | 2;

export const SKILLS: Record<string, Ability> = {
	acrobatics: "dex",
	"animal handling": "wis",
	arcana: "int",
	athletics: "str",
	deception: "cha",
	history: "int",
	insight: "wis",
	intimidation: "cha",
	investigation: "int",
	medicine: "wis",
	nature: "int",
	perception: "wis",
	performance: "cha",
	persuasion: "cha",
	religion: "int",
	"sleight of hand": "dex",
	stealth: "dex",
	survival: "wis"
};

export const SIZES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"] as const;
export type Size = (typeof SIZES)[number];

export const TYPES = [
	"aberration", "beast", "celestial", "construct", "dragon", "elemental", "fey",
	"fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "undead"
];

export const DAMAGE_TYPES = [
	"acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
	"piercing", "poison", "psychic", "radiant", "slashing", "thunder"
];

export const CONDITIONS = [
	"blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled",
	"incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone",
	"restrained", "stunned", "unconscious"
];

export const LANGUAGES = [
	"Common", "Dwarvish", "Elvish", "Giant", "Gnomish", "Goblin", "Halfling", "Orc",
	"Abyssal", "Celestial", "Deep Speech", "Draconic", "Infernal", "Primordial",
	"Sylvan", "Undercommon", "Thieves' cant", "Druidic"
];

export const CRS = [
	"0", "1/8", "1/4", "1/2", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
	"11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23",
	"24", "25", "26", "27", "28", "29", "30"
];

export interface Entry {
	name: string;
	desc: string;
}

export type DamageLevel = "" | "vulnerable" | "resistant" | "immune";

export interface ForgeData {
	version: 1;
	name: string;
	/** Used for [MON]; empty → "the <name>" lowercased */
	shortName: string;
	/** Used for [MONS]; empty → shortName + "s" */
	plural: string;
	size: Size;
	type: string;
	tag: string;
	alignment: string;

	armor: string;
	shield: boolean;
	naturalBonus: number;
	acOverride: number | null;
	acNote: string;

	hitDice: number;
	hpOverride: number | null;

	speed: {
		walk: number;
		burrow: number;
		climb: number;
		fly: number;
		swim: number;
		hover: boolean;
		custom: string;
	};

	abilities: Record<Ability, number>;
	saves: Ability[];
	skills: Record<string, Prof>;

	damage: Record<string, DamageLevel>;
	/** Free text appended to resistances, e.g. "bludgeoning, piercing, and slashing from nonmagical attacks" */
	resistNote: string;
	immuneNote: string;
	conditionImmunities: string[];

	senses: {
		blindsight: number;
		blindBeyond: boolean;
		darkvision: number;
		tremorsense: number;
		truesight: number;
	};

	languages: string[];
	languagesNote: string;
	understandsOnly: boolean;
	telepathy: number;

	cr: string;
	pbOverride: number | null;
	initOverride: number | null;

	traits: Entry[];
	actions: Entry[];
	bonusActions: Entry[];
	reactions: Entry[];

	legendaryOn: boolean;
	legendaryCount: number;
	legendaryDesc: string;
	legendary: Entry[];

	mythicOn: boolean;
	mythicDesc: string;
	mythic: Entry[];

	lairOn: boolean;
	lair: Entry[];

	regional: Entry[];
}

export function defaultData(): ForgeData {
	return {
		version: 1,
		name: "",
		shortName: "",
		plural: "",
		size: "Medium",
		type: "humanoid",
		tag: "",
		alignment: "unaligned",
		armor: "none",
		shield: false,
		naturalBonus: 0,
		acOverride: null,
		acNote: "",
		hitDice: 2,
		hpOverride: null,
		speed: { walk: 30, burrow: 0, climb: 0, fly: 0, swim: 0, hover: false, custom: "" },
		abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
		saves: [],
		skills: {},
		damage: {},
		resistNote: "",
		immuneNote: "",
		conditionImmunities: [],
		senses: { blindsight: 0, blindBeyond: false, darkvision: 0, tremorsense: 0, truesight: 0 },
		languages: [],
		languagesNote: "",
		understandsOnly: false,
		telepathy: 0,
		cr: "1",
		pbOverride: null,
		initOverride: null,
		traits: [],
		actions: [],
		bonusActions: [],
		reactions: [],
		legendaryOn: false,
		legendaryCount: 3,
		legendaryDesc: "",
		legendary: [],
		mythicOn: false,
		mythicDesc: "",
		mythic: [],
		lairOn: false,
		lair: [],
		regional: []
	};
}

/** Fill missing fields of stored (possibly older / partial) data with defaults. */
export function normalizeData(raw: unknown): ForgeData {
	const base = defaultData();
	if (!raw || typeof raw !== "object") return base;
	const r = raw as Record<string, any>;
	const out: any = { ...base, ...r };
	out.speed = { ...base.speed, ...(r.speed ?? {}) };
	out.abilities = { ...base.abilities, ...(r.abilities ?? {}) };
	out.senses = { ...base.senses, ...(r.senses ?? {}) };
	for (const k of ["saves", "conditionImmunities", "languages", "traits", "actions",
		"bonusActions", "reactions", "legendary", "mythic", "lair", "regional"]) {
		if (!Array.isArray(out[k])) out[k] = [];
	}
	if (!out.skills || typeof out.skills !== "object") out.skills = {};
	if (!out.damage || typeof out.damage !== "object") out.damage = {};
	return out as ForgeData;
}
