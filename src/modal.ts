import { App, Component, Modal, Notice, TFile } from "obsidian";
import {
	ABILITIES, Ability, CONDITIONS, CRS, DAMAGE_TYPES, Entry, ForgeData, LANGUAGES,
	normalizeData, Prof, SIZES, SKILLS, TYPES
} from "./model.ts";
import { ARMOR, derive, Derived, signed } from "./calc.ts";
import { defaultLegendaryDesc, defaultMythicDesc, toMonster } from "./convert.ts";
import { fsApi } from "./fs-api.ts";
import { createCreatureNote, updateCreatureNote } from "./io.ts";
import {
	cycleChip, numberInput, ON_OFF, row, section, select, textArea, textInput, toggle
} from "./ui.ts";
import type StatblockForgePlugin from "./main.ts";

const ABILITY_RU: Record<Ability, string> = {
	str: "СИЛ", dex: "ЛОВ", con: "ТЕЛ", int: "ИНТ", wis: "МДР", cha: "ХАР"
};

const SKILL_RU: Record<string, string> = {
	acrobatics: "Акробатика", "animal handling": "Уход за животными", arcana: "Магия",
	athletics: "Атлетика", deception: "Обман", history: "История", insight: "Проницательность",
	intimidation: "Запугивание", investigation: "Анализ", medicine: "Медицина",
	nature: "Природа", perception: "Восприятие", performance: "Выступление",
	persuasion: "Убеждение", religion: "Религия", "sleight of hand": "Ловкость рук",
	stealth: "Скрытность", survival: "Выживание"
};

const TABS = [
	["basic", "Основное"],
	["defense", "Защита"],
	["abilities", "Характеристики"],
	["skills", "Навыки"],
	["traits", "Урон и чувства"],
	["actions", "Действия"],
	["special", "Легендарные"]
] as const;
type Tab = (typeof TABS)[number][0];

const CODES_HELP =
	"Коды: [MON] — имя, [STR] — модификатор, [STR ATK] — бонус атаки, [STR SAVE] — СЛ, " +
	"[STR 2D6] — урон с модификатором, [2D6] — кубы. Можно с поправкой: [DEX ATK + 1]. " +
	"_курсив_, **жирный**.";

export class ForgeModal extends Modal {
	private data: ForgeData;
	private der: Derived;
	private tab: Tab = "basic";
	private refreshers: (() => void)[] = [];
	private formEl!: HTMLElement;
	private previewEl!: HTMLElement;
	private summaryEl!: HTMLElement;
	private tabsEl!: HTMLElement;
	private previewComponent: Component | null = null;
	private previewTimer: number | null = null;
	private readonly originalName: string;

	constructor(
		app: App,
		private plugin: StatblockForgePlugin,
		data?: ForgeData,
		private file?: TFile
	) {
		super(app);
		this.data = normalizeData(data ? JSON.parse(JSON.stringify(data)) : undefined);
		this.der = derive(this.data);
		this.originalName = this.data.name;
	}

	onOpen() {
		this.modalEl.addClass("sbf-modal");
		this.titleEl.setText(this.file ? `Редактирование: ${this.data.name}` : "Новое существо");
		const c = this.contentEl;
		c.empty();

		this.tabsEl = c.createDiv({ cls: "sbf-tabs" });
		const main = c.createDiv({ cls: "sbf-main" });
		this.formEl = main.createDiv({ cls: "sbf-form" });
		this.previewEl = main.createDiv({ cls: "sbf-preview" });

		const footer = c.createDiv({ cls: "sbf-footer" });
		this.summaryEl = footer.createDiv({ cls: "sbf-summary" });
		const buttons = footer.createDiv({ cls: "sbf-buttons" });
		const previewBtn = buttons.createEl("button", { text: "Предпросмотр", cls: "sbf-preview-toggle" });
		previewBtn.addEventListener("click", () => {
			main.toggleClass("show-preview", !main.hasClass("show-preview"));
			previewBtn.toggleClass("is-active", main.hasClass("show-preview"));
		});
		buttons.createEl("button", { text: "Отмена" }).addEventListener("click", () => this.close());
		const save = buttons.createEl("button", { text: "Сохранить", cls: "mod-cta" });
		save.addEventListener("click", () => this.save());

		this.renderTabs();
		this.renderForm();
		this.changed();
	}

