import {
  VEGETABLE_PACKAGE_RULE_EVENT_SCHEMA_VERSION,
  VEGETABLE_PACKAGE_RULE_SAVED_EVENT_TYPE,
  VEGETABLE_PACKAGE_RULE_STATUS_CHANGED_EVENT_TYPE,
  changeVegetablePackageRuleStatusRequestSchema,
  saveVegetablePackageRuleRequestSchema,
  vegetablePackageRuleEventPayloadSchema,
  vegetablePackageRuleRecordSchema,
  type ChangeVegetablePackageRuleStatusRequest,
  type SaveVegetablePackageRuleRequest,
  type VegetablePackageRuleDto,
} from "@polivo/contracts";
import {
  classifySqliteError,
  getPackageTypeById,
  getVegetableById,
  getVegetablePackageRule,
  insertVegetablePackageRule,
  setVegetablePackageRuleActiveWithExpectedRevision,
  updateVegetablePackageRuleWithExpectedRevision,
  type TxHandle,
  type VegetablePackageRuleRecord,
} from "@polivo/db-local";

import { conflictError, notFoundError } from "../errors/app-error.js";
import {
  runIdempotentCommand,
  writeAuditAndOutbox,
  type CommandDefinition,
  type CommandDeps,
} from "./command-runner.js";
import { CATALOG_MANAGE_CAPABILITY } from "./vegetable-commands.js";

