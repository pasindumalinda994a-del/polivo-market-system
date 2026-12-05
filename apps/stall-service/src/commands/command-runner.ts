import {
  appendAuditEvent,
  appendOutboxEvent,
  classifySqliteError,
  getIdempotencyRecord,
  insertCompletedIdempotencyRecord,
  RevisionConflictError,
  runInTransaction,
  type LocalDatabase,
  type TxHandle,
} from "@polivo/db-local";

import type { AuthorizationAdapter, AuthorizationRequest } from "../auth/authorization.js";
import type { DeviceProof } from "../auth/device-proof.js";
import {
  buildExecutionContext,
  buildIdempotencyScope,
  resolveBoundStall,
  type ExecutionContext,
} from "../context/execution-context.js";
import {
  AppError,
  conflictError,
  forbiddenError,
  internalError,
  serviceUnavailableError,
  unauthenticatedError,
} from "../errors/app-error.js";
import { assertBusinessWritesAllowed } from "../recovery/mutation-gate.js";
import { resolveRecoveryRoot } from "../recovery/journal.js";
import { notifySyncOutboxCommitted } from "../sync/notify.js";
import {
  InjectedFailureError,
  maybeInjectFailure,
  runWithFailureInjector,
  type FailureInjector,
} from "../testing/failure-injection.js";
import { buildCommandFingerprint } from "./fingerprint.js";

export type CommandDefinition<TInput, TResult> = {
  type: string;
  version: string;
  requiredCapability: string;
  /** When true, idempotency scope includes actor and device. */
  scopeToPrincipal?: boolean;
  execute: (args: { tx: TxHandle; context: ExecutionContext; input: TInput }) => TResult;
  /**
   * Optional audit/outbox side effects using the same transaction.
   * Prefer writing audit/outbox here or inside execute — both share the tx.
   */
  afterExecute?: (args: {
    tx: TxHandle;
    context: ExecutionContext;
    input: TInput;
    result: TResult;
  }) => void;
  /** Bounded JSON-serializable result stored for idempotent replay. */
  serializeResult: (result: TResult) => string;
  deserializeResult: (resultRef: string) => TResult;
};

export type CommandDeps = {
  database: LocalDatabase;
  authorization: AuthorizationAdapter;
  now: () => string;
  createId: () => string;
  /** When set, financial command writes respect recovery maintenance gate. */
  credentialRoot?: string;
  recoveryRootEnv?: string;
  /**
   * TEST-ONLY failure injector. Production composition must leave this undefined.
   * Never expose arming through ordinary network routes.
   */
  failureInjection?: FailureInjector;
};

export type RunCommandRequest<TInput> = {
  input: TInput;
  requestId: string;
  idempotencyKey: string;
  deviceProof?: DeviceProof;
  sessionSecret?: string;
  method?: string;
  path?: string;
};

function authorizeForCommand(
  deps: CommandDeps,
  definition: CommandDefinition<unknown, unknown>,
  request: RunCommandRequest<unknown>,
  touchActivity: boolean,
) {
  const authRequest: AuthorizationRequest = {
    requiredCapability: definition.requiredCapability,
    requestId: request.requestId,
    deviceProof: request.deviceProof,
    sessionSecret: request.sessionSecret,
    method: request.method,
    path: request.path,
    touchActivity,
  };
  const auth = deps.authorization.authorize(authRequest);
  if (auth instanceof AppError) {
    throw auth;
  }
  if (!auth.capabilities.has(definition.requiredCapability)) {
    throw forbiddenError(`Missing capability: ${definition.requiredCapability}`);
  }
  return auth;
}

export function runIdempotentCommand<TInput, TResult>(
  deps: CommandDeps,
  definition: CommandDefinition<TInput, TResult>,
  request: RunCommandRequest<TInput>,
): TResult {
  return runWithFailureInjector(deps.failureInjection, () =>
    runIdempotentCommandInner(deps, definition, request),
  );
}

