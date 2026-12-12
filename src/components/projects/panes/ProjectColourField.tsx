import { InlineField } from '@/components/preferences/InlineField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import { useT } from '@/i18n'
import { PROJECT_COLOUR_PALETTE } from '@/lib/project-colors'
import { cn } from '@/lib/utils'

const HEX_COLOUR = /^#[0-9a-f]{6}$/i

/** Client-local project colour: swatches, a hex field and "none". */
export function ProjectColourField({ projectId }: { projectId: string }) {
  const t = useT()
  const { preferences, update } = useClientPreferences()
  const current = preferences.project_colors[projectId] ?? null

  const setColour = (colour: string | null) => {
    const others = Object.fromEntries(
      Object.entries(preferences.project_colors).filter(
        ([id]) => id !== projectId
      )
    )
    update({
      project_colors: colour
        ? { ...others, [projectId]: colour.toLowerCase() }
        : others,
    })
  }

  return (
    <InlineField
      label={t('projectSettings.colour')}
      description={t('projectSettings.colourDescription')}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {PROJECT_COLOUR_PALETTE.map(colour => (
          <button
            key={colour}
            type="button"
            aria-label={colour}
            aria-pressed={current === colour}
            className={cn(
              'size-5 rounded-full border border-border',
              current === colour && 'ring-2 ring-ring ring-offset-1'
            )}
            style={{ backgroundColor: colour }}
            onClick={() => setColour(colour)}
          />
        ))}
        <Input
          key={current ?? 'none'}
          aria-label={t('projectSettings.colour')}
          defaultValue={current ?? ''}
          placeholder="#rrggbb"
          className="h-7 w-24 font-mono text-xs"
          onBlur={e => {
            const value = e.target.value.trim()
            if (value === '') setColour(null)
            else if (HEX_COLOUR.test(value)) setColour(value)
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          disabled={!current}
          onClick={() => setColour(null)}
        >
          {t('projectSettings.colourNone')}
        </Button>
      </div>
    </InlineField>
  )
}
