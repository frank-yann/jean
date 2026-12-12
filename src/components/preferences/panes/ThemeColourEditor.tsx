import React, { useCallback, useEffect, useMemo, useState } from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { ClaudeIcon } from '@/components/icons/ClaudeIcon'
import { CodexIcon } from '@/components/icons/CodexIcon'
import { USER_CARD_BUBBLE_CLASS } from '@/components/chat/user-prompt-chrome'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import { readClientPreferences } from '@/lib/client-preferences'
import { hexToHsl, hslToHex, type Hsl } from '@/lib/colour-hsl'
import type { ThemeColourToken } from '@/lib/custom-themes'
import { createColourReader, toHex } from '@/lib/theme-contrast'
import { isValidHex } from '@/lib/terminal-theme'
import { cn } from '@/lib/utils'
import { generateId } from '@/lib/uuid'
import { useT, type MessageKey } from '@/i18n'

/** Editable tokens, grouped by area of the window. */
const GROUPS: { key: MessageKey; tokens: ThemeColourToken[] }[] = [
  {
    key: 'appearance.colourGroupGeneral',
    tokens: [
      'background',
      'foreground',
      'muted',
      'accent',
      'border',
      'primary',
    ],
  },
  {
    key: 'appearance.colourGroupLeft',
    tokens: [
      'left-background',
      'left-foreground',
      'left-muted-foreground',
      'left-muted',
      'left-accent',
      'left-accent-foreground',
      'left-border',
    ],
  },
  {
    key: 'appearance.colourGroupRight',
    tokens: [
      'right-background',
      'right-foreground',
      'right-muted-foreground',
      'right-muted',
      'right-accent',
      'right-accent-foreground',
      'right-border',
    ],
  },
  {
    key: 'appearance.colourGroupTabs',
    tokens: [
      'tab-foreground',
      'tab-active-background',
      'tab-active-foreground',
    ],
  },
  {
    key: 'appearance.colourGroupChat',
    tokens: [
      'question-background',
      'question-foreground',
      'answer-foreground',
      'code-background',
      'code-foreground',
    ],
  },
  { key: 'appearance.colourGroupLogos', tokens: ['logo'] },
  {
    key: 'appearance.colourGroupStatus',
    tokens: [
      'status-running',
      'status-waiting',
      'status-done',
      'status-error',
      'status-idle',
    ],
  },
]

const tokenLabel = (token: ThemeColourToken) =>
  `appearance.colour.${token}` as MessageKey

const HUE_TRACK = 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'

const resolvedMode = (): 'light' | 'dark' =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light'

/** The colour in effect for `token` on the root, as `#rrggbb`. */
function currentColour(token: ThemeColourToken): string {
  const root = document.documentElement
  const style = getComputedStyle(root)
  const raw = style.getPropertyValue(`--${token}`).trim()
  if (isValidHex(raw)) return raw.toLowerCase()
  const read = createColourReader()
  const background = style.getPropertyValue('--background').trim() || '#000'
  const rgb = raw && read?.(raw, background)
  return rgb ? toHex(rgb) : '#808080'
}

const ColourSlider: React.FC<{
  label: string
  value: number
  max: number
  track: string
  onChange: (value: number) => void
  onCommit: (value: number) => void
}> = ({ label, value, max, track, onChange, onCommit }) => (
  <div className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
    <span className="text-xs text-muted-foreground">{label}</span>
    <SliderPrimitive.Root
      min={0}
      max={max}
      step={1}
      value={[value]}
      onValueChange={([v]) => v != null && onChange(v)}
      onValueCommit={([v]) => v != null && onCommit(v)}
      className="relative flex h-5 w-full touch-none items-center select-none"
    >
      <SliderPrimitive.Track
        className="relative h-2.5 w-full grow rounded-full border border-border/50"
        style={{ background: track }}
      />
      <SliderPrimitive.Thumb
        aria-label={label}
        className="block size-4 rounded-full border-2 border-white bg-transparent shadow-[0_0_0_1px_rgba(0,0,0,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </SliderPrimitive.Root>
    <span className="text-right font-mono text-xs tabular-nums">{value}</span>
  </div>
)

