import { useEffect, useState, type KeyboardEvent, type RefObject } from "react";
import { Alert, AlertDescription, AlertTitle, Badge, Button, Input, Label } from "@polivo/ui";
import { Eye, EyeOff, RefreshCw, Server, ServerOff, Settings2, ShieldCheck } from "lucide-react";

import { PreAuthCard, PreAuthLayout } from "./PreAuthLayout";

export type SignInScreenProps = {
  verifiedStallDisplayName: string | null;
  /** `address:port` of the configured stall host, shown in the brand panel. */
  configuredHostLabel?: string | null;
  hostDown: boolean;
  pending: boolean;
  error: string | null;
  info: string | null;
  staffCode: string;
  onStaffCodeChange: (value: string) => void;
  staffSecret: string;
  onStaffSecretChange: (value: string) => void;
  staffCodeRef: RefObject<HTMLInputElement | null>;
  staffSecretRef: RefObject<HTMLInputElement | null>;
  onSubmit: () => void;
  onRetryHost: () => void;
  /** Returns to the Setup screen to change the host address. Sign-in is still required afterwards. */
  onChangeHost: () => void;
};

/**
 * Staff sign-in for a paired, verified terminal (ADR 0028). The role returned by the
 * stall-service session decides which workspace mounts next.
 */
export function SignInScreen({
  verifiedStallDisplayName,
  configuredHostLabel = null,
  hostDown,
  pending,
  error,
  info,
  staffCode,
  onStaffCodeChange,
  staffSecret,
  onStaffSecretChange,
  staffCodeRef,
  staffSecretRef,
  onSubmit,
  onRetryHost,
  onChangeHost,
}: SignInScreenProps) {
  const [secretVisible, setSecretVisible] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const stallName = verifiedStallDisplayName ?? "Your stall";
  const canSubmit = !pending && !hostDown && staffCode.trim().length > 0 && staffSecret.length > 0;

  useEffect(() => {
    staffCodeRef.current?.focus();
  }, [staffCodeRef]);

  function trackCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(event.getModifierState("CapsLock"));
  }

  const aside = (
    <>
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-text-inverse/70">Stall</p>
        <p className="text-xl font-semibold">{stallName}</p>
      </div>
      {configuredHostLabel ? (
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-text-inverse/70">
            Stall host
          </p>
          <p className="flex items-center gap-2 text-sm">
            {hostDown ? (
              <ServerOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Server className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="font-mono">{configuredHostLabel}</span>
            <span className="text-text-inverse/70">
              {hostDown ? "· Not reachable" : "· Verified"}
            </span>
          </p>
        </div>
      ) : null}
      <p className="mt-auto text-sm text-text-inverse/70">
        Sign in with your staff code. Your role decides which workspace opens.
      </p>
    </>
  );

  return (
    <PreAuthLayout aside={aside}>
      <PreAuthCard
        footer={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground"
            disabled={pending}
            onClick={onChangeHost}
          >
            <Settings2 aria-hidden="true" className="size-4!" />
            Change host connection
          </Button>
        }
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base font-semibold text-text-primary">{stallName}</p>
            {hostDown ? (
              <Badge variant="warning" className="gap-1">
                <ServerOff aria-hidden="true" className="h-3.5 w-3.5" />
                Host not reachable
              </Badge>
            ) : (
              <Badge variant="success" className="gap-1">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                Verified host
              </Badge>
            )}
          </div>
          <h1 className="text-[1.75rem] font-semibold leading-9 text-text-primary">Sign in</h1>
        </div>

        <form
          className="space-y-4"
          aria-label="Staff sign-in"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) {
              onSubmit();
            }
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="staff-code">Staff code</Label>
            <Input
              id="staff-code"
              ref={staffCodeRef}
              value={staffCode}
              onChange={(event) => onStaffCodeChange(event.target.value)}
              autoComplete="username"
              spellCheck={false}
              disabled={pending || hostDown}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-secret">Secret</Label>
            <div className="relative">
              <Input
                id="staff-secret"
                ref={staffSecretRef}
                type={secretVisible ? "text" : "password"}
                value={staffSecret}
                onChange={(event) => onStaffSecretChange(event.target.value)}
                onKeyDown={trackCapsLock}
                onKeyUp={trackCapsLock}
                onBlur={() => setCapsLockOn(false)}
                autoComplete="current-password"
                aria-describedby={capsLockOn ? "staff-secret-caps" : undefined}
                className="pr-12"
                disabled={pending || hostDown}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0.5 top-1/2 h-10 w-10 -translate-y-1/2 text-muted-foreground"
                aria-label={secretVisible ? "Hide secret" : "Show secret"}
                aria-pressed={secretVisible}
                aria-controls="staff-secret"
                disabled={pending || hostDown}
                onClick={() => setSecretVisible((value) => !value)}
              >
                {secretVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            {capsLockOn ? (
              <p id="staff-secret-caps" className="text-sm text-state-warning">
                Caps Lock is on.
              </p>
            ) : null}
          </div>

          <div aria-live="polite" className="space-y-2 empty:hidden">
            {hostDown ? (
              <Alert variant="warning">
                <AlertTitle>Stall host is not reachable</AlertTitle>
                <AlertDescription>
                  Billing data stays on the host. Check that the host PC is on, then retry.
                </AlertDescription>
              </Alert>
            ) : null}
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Sign-in failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            {info ? (
              <Alert variant="info">
                <AlertDescription>{info}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          {hostDown ? (
            <Button
              type="button"
              size="lg"
              className="w-full"
              loading={pending}
              onClick={onRetryHost}
            >
              {pending ? null : <RefreshCw aria-hidden="true" />}
              {pending ? "Retrying…" : "Retry connection"}
            </Button>
          ) : (
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={pending}
              disabled={!canSubmit}
            >
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          )}
        </form>
      </PreAuthCard>
    </PreAuthLayout>
  );
}
