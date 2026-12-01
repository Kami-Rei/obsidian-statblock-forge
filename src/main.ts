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

		this.addRibbonIcon("skull", "Statblock Forge: новое существо", () => this.openNew());

		this.addCommand({
			id: "new-creature",
			name: "Новое существо",
			callback: () => this.openNew()
		});

		this.addCommand({
			id: "edit-creature",
			name: "Редактировать существо в текущей заметке",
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
					item.setTitle("Редактировать в Statblock Forge").setIcon("skull").onClick(() => this.openEdit(file))
				);
			})
		);

		this.addSettingTab(new ForgeSettingTab(this.app, this));
	}

	openNew() {
		if (!fsApi()) new Notice("Fantasy Statblocks не найден: существо сохранится, но не попадёт в бестиарий.");
		new ForgeModal(this.app, this).open();
	}

	openEdit(file: TFile) {
		const data = readForgeData(this.app, file);
		if (!data) {
			new Notice("В этой заметке нет данных Statblock Forge");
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
			.setName("Папка для существ")
			.setDesc("Сюда сохраняются новые заметки. Добавьте её в папки бестиария Fantasy Statblocks, если они заданы.")
			.addText((t) =>
				t.setPlaceholder("Bestiary").setValue(this.plugin.settings.folder).onChange(async (v) => {
					this.plugin.settings.folder = v.trim().replace(/\/+$/, "");
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Открывать заметку после создания")
			.addToggle((t) =>
				t.setValue(this.plugin.settings.openAfterCreate).onChange(async (v) => {
					this.plugin.settings.openAfterCreate = v;
					await this.plugin.saveSettings();
				})
			);

		const info = containerEl.createDiv({ cls: "setting-item-description" });
		info.setText(
			"Чтобы существа попадали в бестиарий и Initiative Tracker, в настройках Fantasy Statblocks включите " +
			"«Automatically Parse Frontmatter for Creatures»."
		);
	}
}