/**
 * A miniature window drawn with the same zone attributes and classes as the
 * real one, so it shows the current colours and fonts.
 */
const ThemePreview: React.FC = () => {
  const t = useT()
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none grid h-64 grid-cols-[8.5rem_1fr_8.5rem] overflow-hidden rounded-lg border border-border bg-background text-foreground select-none"
    >
      <div
        data-theme-zone="left"
        className="flex flex-col gap-1 border-r border-border bg-sidebar p-2 font-sans text-xs"
      >
        <span className="text-2xs uppercase text-muted-foreground">
          {t('appearance.previewProjects')}
        </span>
        <span className="flex items-center gap-1.5 rounded-md bg-accent px-1.5 py-1 text-accent-foreground">
          <ClaudeIcon className="size-3.5" />
          Château
        </span>
        <span className="flex items-center gap-1.5 rounded-md px-1.5 py-1">
          <CodexIcon className="size-3.5" />
          Studio
        </span>
        <span className="rounded-md bg-muted px-1.5 py-1">
          {t('appearance.previewSession')}
        </span>
        <span className="px-1.5 text-muted-foreground">
          {t('appearance.previewSecondary')}
        </span>
      </div>
      <div className="flex min-w-0 flex-col">
        <div
          role="tablist"
          className="flex items-center gap-0.5 border-b border-border/40 px-1 py-1 font-sans text-xs"
        >
          <span className="rounded-md bg-muted px-2 py-0.5 text-foreground">
            {t('appearance.previewTabActive')}
          </span>
          <span className="px-2 py-0.5 text-muted-foreground">
            {t('appearance.previewTabOther')}
          </span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-2 font-mono">
          <div className={cn(USER_CARD_BUBBLE_CLASS, 'self-end')}>
            {t('appearance.previewQuestion')}
          </div>
          <div className="text-foreground/90 [--foreground:var(--answer-foreground)]">
            <p>
              {t('appearance.previewAnswer')}{' '}
              <code className="rounded-md bg-[var(--code-background)] px-1 text-[var(--code-foreground,inherit)]">
                jean
              </code>
            </p>
            <pre className="mt-1 rounded-md bg-[var(--code-background)] p-2 text-[var(--code-foreground,inherit)]">
              {'git status'}
            </pre>
          </div>
        </div>
      </div>
      <div
        data-theme-zone="right"
        className="flex flex-col gap-1 border-l border-border bg-sidebar p-2 font-sans text-xs"
      >
        <div role="tablist" className="flex gap-0.5">
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-foreground">
            {t('appearance.previewFiles')}
          </span>
          <span className="px-1.5 py-0.5 text-muted-foreground">
            {t('appearance.previewTerminal')}
          </span>
        </div>
        <span className="rounded-md bg-accent px-1.5 py-1 text-accent-foreground">
          plan.md
        </span>
        <span className="px-1.5 py-1">AGENTS.md</span>
        <span className="px-1.5 text-muted-foreground">
          {t('appearance.previewSecondary')}
        </span>
      </div>
    </div>
  )
}

/**
 * Edits the colours of the selected custom theme, for the mode now shown.
 * Slider drags paint the root live; the theme is saved when a drag ends.
 */