	onClose() {
		this.previewComponent?.unload();
		if (this.previewTimer) window.clearTimeout(this.previewTimer);
		this.contentEl.empty();
	}

	// ---------- state ----------

	private changed() {
		this.der = derive(this.data);
		for (const r of this.refreshers) r();
		this.renderSummary();
		if (this.previewTimer) window.clearTimeout(this.previewTimer);
		this.previewTimer = window.setTimeout(() => this.renderPreview(), 300);
	}

	private set<K extends keyof ForgeData>(key: K, value: ForgeData[K]) {
		this.data[key] = value;
		this.changed();
	}

	private renderSummary() {
		const d = this.der;
		this.summaryEl.setText(
			`КД ${d.ac} · HP ${d.hp} (${d.hitDiceText}) · БМ +${d.pb} · ПО ${this.data.cr} (${d.xp.toLocaleString("en-US")} XP) · Иниц. ${signed(d.initiative)}`
		);
	}

	private renderPreview() {
		this.previewComponent?.unload();
		this.previewComponent = null;
		this.previewEl.empty();
		const api = fsApi();
		if (!api) {
			this.previewEl.createDiv({
				cls: "sbf-muted",
				text: "Fantasy Statblocks (v4+) не найден — предпросмотр недоступен, но сохранение работает."
			});
			return;
		}
		if (!this.data.name.trim()) {
			this.previewEl.createDiv({ cls: "sbf-muted", text: "Введите имя существа." });
			return;
		}
		try {
			const monster = toMonster(this.data);
			delete monster.statblock;
			this.previewComponent = api.render(monster, this.previewEl.createDiv());
		} catch (e) {
			console.error("Statblock Forge: preview failed", e);
			this.previewEl.createDiv({ cls: "sbf-muted", text: "Ошибка предпросмотра (см. консоль)." });
		}
	}

	private async save() {
		if (!this.data.name.trim()) {
			new Notice("Введите имя существа");
			this.tab = "basic";
			this.renderTabs();
			this.renderForm();
			return;
		}
		try {
			if (this.file) {
				await updateCreatureNote(this.app, this.file, this.data, this.originalName);
				new Notice(`Сохранено: ${this.data.name}`);
			} else {
				const file = await createCreatureNote(this.app, this.plugin.settings.folder, this.data);
				new Notice(`Создано: ${file.path}`);
				if (this.plugin.settings.openAfterCreate) await this.app.workspace.getLeaf(false).openFile(file);
			}
			this.close();
		} catch (e) {
			console.error("Statblock Forge: save failed", e);
			new Notice("Не удалось сохранить существо (см. консоль)");
		}
	}

	// ---------- layout ----------

	private renderTabs() {
		this.tabsEl.empty();
		for (const [id, label] of TABS) {
			const b = this.tabsEl.createEl("button", { text: label, cls: "sbf-tab" });
			if (id === this.tab) b.addClass("is-active");
			b.addEventListener("click", () => {
				this.tab = id;
				this.renderTabs();
				this.renderForm();
			});
		}
	}

	private renderForm() {
		this.refreshers = [];
		this.formEl.empty();
		this.formEl.scrollTop = 0;
		switch (this.tab) {
			case "basic": return this.tabBasic();
			case "defense": return this.tabDefense();
			case "abilities": return this.tabAbilities();
			case "skills": return this.tabSkills();
			case "traits": return this.tabTraits();
			case "actions": return this.tabActions();
			case "special": return this.tabSpecial();
		}
	}

	// ---------- tabs ----------

	private tabBasic() {
		const d = this.data;
		const f = this.formEl;
		textInput(row(f, "Имя"), d.name, (v) => this.set("name", v), "Goblin Boss");
		textInput(row(f, "Короткое имя [MON]"), d.shortName, (v) => this.set("shortName", v), "the goblin");
		textInput(row(f, "Мн. число [MONS]"), d.plural, (v) => this.set("plural", v), "the goblins");
		select(row(f, "Размер"), SIZES.map((s) => [s, s] as [string, string]), d.size, (v) => this.set("size", v as ForgeData["size"]));
		const typeOpts: [string, string][] = TYPES.map((t) => [t, t]);
		if (!TYPES.includes(d.type)) typeOpts.push([d.type, d.type]);
		select(row(f, "Тип"), typeOpts, d.type, (v) => this.set("type", v));
		textInput(row(f, "Тег"), d.tag, (v) => this.set("tag", v), "goblinoid, shapechanger…");
		textInput(row(f, "Мировоззрение"), d.alignment, (v) => this.set("alignment", v), "neutral evil");

		const crRow = row(f, "Опасность (ПО)");
		select(crRow, CRS.map((c) => [c, c] as [string, string]), d.cr, (v) => this.set("cr", v));
		const xp = crRow.createSpan({ cls: "sbf-calc" });
		this.refreshers.push(() => xp.setText(`${this.der.xp.toLocaleString("en-US")} XP`));

		const pb = numberInput(row(f, "Бонус мастерства"), d.pbOverride, (v) => this.set("pbOverride", v), { nullable: true, min: 0 });
		this.refreshers.push(() => pb.setPlaceholder(`${this.der.pb} (авто)`));
	}