export function toVegetablePackageRuleDto(
  record: VegetablePackageRuleRecord,
): VegetablePackageRuleDto {
  return vegetablePackageRuleRecordSchema.parse({
    id: record.id,
    vegetableId: record.vegetableId,
    packageTypeId: record.packageTypeId,
    deductionWeightHundredths: record.deductionWeightHundredths,
    rentPerPackageMinor: record.rentPerPackageMinor,
    isActive: record.isActive,
    revision: record.revision,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

function eventPayload(
  rule: VegetablePackageRuleDto,
  previous: VegetablePackageRuleDto | null,
  stallId: string,
) {
  return vegetablePackageRuleEventPayloadSchema.parse({ rule, previous, stallId });
}

function requireCatalogParents(
  tx: TxHandle,
  stallId: string,
  vegetableId: string,
  packageTypeId: string,
) {
  if (getVegetableById(tx, stallId, vegetableId) === null) {
    throw notFoundError("Vegetable not found for this stall.");
  }
  if (getPackageTypeById(tx, stallId, packageTypeId) === null) {
    throw notFoundError("Package type not found for this stall.");
  }
}

export type SaveVegetablePackageRuleCommandInput = SaveVegetablePackageRuleRequest & {
  vegetableId: string;
  packageTypeId: string;
};

function saveRuleDefinition(
  deps: CommandDeps,
): CommandDefinition<SaveVegetablePackageRuleCommandInput, VegetablePackageRuleDto> {
  return {
    type: "vegetable_package_rule.save",
    version: "1",
    requiredCapability: CATALOG_MANAGE_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({ tx, context, input }) => {
      requireCatalogParents(tx, context.stallId, input.vegetableId, input.packageTypeId);
      const existing = getVegetablePackageRule(
        tx,
        context.stallId,
        input.vegetableId,
        input.packageTypeId,
      );
      const now = deps.now();
      if (existing === null) {
        if (input.expectedRevision !== null) {
          throw conflictError("Packaging rule was not found. Reload the catalog and try again.");
        }
        let created: VegetablePackageRuleRecord;
        try {
          created = insertVegetablePackageRule(tx, {
            id: deps.createId(),
            stallId: context.stallId,
            vegetableId: input.vegetableId,
            packageTypeId: input.packageTypeId,
            deductionWeightHundredths: input.deductionWeightHundredths,
            rentPerPackageMinor: input.rentPerPackageMinor,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
        } catch (error) {
          const classified = classifySqliteError(error);
          if (classified.kind === "unique_constraint") {
            throw conflictError("A packaging rule for this vegetable and package already exists.");
          }
          throw error;
        }
        const dto = toVegetablePackageRuleDto(created);
        const payload = eventPayload(dto, null, context.stallId);
        writeAuditAndOutbox({
          tx,
          context,
          action: "vegetable_package_rule.saved",
          targetType: "vegetable_package_rule",
          targetId: created.id,
          eventType: VEGETABLE_PACKAGE_RULE_SAVED_EVENT_TYPE,
          eventSchemaVersion: VEGETABLE_PACKAGE_RULE_EVENT_SCHEMA_VERSION,
          payload,
          eventId: deps.createId(),
          auditId: deps.createId(),
          now,
          changeDetailsJson: JSON.stringify({ previous: null, rule: dto }),
        });
        return dto;
      }

      if (input.expectedRevision === null) {
        throw conflictError("Packaging rule already exists. Reload the catalog and try again.");
      }
      const previous = toVegetablePackageRuleDto(existing);
      updateVegetablePackageRuleWithExpectedRevision(tx, context.stallId, existing.id, {
        expectedRevision: input.expectedRevision,
        deductionWeightHundredths: input.deductionWeightHundredths,
        rentPerPackageMinor: input.rentPerPackageMinor,
        updatedAt: now,
      });
      const updated = getVegetablePackageRule(
        tx,
        context.stallId,
        input.vegetableId,
        input.packageTypeId,
      );
      if (updated === null) {
        throw notFoundError("Packaging rule not found for this stall.");
      }
      const dto = toVegetablePackageRuleDto(updated);
      const payload = eventPayload(dto, previous, context.stallId);
      writeAuditAndOutbox({
        tx,
        context,
        action: "vegetable_package_rule.saved",
        targetType: "vegetable_package_rule",
        targetId: updated.id,
        eventType: VEGETABLE_PACKAGE_RULE_SAVED_EVENT_TYPE,
        eventSchemaVersion: VEGETABLE_PACKAGE_RULE_EVENT_SCHEMA_VERSION,
        payload,
        eventId: deps.createId(),
        auditId: deps.createId(),
        now,
        changeDetailsJson: JSON.stringify({ previous, rule: dto }),
      });
      return dto;
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => vegetablePackageRuleRecordSchema.parse(JSON.parse(resultRef)),
  };
}

export type ChangeVegetablePackageRuleStatusCommandInput =
  ChangeVegetablePackageRuleStatusRequest & {
    vegetableId: string;
    packageTypeId: string;
  };

function changeRuleStatusDefinition(
  deps: CommandDeps,
): CommandDefinition<ChangeVegetablePackageRuleStatusCommandInput, VegetablePackageRuleDto> {
  return {
    type: "vegetable_package_rule.set_status",
    version: "1",
    requiredCapability: CATALOG_MANAGE_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({ tx, context, input }) => {
      const existing = getVegetablePackageRule(
        tx,
        context.stallId,
        input.vegetableId,
        input.packageTypeId,
      );
      if (existing === null) {
        throw notFoundError("Packaging rule not found for this stall.");
      }
      const now = deps.now();
      const previous = toVegetablePackageRuleDto(existing);
      setVegetablePackageRuleActiveWithExpectedRevision(tx, context.stallId, existing.id, {
        expectedRevision: input.expectedRevision,
        isActive: input.status === "active",
        updatedAt: now,
      });
      const updated = getVegetablePackageRule(
        tx,
        context.stallId,
        input.vegetableId,
        input.packageTypeId,
      );
      if (updated === null) {
        throw notFoundError("Packaging rule not found for this stall.");
      }
      const dto = toVegetablePackageRuleDto(updated);
      const payload = eventPayload(dto, previous, context.stallId);
      writeAuditAndOutbox({
        tx,
        context,
        action: "vegetable_package_rule.status_changed",
        targetType: "vegetable_package_rule",
        targetId: updated.id,
        eventType: VEGETABLE_PACKAGE_RULE_STATUS_CHANGED_EVENT_TYPE,
        eventSchemaVersion: VEGETABLE_PACKAGE_RULE_EVENT_SCHEMA_VERSION,
        payload,
        eventId: deps.createId(),
        auditId: deps.createId(),
        now,
        changeDetailsJson: JSON.stringify({ previous, rule: dto }),
      });
      return dto;
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => vegetablePackageRuleRecordSchema.parse(JSON.parse(resultRef)),
  };
}

type CommandMeta = {
  requestId: string;
  idempotencyKey: string;
  deviceProof?: import("../auth/device-proof.js").DeviceProof;
  sessionSecret?: string;
  method?: string;
  path?: string;
};

export function runSaveVegetablePackageRuleCommand(
  deps: CommandDeps,
  input: SaveVegetablePackageRuleCommandInput,
  meta: CommandMeta,
): VegetablePackageRuleDto {
  const { vegetableId, packageTypeId, ...body } = input;
  return runIdempotentCommand(deps, saveRuleDefinition(deps), {
    input: {
      vegetableId,
      packageTypeId,
      ...saveVegetablePackageRuleRequestSchema.parse(body),
    },
    ...meta,
  });
}

export function runChangeVegetablePackageRuleStatusCommand(
  deps: CommandDeps,
  input: ChangeVegetablePackageRuleStatusCommandInput,
  meta: CommandMeta,
): VegetablePackageRuleDto {
  const { vegetableId, packageTypeId, ...body } = input;
  return runIdempotentCommand(deps, changeRuleStatusDefinition(deps), {
    input: {
      vegetableId,
      packageTypeId,
      ...changeVegetablePackageRuleStatusRequestSchema.parse(body),
    },
    ...meta,
  });
}
