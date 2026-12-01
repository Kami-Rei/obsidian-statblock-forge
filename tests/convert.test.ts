import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultData } from "../src/model.ts";
import { derive, pbForCr } from "../src/calc.ts";
import { expandCodes } from "../src/codes.ts";
import { toMonster } from "../src/convert.ts";

function goblin() {
	const d = defaultData();
	d.name = "Goblin";
	d.size = "Small";
	d.tag = "goblinoid";
	d.alignment = "neutral evil";
	d.armor = "leather";
	d.shield = true;
	d.hitDice = 2;
	d.abilities = { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 };
	d.skills = { stealth: 2 };
	d.senses.darkvision = 60;
	d.languages = ["Common", "Goblin"];
	d.cr = "1/4";
	d.traits = [{ name: "Nimble Escape", desc: "[MON] can take the Disengage or Hide action as a bonus action on each of its turns." }];
	d.actions = [{ name: "Scimitar", desc: "_Melee Weapon Attack:_ [DEX ATK] to hit, reach 5 ft., one target. _Hit:_ [DEX 1D6] slashing damage." }];
	return d;
}

test("proficiency bonus by CR", () => {
	assert.equal(pbForCr("0"), 2);
	assert.equal(pbForCr("1/4"), 2);
	assert.equal(pbForCr("4"), 2);
	assert.equal(pbForCr("5"), 3);
	assert.equal(pbForCr("17"), 6);
	assert.equal(pbForCr("30"), 9);
});

test("goblin matches SRD", () => {
	const d = goblin();
	const der = derive(d);
	assert.equal(der.ac, 15);
	assert.equal(der.acClass, "leather armor, shield");
	assert.equal(der.hp, 7);
	assert.equal(der.hitDiceText, "2d6");
	assert.equal(der.skills.stealth, 6);
	assert.equal(der.passivePerception, 9);
	assert.equal(der.initiative, 2);

	const m = toMonster(d);
	assert.equal(m.type, "humanoid (goblinoid)");
	assert.deepEqual(m.stats, [8, 14, 10, 10, 8, 8]);
	assert.deepEqual(m.skillsaves, [{ stealth: 6 }]);
	assert.equal(m.senses, "darkvision 60 ft., passive Perception 9");
	assert.equal(m.languages, "Common, Goblin");
	const actions = m.actions as { name: string; desc: string }[];
	assert.equal(actions[0].desc, "_Melee Weapon Attack:_ +4 to hit, reach 5 ft., one target. _Hit:_ 5 (1d6 + 2) slashing damage.");
	const traits = m.traits as { desc: string }[];
	assert.ok(traits[0].desc.startsWith("The goblin can take"));
});

test("codes with adjustments", () => {
	const d = goblin();
	const der = derive(d);
	assert.equal(expandCodes("[STR ATK + 1]", d, der), "+2");
	assert.equal(expandCodes("DC [WIS SAVE]", d, der), "DC 9");
	assert.equal(expandCodes("[2D6]", d, der), "7 (2d6)");
	assert.equal(expandCodes("[DEX 2D8 - 1]", d, der), "10 (2d8 + 1)");
	assert.equal(expandCodes("[UNKNOWN]", d, der), "[UNKNOWN]");
});

test("mage armor and CON hit dice", () => {
	const d = defaultData();
	d.name = "Mage";
	d.armor = "mage";
	d.abilities.dex = 14;
	d.abilities.con = 12;
	d.hitDice = 9;
	const der = derive(d);
	assert.equal(der.ac, 12);
	assert.equal(der.acClass, "15 with mage armor");
	assert.equal(der.hp, 49);
	assert.equal(der.hitDiceText, "9d8 + 9");
});