	private tabDefense() {
		const d = this.data;
		const f = this.formEl;
		const ac = section(f, "Класс доспеха");
		const armorRow = row(ac, "Доспех");
		select(armorRow, Object.entries(ARMOR).map(([k, a]) => [k, a.label] as [string, string]), d.armor, (v) => {
			this.set("armor", v);
			this.renderForm();
		});
		toggle(armorRow, "Щит", d.shield, (v) => this.set("shield", v));
		if (d.armor === "natural") {
			numberInput(row(ac, "Бонус природной брони"), d.naturalBonus, (v) => this.set("naturalBonus", v ?? 0), { min: 0 });
		}
		const acOv = numberInput(row(ac, "КД вручную"), d.acOverride, (v) => this.set("acOverride", v), { nullable: true, min: 0 });
		this.refreshers.push(() => acOv.setPlaceholder(`${this.der.ac} (авто)`));
		const note = textInput(row(ac, "Описание КД"), d.acNote, (v) => this.set("acNote", v));
		this.refreshers.push(() => (note.placeholder = this.der.acClass || "—"));

		const hp = section(f, "Хиты");
		const hdRow = row(hp, "Кости хитов");
		numberInput(hdRow, d.hitDice, (v) => this.set("hitDice", v ?? 1), { min: 1 });
		const hd = hdRow.createSpan({ cls: "sbf-calc" });
		this.refreshers.push(() => hd.setText(`= ${this.der.hitDiceText}`));
		const hpOv = numberInput(row(hp, "HP вручную"), d.hpOverride, (v) => this.set("hpOverride", v), { nullable: true, min: 1 });
		this.refreshers.push(() => hpOv.setPlaceholder(`${this.der.hp} (авто)`));

		const sp = section(f, "Скорость (фт.)");
		const speeds: [keyof ForgeData["speed"], string][] = [
			["walk", "Ходьба"], ["burrow", "Копание"], ["climb", "Лазание"], ["fly", "Полёт"], ["swim", "Плавание"]
		];
		for (const [k, label] of speeds) {
			const r = row(sp, label);
			numberInput(r, d.speed[k] as number, (v) => { (d.speed[k] as number) = v ?? 0; this.changed(); }, { step: 5, min: 0 });
			if (k === "fly") toggle(r, "Парит", d.speed.hover, (v) => { d.speed.hover = v; this.changed(); });
		}
		textInput(row(sp, "Другое"), d.speed.custom, (v) => { d.speed.custom = v; this.changed(); }, "fly 30 ft. in bat form");
	}

	private tabAbilities() {
		const d = this.data;
		const f = this.formEl;
		const ab = section(f, "Характеристики");
		const grid = ab.createDiv({ cls: "sbf-ability-grid" });
		for (const a of ABILITIES) {
			const cell = grid.createDiv({ cls: "sbf-ability" });
			cell.createDiv({ cls: "sbf-ability-name", text: ABILITY_RU[a] });
			numberInput(cell, d.abilities[a], (v) => { d.abilities[a] = v ?? 10; this.changed(); }, { min: 1, max: 30 });
			const m = cell.createDiv({ cls: "sbf-calc" });
			this.refreshers.push(() => m.setText(signed(this.der.mods[a])));
		}

		const sv = section(f, "Спасброски (владение)");
		const chips = sv.createDiv({ cls: "sbf-chips" });
		for (const a of ABILITIES) {
			const chip = cycleChip(
				chips,
				() => `${ABILITY_RU[a]} ${signed(this.der.mods[a] + (d.saves.includes(a) ? this.der.pb : 0))}`,
				ON_OFF,
				d.saves.includes(a) ? "on" : "",
				(v) => {
					d.saves = v ? [...d.saves, a] : d.saves.filter((x) => x !== a);
					this.changed();
				}
			);
			this.refreshers.push(chip.refresh);
		}

		const init = section(f, "Инициатива");
		const io = numberInput(row(init, "Модификатор"), d.initOverride, (v) => this.set("initOverride", v), { nullable: true });
		this.refreshers.push(() => io.setPlaceholder(`${signed(this.der.mods.dex)} (ЛОВ)`));
	}

