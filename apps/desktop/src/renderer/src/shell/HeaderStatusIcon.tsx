import { cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@polivo/ui";
import {
  Cloud,
  CloudAlert,
  CloudCheck,
  CloudOff,
  CloudUpload,
  Loader2,
  Lock,
  Server,
  ServerCog,
  ServerOff,
  type LucideIcon,
} from "lucide-react";

import {
  cloudSyncLabel,
  localBillingLabel,
  type CloudSyncPresentation,
  type LocalBillingAvailability,
} from "../billing-staff/status-presentation";

type Tone = "success" | "warning" | "neutral" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-state-success-bg text-state-success",
  warning: "bg-state-warning-bg text-state-warning",
  neutral: "bg-state-neutral-bg text-state-neutral",
  info: "bg-state-info-bg text-state-info",
};

const LOCAL_ICONS: Record<LocalBillingAvailability, { Icon: LucideIcon; tone: Tone }> = {
  available: { Icon: Server, tone: "success" },
  connecting: { Icon: Loader2, tone: "neutral" },
  host_unavailable: { Icon: ServerOff, tone: "neutral" },
  recovery_restricted: { Icon: ServerCog, tone: "warning" },
  authorization_required: { Icon: Lock, tone: "warning" },
};

const CLOUD_ICONS: Record<CloudSyncPresentation, { Icon: LucideIcon; tone: Tone }> = {
  up_to_date: { Icon: CloudCheck, tone: "success" },
  pending: { Icon: CloudUpload, tone: "warning" },
  retry_required: { Icon: CloudAlert, tone: "warning" },
  offline: { Icon: CloudOff, tone: "neutral" },
  unknown: { Icon: Cloud, tone: "info" },
};

export type HeaderStatusIconProps =
  | { kind: "local"; status: LocalBillingAvailability; detail: string }
  | { kind: "cloud"; status: CloudSyncPresentation; detail: string };

/**
 * Icon-only Local billing / Cloud sync status for workspace headers. The full status text is
 * kept as an accessible name and shown with the detail in a hover/focus tooltip (ui-context).
 */
export function HeaderStatusIcon(props: HeaderStatusIconProps) {
  const { Icon, tone } =
    props.kind === "local" ? LOCAL_ICONS[props.status] : CLOUD_ICONS[props.status];
  const label =
    props.kind === "local"
      ? `Local billing: ${localBillingLabel(props.status)}`
      : `Cloud sync: ${cloudSyncLabel(props.status)}`;
  const spinning = props.kind === "local" && props.status === "connecting";

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            role="status"
            tabIndex={0}
            data-status-kind={props.kind}
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-focus-gap",
              TONE_CLASSES[tone],
            )}
          >
            <Icon aria-hidden="true" className={cn("size-4", spinning && "animate-spin")} />
            <span className="sr-only">{label}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="font-semibold">{label}</p>
          <p className="opacity-90">{props.detail}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
