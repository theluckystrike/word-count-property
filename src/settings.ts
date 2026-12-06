import { PluginSettingTab, type SettingDefinitionItem, type Setting } from 'obsidian';
import { fillAccountSetting, fillGetProSetting, proNoticeKind, renderProValueCard } from './license/github-obsidian';
import type WordCountPropertyPlugin from './main';
import { PRO_UI } from './pro';
import { helloSettingItems } from './hello/settings';

export interface WordCountPropertySettings {
	countRenderedText: boolean;
	includeCodeBlocks: boolean;
}

export const DEFAULT_SETTINGS: WordCountPropertySettings = {
	countRenderedText: false,
	includeCodeBlocks: false,
};

export function normalizeSettings(saved: Partial<WordCountPropertySettings> | null | undefined): WordCountPropertySettings {
	const s = saved ?? {};
	return {
		countRenderedText: typeof s.countRenderedText === 'boolean' ? s.countRenderedText : DEFAULT_SETTINGS.countRenderedText,
		includeCodeBlocks: typeof s.includeCodeBlocks === 'boolean' ? s.includeCodeBlocks : DEFAULT_SETTINGS.includeCodeBlocks,
	};
}

export class WordCountPropertySettingTab extends PluginSettingTab {
	constructor(app: ConstructorParameters<typeof PluginSettingTab>[0], private readonly plugin: WordCountPropertyPlugin) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		// The product rows, then the "More from NoteMods" card (packages/hello).
		return [...this.productSettingDefinitions(), ...helloSettingItems()];
	}

	productSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: 'word-count-property',
						surface: 'settings',
						detail: PRO_UI.proSummary,
						proFeatures: [
							'Run the local reading preview command for instant word count and reading time estimates',
							'Switch previews to rendered-text counting that skips frontmatter, links, comments, and Markdown syntax',
							'Choose whether inline and fenced code blocks count toward your local reading preview',
						],
					});
				},
			},
			{
				name: 'Get pro',
				render: (setting) => this.plugin.pro ? fillGetProSetting(setting, this.plugin.pro, PRO_UI) : undefined,
			},
			{
				name: 'GitHub account',
				render: (setting) => this.plugin.pro ? fillAccountSetting(setting, this.plugin.pro) : undefined,
			},
			{
				name: 'Preview rendered text',
				desc: 'Pro: the Show local reading preview command skips display syntax. Stored properties always count source text.',
				render: (setting) => {
					setting.addToggle((toggle) => {
						toggle.toggleEl.setAttr('aria-label', 'Preview rendered text');
						toggle
							.setValue(this.plugin.settings.countRenderedText)
							.setDisabled(!this.plugin.isPro())
							.onChange((value) => void this.plugin.setRenderedText(value));
					});
				},
			},
			{
				name: 'Preview code',
				desc: 'Pro: include inline and fenced code in the local rendered preview. This does not change stored properties.',
				visible: () => this.plugin.isPro() && this.plugin.settings.countRenderedText,
				render: (setting) => {
					setting.addToggle((toggle) => {
						toggle.toggleEl.setAttr('aria-label', 'Include code blocks in local reading preview');
						toggle
							.setValue(this.plugin.settings.includeCodeBlocks)
							.setDisabled(!this.plugin.isPro())
							.onChange((value) => void this.plugin.setCodeBlocks(value));
					});
				},
			},
		];
	}
}
