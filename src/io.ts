import { App, normalizePath, TFile } from "obsidian";
import type { ForgeData } from "./model.ts";
import { normalizeData } from "./model.ts";
import { MANAGED_KEYS, toMonster } from "./convert.ts";

export function readForgeData(app: App, file: TFile): ForgeData | null {
	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	if (!fm || !fm.forge) return null;
	return normalizeData(fm.forge);
}

export function isForgeNote(app: App, file: TFile | null): file is TFile {
	if (!file || file.extension !== "md") return false;
	return !!app.metadataCache.getFileCache(file)?.frontmatter?.forge;
}

function safeFileName(name: string): string {
	return name.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "Creature";
}

async function ensureFolder(app: App, folder: string) {
	if (!folder || folder === "/") return;
	const parts = normalizePath(folder).split("/");
	let path = "";
	for (const p of parts) {
		path = path ? `${path}/${p}` : p;
		if (!app.vault.getAbstractFileByPath(path)) await app.vault.createFolder(path);
	}
}

function body(name: string): string {
	return "```statblock\ncreature: " + name + "\n```\n";
}

async function writeFrontmatter(app: App, file: TFile, data: ForgeData) {
	const monster = toMonster(data);
	await app.fileManager.processFrontMatter(file, (fm) => {
		for (const k of MANAGED_KEYS) delete fm[k];
		Object.assign(fm, monster);
		fm.forge = JSON.parse(JSON.stringify(data));
	});
}

/** Create a new creature note. Returns the created file. */
export async function createCreatureNote(app: App, folder: string, data: ForgeData): Promise<TFile> {
	await ensureFolder(app, folder);
	const base = safeFileName(data.name);
	let path = normalizePath(folder ? `${folder}/${base}.md` : `${base}.md`);
	let i = 2;
	while (app.vault.getAbstractFileByPath(path)) {
		path = normalizePath(folder ? `${folder}/${base} ${i}.md` : `${base} ${i}.md`);
		i++;
	}
	const file = await app.vault.create(path, body(data.name.trim()));
	await writeFrontmatter(app, file, data);
	return file;
}

/** Update an existing creature note; keeps the user's body text and unmanaged keys. */
export async function updateCreatureNote(app: App, file: TFile, data: ForgeData, oldName: string) {
	await writeFrontmatter(app, file, data);
	const newName = data.name.trim();
	if (oldName && oldName !== newName) {
		await app.vault.process(file, (text) =>
			text.replace(new RegExp("(```statblock\\s*\\n\\s*creature:\\s*)" + escapeRe(oldName) + "\\s*$", "m"), `$1${newName}`)
		);
		if (file.basename === safeFileName(oldName)) {
			const parent = file.parent?.path ?? "";
			const target = normalizePath(parent && parent !== "/" ? `${parent}/${safeFileName(newName)}.md` : `${safeFileName(newName)}.md`);
			if (!app.vault.getAbstractFileByPath(target)) await app.fileManager.renameFile(file, target);
		}
	}
}

function escapeRe(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