	private tabSkills() {
		const d = this.data;
		const s = section(this.formEl, "Навыки: нажатие — владение (●), ещё раз — компетентность (◆)");
		const chips = s.createDiv({ cls: "sbf-chips" });
		const states = [
			{ value: "0", mark: "", cls: "" },
			{ value: "1", mark: "●", cls: "is-on" },
			{ value: "2", mark: "◆", cls: "is-expert" }
		];
		for (const [skill, ab] of Object.entries(SKILLS)) {
			const chip = cycleChip(
				chips,
				() => {
					const p = (d.skills[skill] ?? 0) as number;
					return `${SKILL_RU[skill]} (${ABILITY_RU[ab]}) ${signed(this.der.mods[ab] + this.der.pb * p)}`;
				},
				states,
				String(d.skills[skill] ?? 0),
				(v) => {
					const p = Number(v) as Prof;
					if (p) d.skills[skill] = p;
					else delete d.skills[skill];
					this.changed();
				}
			);
			this.refreshers.push(chip.refresh);
		}
	}

	private tabTraits() {
		const d = this.data;
		const f = this.formEl;

		const dmg = section(f, "Урон: нажатие — уязвимость → сопротивление → иммунитет");
		const dchips = dmg.createDiv({ cls: "sbf-chips" });
		const dstates = [
			{ value: "", mark: "", cls: "" },
			{ value: "vulnerable", mark: "⚠", cls: "is-vuln" },
			{ value: "resistant", mark: "½", cls: "is-on" },
			{ value: "immune", mark: "✕", cls: "is-expert" }
		];
		for (const t of DAMAGE_TYPES) {
			cycleChip(dchips, t, dstates, d.damage[t] ?? "", (v) => {
				if (v) d.damage[t] = v as ForgeData["damage"][string];
				else delete d.damage[t];
				this.changed();
			});
		}
		textInput(row(dmg, "Сопротивление, доп."), d.resistNote, (v) => this.set("resistNote", v),
			"bludgeoning, piercing, and slashing from nonmagical attacks");
		textInput(row(dmg, "Иммунитет, доп."), d.immuneNote, (v) => this.set("immuneNote", v));

		const cond = section(f, "Иммунитет к состояниям");
		const cchips = cond.createDiv({ cls: "sbf-chips" });
		for (const c of CONDITIONS) {
			cycleChip(cchips, c, ON_OFF, d.conditionImmunities.includes(c) ? "on" : "", (v) => {
				d.conditionImmunities = v ? [...d.conditionImmunities, c] : d.conditionImmunities.filter((x) => x !== c);
				d.conditionImmunities.sort((a, b) => CONDITIONS.indexOf(a) - CONDITIONS.indexOf(b));
				this.changed();
			});
		}

		const sen = section(f, "Чувства (фт.)");
		const r = row(sen, "Слепое зрение");
		numberInput(r, d.senses.blindsight, (v) => { d.senses.blindsight = v ?? 0; this.changed(); }, { step: 5, min: 0 });
		toggle(r, "Слеп за пределами", d.senses.blindBeyond, (v) => { d.senses.blindBeyond = v; this.changed(); });
		const senses: [keyof ForgeData["senses"], string][] = [
			["darkvision", "Тёмное зрение"], ["tremorsense", "Чувство вибрации"], ["truesight", "Истинное зрение"]
		];
		for (const [k, label] of senses) {
			numberInput(row(sen, label), d.senses[k] as number, (v) => { (d.senses[k] as number) = v ?? 0; this.changed(); }, { step: 5, min: 0 });
		}
		const pp = sen.createDiv({ cls: "sbf-calc" });
		this.refreshers.push(() => pp.setText(`Пассивное Восприятие ${this.der.passivePerception}`));

		const lang = section(f, "Языки");
		const lchips = lang.createDiv({ cls: "sbf-chips" });
		for (const l of LANGUAGES) {
			cycleChip(lchips, l, ON_OFF, d.languages.includes(l) ? "on" : "", (v) => {
				d.languages = v ? [...d.languages, l] : d.languages.filter((x) => x !== l);
				d.languages.sort((a, b) => LANGUAGES.indexOf(a) - LANGUAGES.indexOf(b));
				this.changed();
			});
		}
		textInput(row(lang, "Другие"), d.languagesNote, (v) => this.set("languagesNote", v), "the languages it knew in life");
		toggle(row(lang, ""), "Понимает, но не говорит", d.understandsOnly, (v) => this.set("understandsOnly", v));
		numberInput(row(lang, "Телепатия (фт.)"), d.telepathy, (v) => this.set("telepathy", v ?? 0), { step: 10, min: 0 });
	}

