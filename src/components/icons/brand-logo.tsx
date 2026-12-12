import {
  forwardRef,
  type CSSProperties,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from 'react'
import type { LucideProps } from '@/components/icons/reicon'
import { useClientPreferences } from '@/hooks/useClientPreferences'

/**
 * Official colour variants (lobehub icons, MIT — see assets/brand-logos/LICENSE).
 * Rendered through <img src> so gradient ids inside the SVGs cannot collide
 * between instances.
 */
const brandLogoUrls = import.meta.glob<string>(
  '../../assets/brand-logos/*-color.svg',
  { query: '?url', import: 'default', eager: true }
)

export type BrandLogoName =
  | 'claude'
  | 'codex'
  | 'antigravity'
  | 'devin'
  | 'kimi'
  | 'muse'

type LogoComponent = ForwardRefExoticComponent<
  LucideProps & RefAttributes<SVGSVGElement>
>

function brandLogoUrl(name: BrandLogoName): string | undefined {
  return brandLogoUrls[`../../assets/brand-logos/${name}-color.svg`]
}

/** Keeps only the props that make sense on an <img>. */
function imgPassthrough(props: LucideProps) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (key === 'aria-label') continue
    if (key.startsWith('data-') || key.startsWith('aria-')) out[key] = value
  }
  return out
}

/**
 * Wraps a mono logo: when `logo_style === 'brand'` it renders the official
 * colour image at the same size, otherwise the mono SVG untouched.
 */
export function withBrandLogo(
  name: BrandLogoName,
  label: string,
  Mono: LogoComponent
): LogoComponent {
  const BrandLogo = forwardRef<SVGSVGElement, LucideProps>((props, ref) => {
    const { preferences } = useClientPreferences()
    const src =
      preferences.logo_style === 'brand' ? brandLogoUrl(name) : undefined
    if (!src) return <Mono ref={ref} {...props} />

    const size = props.size ?? 24
    const hidden =
      props['aria-hidden'] === true || props['aria-hidden'] === 'true'
    return (
      <img
        data-brand-logo={name}
        src={src}
        width={size}
        height={size}
        alt={hidden ? '' : (props['aria-label'] ?? label)}
        className={props.className}
        style={props.style as CSSProperties | undefined}
        draggable={false}
        {...imgPassthrough(props)}
      />
    )
  })
  BrandLogo.displayName = `BrandLogo(${name})`
  return BrandLogo
}
