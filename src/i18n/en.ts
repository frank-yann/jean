/** Source locale. Every other locale must provide the same keys (see fr.ts). */
export const en = {
  'nav.general': 'General',
  'nav.appearance': 'Appearance',
  'nav.keybindings': 'Keybindings',
  'nav.backends': 'Backends',
  'nav.terminal': 'Terminal',
  'nav.magic-prompts': 'Magic Prompts',
  'nav.opinionated': 'Opinionated',
  'nav.mcp-servers': 'MCP Servers',
  'nav.integrations': 'Integrations',
  'nav.web-access': 'Web Access',
  'nav.usage': 'Usage',
  'settings.page': 'Settings page',
  'language.label': 'Interface language',
  'language.description': 'Language of the Jean interface (this device only)',
  'chat.placeholder': 'Ask anything. @ files, # issues, / commands, $ skills',
  'chat.placeholderQueue': 'Queue a follow-up...',
  'send.send': 'Send',
  'send.sendInBackground': 'Send in background',
  'send.sendMessage': 'Send message',
  'send.sendMessageTooltip':
    'Send message (Enter) · Send in background ({shortcut})',
  'send.cancel': 'Cancel',
  'send.skipToNext': 'Skip to Next',
  'send.cancelTooltip': 'Cancel ({shortcut})',
  'send.skipToNextTooltip': 'Skip to next queued message ({shortcut})',
} as const

export type MessageKey = keyof typeof en