	private tabActions() {
		const f = this.formEl;
		f.createDiv({ cls: "sbf-help", text: CODES_HELP });
		this.entryList(f, "Особенности", "traits");
		this.entryList(f, "Действия", "actions");
		this.entryList(f, "Бонусные действия", "bonusActions");
		this.entryList(f, "Реакции", "reactions");
	}

	private tabSpecial() {
		const d = this.data;
		const f = this.formEl;
		f.createDiv({ cls: "sbf-help", text: CODES_HELP });

		const leg = section(f, "Легендарные действия");
		toggle(leg, "Легендарное существо", d.legendaryOn, (v) => { this.set("legendaryOn", v); this.renderForm(); });
		if (d.legendaryOn) {
			numberInput(row(leg, "Кол-во действий"), d.legendaryCount, (v) => this.set("legendaryCount", v ?? 3), { min: 1 });
			const ta = textArea(row(leg, "Описание"), d.legendaryDesc, (v) => this.set("legendaryDesc", v));
			this.refreshers.push(() => (ta.placeholder = defaultLegendaryDesc(this.data)));
			this.entryList(leg, "", "legendary");
		}

		const myth = section(f, "Мифические действия");
		toggle(myth, "Мифическое существо", d.mythicOn, (v) => { this.set("mythicOn", v); this.renderForm(); });
		if (d.mythicOn) {
			const ta = textArea(row(myth, "Описание"), d.mythicDesc, (v) => this.set("mythicDesc", v));
			this.refreshers.push(() => (ta.placeholder = defaultMythicDesc(this.data)));
			this.entryList(myth, "", "mythic");
		}

		const lair = section(f, "Логово");
		toggle(lair, "Есть логово", d.lairOn, (v) => { this.set("lairOn", v); this.renderForm(); });
		if (d.lairOn) {
			this.entryList(lair, "Действия логова", "lair");
			this.entryList(lair, "Региональные эффекты", "regional");
		}
	}

	// ---------- entry list editor ----------

	private entryList(
		parent: HTMLElement,
		title: string,
		key: "traits" | "actions" | "bonusActions" | "reactions" | "legendary" | "mythic" | "lair" | "regional"
	) {
		const wrap = title ? section(parent, title) : parent.createDiv();
		const listEl = wrap.createDiv({ cls: "sbf-entries" });
		const draw = () => {
			listEl.empty();
			const list: Entry[] = this.data[key];
			list.forEach((e, i) => {
				const item = listEl.createDiv({ cls: "sbf-entry" });
				const head = item.createDiv({ cls: "sbf-entry-head" });
				textInput(head, e.name, (v) => { e.name = v; this.changed(); }, "Название");
				const btns = head.createDiv({ cls: "sbf-entry-btns" });
				const mk = (text: string, aria: string, fn: () => void) => {
					const b = btns.createEl("button", { text, cls: "sbf-step" });
					b.setAttr("aria-label", aria);
					b.addEventListener("click", (ev) => { ev.preventDefault(); fn(); draw(); this.changed(); });
				};
				mk("↑", "Выше", () => { if (i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]]; });
				mk("↓", "Ниже", () => { if (i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]]; });
				mk("✕", "Удалить", () => { list.splice(i, 1); });
				const ta = textArea(item, e.desc, (v) => { e.desc = v; this.changed(); }, "Описание");
				ta.rows = 4;
			});
			const add = listEl.createEl("button", { text: "+ Добавить", cls: "sbf-add" });
			add.addEventListener("click", (ev) => {
				ev.preventDefault();
				list.push({ name: "", desc: "" });
				draw();
				this.changed();
			});
		};
		draw();
	}
}