export const ThemeColourEditor: React.FC = () => {
  const t = useT()
  const { preferences, update } = useClientPreferences()
  const theme = preferences.custom_themes.find(
    custom => custom.id === preferences.custom_theme
  )
  const mode = resolvedMode()
  const [selected, setSelected] = useState<ThemeColourToken>(
    'question-background'
  )
  const saved = theme?.[mode]?.[selected]
  const [draft, setDraft] = useState<Hsl | undefined>()
  const [hexText, setHexText] = useState('')

  // Colour shown for the selected token: the theme's value, else the one in
  // effect (built-in palette or the base token it defaults to).
  const effective = useMemo(
    () =>
      saved && isValidHex(saved)
        ? saved.toLowerCase()
        : currentColour(selected),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- theme changes re-resolve
    [saved, selected, theme, mode]
  )
  const hsl = draft ?? hexToHsl(effective) ?? { h: 0, s: 0, l: 50 }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on token or theme change
    setDraft(undefined)
    setHexText(effective)
  }, [effective])

  const save = useCallback(
    (token: ThemeColourToken, colour: string | undefined) => {
      const { custom_themes, custom_theme } = readClientPreferences()
      const mode = resolvedMode()
      update({
        custom_themes: custom_themes.map(custom => {
          if (custom.id !== custom_theme) return custom
          const { [token]: _previous, ...others } = custom[mode] ?? {}
          return {
            ...custom,
            [mode]: colour ? { ...others, [token]: colour } : others,
          }
        }),
      })
    },
    [update]
  )

  const paint = (next: Hsl) => {
    setDraft(next)
    const hex = hslToHex(next)
    setHexText(hex)
    document.documentElement.style.setProperty(`--${selected}`, hex)
  }
  const commit = (next: Hsl) => save(selected, hslToHex(next))

  const createTheme = () => {
    const { custom_themes } = readClientPreferences()
    const name = t('appearance.myTheme')
    const existing = custom_themes.find(custom => custom.name === name)
    if (existing) {
      update({ custom_theme: existing.id })
      return
    }
    const created = {
      id: generateId(),
      name,
      [resolvedMode()]: { background: currentColour('background') },
    }
    update({
      custom_themes: [...custom_themes, created],
      custom_theme: created.id,
    })
  }

  if (!theme) {
    return (
      <div className="space-y-3">
        <ThemePreview />
        <Button variant="outline" size="sm" onClick={createTheme}>
          {t('appearance.customiseColours')}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <ThemePreview />
      <div className="space-y-3">
        {GROUPS.map(group => (
          <div key={group.key} className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">
              {t(group.key)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.tokens.map(token => {
                const own = theme[mode]?.[token]
                return (
                  <button
                    key={token}
                    type="button"
                    onClick={() => setSelected(token)}
                    aria-pressed={selected === token}
                    className={cn(
                      'flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors',
                      selected === token
                        ? 'border-primary bg-primary/10 text-foreground'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span
                      className="size-3 rounded-sm border border-border"
                      style={{ background: `var(--${token})` }}
                    />
                    {t(tokenLabel(token))}
                    {own && <span className="text-primary">•</span>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{t(tokenLabel(selected))}</span>
          <span className="text-xs text-muted-foreground">
            {saved ? t('appearance.colourOwn') : t('appearance.colourDefault')}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <input
              type="color"
              value={effective}
              onChange={e => save(selected, e.target.value.toLowerCase())}
              className="h-8 w-10 cursor-pointer rounded border"
              aria-label={t(tokenLabel(selected))}
            />
            <Input
              value={hexText}
              onChange={e => setHexText(e.target.value)}
              onBlur={() =>
                isValidHex(hexText)
                  ? save(selected, hexText.toLowerCase())
                  : setHexText(effective)
              }
              className="h-8 w-28 font-mono"
              spellCheck={false}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!saved}
              onClick={() => save(selected, undefined)}
            >
              {t('appearance.colourReset')}
            </Button>
          </div>
        </div>
        <ColourSlider
          label={t('appearance.colourHue')}
          value={hsl.h}
          max={359}
          track={HUE_TRACK}
          onChange={h => paint({ ...hsl, h })}
          onCommit={h => commit({ ...hsl, h })}
        />
        <ColourSlider
          label={t('appearance.colourSaturation')}
          value={hsl.s}
          max={100}
          track={`linear-gradient(to right,${hslToHex({ ...hsl, s: 0 })},${hslToHex({ ...hsl, s: 100 })})`}
          onChange={s => paint({ ...hsl, s })}
          onCommit={s => commit({ ...hsl, s })}
        />
        <ColourSlider
          label={t('appearance.colourLightness')}
          value={hsl.l}
          max={100}
          track={`linear-gradient(to right,#000,${hslToHex({ ...hsl, l: 50 })},#fff)`}
          onChange={l => paint({ ...hsl, l })}
          onCommit={l => commit({ ...hsl, l })}
        />
      </div>
    </div>
  )
}
