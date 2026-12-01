import type { Component } from "obsidian";

/** Minimal surface of window.FantasyStatblocks that we use. */
export interface FantasyStatblocksApi {
	getVersion(): { major: number; minor: number; patch: number };
	render(creature: Record<string, unknown>, el: HTMLElement, display?: string): Component;
	hasCreature(name: string): boolean;
	isResolved(): boolean;
	onResolved(cb: () => void): void;
}

declare global {
	interface Window {
		FantasyStatblocks?: FantasyStatblocksApi;
	}
}

export function fsApi(): FantasyStatblocksApi | null {
	const api = window.FantasyStatblocks;
	try {
		if (api && api.getVersion().major >= 4) return api;
	} catch {
		/* ignore */
	}
	return null;
}