function runIdempotentCommandInner<TInput, TResult>(
  deps: CommandDeps,
  definition: CommandDefinition<TInput, TResult>,
  request: RunCommandRequest<TInput>,
): TResult {
  // Initial auth (also used for execution context). Idle activity (ADR 0013) is touched only
  // on the write-boundary recheck below — not on this probe, idempotent replay, or session GET.
  const auth = authorizeForCommand(
    deps,
    definition as CommandDefinition<unknown, unknown>,
    request as RunCommandRequest<unknown>,
    false,
  );

  const binding = resolveBoundStall(deps.database);
  if (binding instanceof AppError) {
    throw binding;
  }

  const context = buildExecutionContext({
    binding,
    principal: auth,
    capability: definition.requiredCapability,
    requestId: request.requestId,
    idempotencyKey: request.idempotencyKey,
  });
  if (context instanceof AppError) {
    throw context;
  }

  const fingerprint = buildCommandFingerprint({
    commandType: definition.type,
    commandVersion: definition.version,
    validatedInput: request.input,
  });

  const scope = buildIdempotencyScope({
    tenantId: context.tenantId,
    stallId: context.stallId,
    commandType: definition.type,
    ...(definition.scopeToPrincipal
      ? { actorRef: context.actorRef, deviceRef: context.deviceRef }
      : {}),
  });

  try {
    maybeInjectFailure("before_transaction_start");

    let wroteNewWork = false;
    const result = runInTransaction(
      deps.database.db,
      (tx) => {
        const existing = getIdempotencyRecord(tx, scope, request.idempotencyKey);
        if (existing !== null) {
          if (existing.requestFingerprint !== fingerprint) {
            throw conflictError("Idempotency key was reused with a different request payload.");
          }
          if (existing.completedAt === null || existing.resultRef === null) {
            throw conflictError("Idempotency key is already in use.");
          }
          // Recheck mutable authorization before returning a stored idempotent result.
          authorizeForCommand(
            deps,
            definition as CommandDefinition<unknown, unknown>,
            request as RunCommandRequest<unknown>,
            false,
          );
          return definition.deserializeResult(existing.resultRef);
        }

        // Recheck at the write boundary so concurrent deactivation cannot authorize a later write.
        authorizeForCommand(
          deps,
          definition as CommandDefinition<unknown, unknown>,
          request as RunCommandRequest<unknown>,
          true,
        );

        if (deps.credentialRoot) {
          try {
            assertBusinessWritesAllowed(
              resolveRecoveryRoot(deps.recoveryRootEnv, deps.credentialRoot),
            );
          } catch (error) {
            throw serviceUnavailableError(
              error instanceof Error
                ? error.message
                : "Recovery maintenance rejects business writes.",
            );
          }
        }

        const executed = definition.execute({ tx, context, input: request.input });
        maybeInjectFailure("after_business_writes");
        definition.afterExecute?.({ tx, context, input: request.input, result: executed });

        const completedAt = deps.now();
        insertCompletedIdempotencyRecord(tx, {
          scope,
          idempotencyKey: request.idempotencyKey,
          commandType: definition.type,
          requestFingerprint: fingerprint,
          resultRef: definition.serializeResult(executed),
          completedAt,
          createdAt: completedAt,
        });

        wroteNewWork = true;
        return executed;
      },
      {
        beforeCommit: () => {
          maybeInjectFailure("before_commit");
        },
        afterCommit: () => {
          maybeInjectFailure("after_commit");
        },
      },
    );
    if (wroteNewWork) {
      notifySyncOutboxCommitted();
    }
    maybeInjectFailure("after_commit_before_response");
    return result;
  } catch (error) {
    if (error instanceof InjectedFailureError) {
      throw error;
    }
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof RevisionConflictError) {
      throw conflictError(error.message);
    }
    const classified = classifySqliteError(error);
    if (classified.kind === "busy") {
      throw serviceUnavailableError(
        "Database is temporarily busy. Retry with the same idempotency key.",
      );
    }
    if (classified.kind === "unique_constraint") {
      const replay = getIdempotencyRecord(deps.database, scope, request.idempotencyKey);
      if (
        replay !== null &&
        replay.requestFingerprint === fingerprint &&
        replay.resultRef !== null &&
        replay.completedAt !== null
      ) {
        authorizeForCommand(
          deps,
          definition as CommandDefinition<unknown, unknown>,
          request as RunCommandRequest<unknown>,
          false,
        );
        return definition.deserializeResult(replay.resultRef);
      }
      if (replay !== null && replay.requestFingerprint !== fingerprint) {
        throw conflictError("Idempotency key was reused with a different request payload.");
      }
      throw internalError("Unexpected uniqueness violation during command execution.", error);
    }
    if (classified.kind === "unavailable") {
      throw serviceUnavailableError("Local storage is unavailable.");
    }
    throw internalError("Command execution failed.", error);
  }
}

/** Helper used by production and fixture commands to write required audit + outbox rows. */
export function writeAuditAndOutbox(args: {
  tx: TxHandle;
  context: ExecutionContext;
  action: string;
  targetType?: string;
  targetId?: string;
  eventType: string;
  eventSchemaVersion: string;
  payload: unknown;
  eventId: string;
  auditId: string;
  now: string;
  reason?: string | null;
  /** Previous and new configuration values. Must not contain secrets. */
  changeDetailsJson?: string | null;
  /**
   * Shared across every outbox event committed in the same local transaction group.
   * Defaults to eventId for single-event commands.
   */
  transactionGroupId?: string;
}): void {
  maybeInjectFailure("before_audit");
  appendAuditEvent(args.tx, {
    id: args.auditId,
    stallId: args.context.stallId,
    tenantId: args.context.tenantId,
    actorRef: args.context.actorRef,
    deviceRef: args.context.deviceRef,
    action: args.action,
    targetType: args.targetType ?? null,
    targetId: args.targetId ?? null,
    occurredAt: args.now,
    correlationRef: args.context.requestId,
    reason: args.reason ?? null,
    changeDetailsJson: args.changeDetailsJson ?? null,
  });

  maybeInjectFailure("before_outbox");
  appendOutboxEvent(args.tx, {
    eventId: args.eventId,
    tenantId: args.context.tenantId,
    stallId: args.context.stallId,
    originatingDeviceId: args.context.deviceRef,
    eventType: args.eventType,
    eventSchemaVersion: args.eventSchemaVersion,
    payloadJson: JSON.stringify(args.payload),
    occurredAt: args.now,
    transactionGroupId: args.transactionGroupId ?? args.eventId,
  });
}

export function mapAuthFailure(error: AppError): AppError {
  if (error.code === "UNAUTHENTICATED") {
    return unauthenticatedError(error.message);
  }
  return error;
}
