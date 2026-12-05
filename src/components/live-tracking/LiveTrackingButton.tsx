import { Radio } from '@/components/icons/reicon'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useUIStore } from '@/store/ui-store'

/** Title bar entry point for the live tracking view. */
export function LiveTrackingButton() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          onClick={() => useUIStore.getState().setLiveTrackingOpen(true)}
          variant="ghost"
          size="icon-xs"
          className="rounded-none text-foreground/70 hover:text-foreground"
          aria-label="Live tracking"
          data-testid="open-live-tracking"
        >
          <Radio className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Live tracking</TooltipContent>
    </Tooltip>
  )
}
