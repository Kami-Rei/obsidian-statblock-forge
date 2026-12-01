import { App, Notice, Plugin, PluginSettingTab, Setting, TFile } from "obsidian";
import { ForgeModal } from "./modal.ts";
import { isForgeNote, readForgeData } from "./io.ts";
import { fsApi } from "./fs-api.ts";

interface Settings {
	folder: string;
	openAfterCreate: boolean;
}

const DEFAULTS: Settings = {
	folder: "Bestiary",
	openAfterCreate: true
};

export default class StatblockForgePlugin extends Plugin {
	settings: Settings = { ...DEFAULTS };

	async onload() {
		await this.loadSettings();

		this.addRibbonIcon("scroll-text", "Statblock Forge: new creature", () => this.openNew());

		this.addCommand({
			id: "new-creature",
			name: "New creature",
			callback: () => this.openNew()
		});

		this.addCommand({
			id: "edit-creature",
			name: "Edit creature in current note",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!isForgeNote(this.app, file)) return false;
				if (!checking) this.openEdit(file);
				return true;
			}
		});

		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, file) => {
				if (!(file instanceof TFile) || !isForgeNote(this.app, file)) return;
				menu.addItem((item) =>
					item.setTitle("Edit in Statblock Forge").setIcon("scroll-text").onClick(() => this.openEdit(file))
				);
			})
		);

		this.addSettingTab(new ForgeSettingTab(this.app, this));
	}

	openNew() {
		if (!fsApi()) new Notice("Fantasy Statblocks not found: the creature will be saved but won't appear in the bestiary.");
		new ForgeModal(this.app, this).open();
	}

	openEdit(file: TFile) {
		const data = readForgeData(this.app, file);
		if (!data) {
			new Notice("This note has no Statblock Forge data");
			return;
		}
		new ForgeModal(this.app, this, data, file).open();
	}

	async loadSettings() {
		this.settings = { ...DEFAULTS, ...(await this.loadData()) };
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

class ForgeSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: StatblockForgePlugin) {
		super(app, plugin);
	}

	display() {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Creature folder")
			.setDesc("New creature notes are saved here. If Fantasy Statblocks has bestiary folders set, add this folder to them.")
			.addText((t) =>
				t.setPlaceholder("Bestiary").setValue(this.plugin.settings.folder).onChange(async (v) => {
					this.plugin.settings.folder = v.trim().replace(/\/+$/, "");
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Open note after creating")
			.addToggle((t) =>
				t.setValue(this.plugin.settings.openAfterCreate).onChange(async (v) => {
					this.plugin.settings.openAfterCreate = v;
					await this.plugin.saveSettings();
				})
			);

		const info = containerEl.createDiv({ cls: "setting-item-description" });
		info.setText(
			"For creatures to appear in the bestiary and Initiative Tracker, enable " +
			"\"Automatically Parse Frontmatter for Creatures\" in Fantasy Statblocks settings."
		);
	}
}
