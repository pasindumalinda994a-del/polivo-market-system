import { useEffect, useId, useRef, useState } from "react";
import type {
  EligibleObligationsResponse,
  FinalizeSaleResponse,
  PaymentRecordDto,
  SaleDraftRecordDto,
  SalePreviewResponse,
  TraderBillRecordDto,
  UnappliedPaymentsResponse,
} from "@polivo/contracts";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  Label,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  ScrollPanel,
  TableHead,
  TableHeader,
  TableRow,
} from "@polivo/ui";
import type { BuyerRecord, FarmerRecord } from "../../../preload/index";
import { formatMoneyMinor, formatWeightHundredths, newClientId } from "../billing/billing-format";
import { classifyFinalizeFailure, shouldResolveFinalizeOutcome } from "../billing/finalize-failure";
import {
  ReferenceCombobox,
  type ReferenceOption,
  type ReferenceSearchResult,
} from "../billing/ReferenceCombobox";
import { PrintActions } from "../printing/PrintActions";
import {
  acceptedLineFromSaleDraftLine,
  buildBuyerBillLine,
  filterPackagesByActiveRules,
  formatWeightMajor,
  missingPackagingRuleMessage,
  noPackagingRulesForVegetableMessage,
  packagingRulesLoadFailedMessage,
  pickOpenWorkingDraft,
  resolveBuyerBillCloseAction,
  resolveDraftReferenceLabel,
  type OpenWorkingDraftCandidate,
  summarizeBuyerBillLines,
  toSaleDraftLines,
  type BuyerBillAcceptedLine,
} from "./buyer-bill-draft";
import { formatPackagesWithRulesLabel } from "./vegetable-package-rule-ui";
import {
  buildFinalizeConfirmSummary,
  checkFinalizePreconditions,
  postCurrentBillCashReceipt,
  postedBillOutstandingMinor,
  postedBillSettledMinor,
  resolveAmountReceivedToday,
  settlementLabelFromPaymentStatus,
  type BuyerBillViewMode,
  type FinalizeConfirmSummary,
  type FinalizeIntent,
} from "./buyer-bill-finalize";
import {
  EnterSubmitGuard,
  emptyRecallMemory,
  isPlusRecallKey,
  type BuyerBillRecallMemory,
} from "./buyer-bill-keyboard";
import { BillToBillAllocation } from "./BillToBillAllocation";
import {
  findObligationForBill,
  MISSING_RECEIVE_CAPABILITY_MESSAGE,
  type SettlementMode,
} from "./bill-to-bill-settlement";
import { CorrectionReversalPopup } from "./CorrectionReversalPopup";
import { ReturnsPopup } from "./ReturnsPopup";
import { formatDashboardMoney } from "./format";
import { MISSING_CORRECT_CAPABILITY_MESSAGE } from "./history-documents";
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import type { PopupContext } from "./popup-controller";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import { RESALE_FINALIZE_BLOCKED_UI_MESSAGE, formatReturnKg, formatReturnMoney } from "./returns";

type PartyRecord = FarmerRecord | BuyerRecord;

type PackageRuleSnapshot = {
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  revision: number;
  isActive: boolean;
};

type TraderBillListItem = {
  id: string;
  billNumber: string;
  businessDate: string;
  totalAmountMinor: number;
  paymentStatus: string;
};

export type BuyerBillPopupProps = {
  context: PopupContext;
  hostAvailable: boolean;
  signedIn: boolean;
  canCreate: boolean;
  canEditDraft: boolean;
  canFinalize: boolean;
  canPrint: boolean;
  canReceive: boolean;
  canCorrect: boolean;
  canCancel: boolean;
  canManageParties: boolean;
  staffKey: string | null;
  /** Incremented when F5 saves packaging rules so this popup refetches. */
  packageRulesEpoch?: number;
  onUnsavedChange: (unsaved: boolean) => void;
  onRegisterSaveClose: (handler: (() => Promise<boolean>) | null) => void;
  onDraftMutated: () => void;
  onRequestClose: () => void;
};

type FocusTarget =
  "buyer" | "farmer" | "vegetable" | "package" | "gross" | "price" | "quantity" | "man_rent";

function identityClient(kind: "buyer" | "farmer") {
  const bridge = kind === "buyer" ? window.polivoBuyers : window.polivoFarmers;
  if (!bridge?.suggest || !bridge.resolve || !bridge.create || !bridge.createTemporary) {
    return null;
  }
  // Return the stable preload bridge. A fresh bound adapter each render
  // retriggers PartyIdentitySelector's layer effect → infinite setLayer loop.
  return bridge;
}

export function BuyerBillPopup({
  context,
  hostAvailable,
  signedIn,
  canCreate,
  canEditDraft,
  canFinalize,
  canPrint,
  canReceive,
  canCorrect,
  canCancel,
  canManageParties,
  staffKey,
  packageRulesEpoch = 0,
  onUnsavedChange,
  onRegisterSaveClose,
  onDraftMutated,
  onRequestClose,
}: BuyerBillPopupProps) {
  const baseId = useId();
  const enterGuard = useRef(new EnterSubmitGuard());
  const finalizeInFlightRef = useRef(false);
  const finalizeKeyRef = useRef<string | null>(null);
  const printAfterFinalizeRef = useRef(false);
  const isReturnedStockResale = context.saleType === "returned_stock_resale";
  const effectiveCanFinalize = canFinalize && !isReturnedStockResale;
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(context.draftId || context.billId));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<BuyerBillViewMode>(context.billId ? "posted" : "draft");
  const [confirmSummary, setConfirmSummary] = useState<FinalizeConfirmSummary | null>(null);
  const [amountReceivedText, setAmountReceivedText] = useState("");
  const [finalizeIntent, setFinalizeIntent] = useState<FinalizeIntent>("finish");
  const [postedBill, setPostedBill] = useState<TraderBillRecordDto | null>(null);
  const [settlementMode, setSettlementMode] = useState<SettlementMode | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [returnsOpen, setReturnsOpen] = useState(false);
  const [obligationRemainingMinor, setObligationRemainingMinor] = useState<number | null>(null);
  const [availableCreditMinor, setAvailableCreditMinor] = useState(0);
  const [autoPrintPending, setAutoPrintPending] = useState(false);
  const [saleId, setSaleId] = useState<string | null>(context.draftId);
  // ADR 0029 human-readable draft reference (D-00001). Display only; saleId stays the API key.
  const [draftReferenceValue, setDraftReferenceValue] = useState<string | null>(
    context.draftReference,
  );
  const [revision, setRevision] = useState<number | null>(null);
  const [businessDate, setBusinessDate] = useState(context.workingDate);
  const [buyer, setBuyer] = useState<PartyRecord | null>(null);
  const [lines, setLines] = useState<BuyerBillAcceptedLine[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [entryDirty, setEntryDirty] = useState(false);
  const [manRentText, setManRentText] = useState("");
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [adrPreview, setAdrPreview] = useState<SalePreviewResponse | null>(null);
  const [history, setHistory] = useState<TraderBillListItem[]>([]);
  const [recall, setRecall] = useState<BuyerBillRecallMemory>(emptyRecallMemory());

  const [farmer, setFarmer] = useState<PartyRecord | null>(null);
  const [vegetable, setVegetable] = useState<ReferenceOption | null>(null);
  const [packageType, setPackageType] = useState<ReferenceOption | null>(null);
  const [packageRules, setPackageRules] = useState<PackageRuleSnapshot[]>([]);
  const [packageRulesVegetableId, setPackageRulesVegetableId] = useState<string | null>(null);
  const [packageRulesLoadError, setPackageRulesLoadError] = useState<string | null>(null);
  const [packagesWithRulesLabel, setPackagesWithRulesLabel] = useState<string | null>(null);
  const [grossText, setGrossText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [quantityText, setQuantityText] = useState("1");
  const [focusTarget, setFocusTarget] = useState<FocusTarget>("buyer");
  /** Remount farmer selector after accept / draft continue so initialQuery applies. */
  const [farmerSeedKey, setFarmerSeedKey] = useState(0);
  const [farmerSeedQuery, setFarmerSeedQuery] = useState("");

  const buyerInputRef = useRef<HTMLInputElement | null>(null);
  const farmerInputRef = useRef<HTMLInputElement | null>(null);
  const vegetableInputRef = useRef<HTMLInputElement | null>(null);
  const packageInputRef = useRef<HTMLInputElement | null>(null);
  const grossRef = useRef<HTMLInputElement | null>(null);
  const priceRef = useRef<HTMLInputElement | null>(null);
  const quantityRef = useRef<HTMLInputElement | null>(null);
  const manRentRef = useRef<HTMLInputElement | null>(null);
  const requestGen = useRef(0);
  const packageRulesRequestGen = useRef(0);
  const packagesWithRulesRequestGen = useRef(0);
  const autoMapPackageRequestGen = useRef(0);

  const draftMutationsAllowed = viewMode === "draft";
  const canMutate =
    hostAvailable && signedIn && (canCreate || canEditDraft) && !busy && draftMutationsAllowed;
  const rulesReadyForVegetable =
    vegetable !== null &&
    packageRulesVegetableId === vegetable.id &&
    packageRulesLoadError === null;
  const activeRule =
    vegetable && packageType && rulesReadyForVegetable
      ? (packageRules.find((rule) => rule.packageTypeId === packageType.id && rule.isActive) ??
        null)
      : null;
  const activeRulesForVegetable = rulesReadyForVegetable
    ? packageRules.filter((rule) => rule.isActive)
    : [];

  useEffect(() => {
    onUnsavedChange(viewMode === "draft" && (dirty || entryDirty));
  }, [dirty, entryDirty, onUnsavedChange, viewMode]);

  useEffect(() => {
    if (!context.billId || !window.polivoSalesBilling) {
      return;
    }
    const gen = ++requestGen.current;
    setLoading(true);
    setViewMode("posted");
    void window.polivoSalesBilling.getTraderBill(context.billId).then((result) => {
      if (gen !== requestGen.current) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      const bill = result.data as TraderBillRecordDto;
      setPostedBill(bill);
      setInfo(`Posted buyer bill ${bill.billNumber}.`);
      setLoading(false);
      void refreshBuyerSettlementReads(bill);
    });
    // Load once per posted bill open.
  }, [context.billId, staffKey]);

  async function refreshBuyerSettlementReads(bill: TraderBillRecordDto) {
    if (window.polivoPayments) {
      const obligationsResult = await window.polivoPayments.listObligations({
        partyKind: "trader",
        partyId: bill.traderId,
        direction: "receive",
      });
      if (obligationsResult.ok) {
        const data = obligationsResult.data as EligibleObligationsResponse;
        const match = findObligationForBill(data.obligations, bill.id);
        setObligationRemainingMinor(match?.remainingMinor ?? null);
      }
    }
    if (window.polivoAccounts?.listUnappliedPayments) {
      const creditResult = await window.polivoAccounts.listUnappliedPayments({
        partyKind: "trader",
        partyId: bill.traderId,
      });
      if (creditResult.ok) {
        const data = creditResult.data as UnappliedPaymentsResponse;
        setAvailableCreditMinor(data.totalUnappliedMinor);
      }
    }
  }

  async function reloadPostedBillAfterSettlement(payment: PaymentRecordDto) {
    if (!postedBill || !window.polivoSalesBilling) {
      onDraftMutated();
      return;
    }
    const result = await window.polivoSalesBilling.getTraderBill(postedBill.id);
    if (result.ok) {
      const bill = result.data as TraderBillRecordDto;
      setPostedBill(bill);
      await refreshBuyerSettlementReads(bill);
      setInfo(
        `Receipt ${payment.referenceNumber} recorded. Bill ${bill.billNumber} is now ${settlementLabelFromPaymentStatus(bill.paymentStatus)}.`,
      );
    }
    setSettlementMode(null);
    onDraftMutated();
  }

  useEffect(() => {
    if (context.billId || !context.draftId || !window.polivoSalesBilling) {
      if (!context.billId && !context.draftId) {
        setLoading(false);
        setFocusTarget("buyer");
      }
      return;
    }
    const gen = ++requestGen.current;
    setLoading(true);
    setViewMode("draft");
    void window.polivoSalesBilling.getDraft(context.draftId).then(async (result) => {
      if (gen !== requestGen.current) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      const draft = result.data as SaleDraftRecordDto;
      await applyLoadedDraft(draft);
      setLoading(false);
    });
    // Load once per draft open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.draftId, context.billId, staffKey]);

  useEffect(() => {
    if (!vegetable || !window.polivoPackageRules) {
      packageRulesRequestGen.current += 1;
      packagesWithRulesRequestGen.current += 1;
      setPackageRules([]);
      setPackageRulesVegetableId(null);
      setPackageRulesLoadError(null);
      setPackagesWithRulesLabel(null);
      return;
    }
    const vegetableId = vegetable.id;
    const gen = ++packageRulesRequestGen.current;
    setPackageRules([]);
    setPackageRulesVegetableId(null);
    setPackageRulesLoadError(null);
    setPackagesWithRulesLabel(null);
    void window.polivoPackageRules.list(vegetableId).then((result) => {
      if (gen !== packageRulesRequestGen.current) {
        return;
      }
      if (!result.ok) {
        setPackageRules([]);
        setPackageRulesVegetableId(null);
        const message = packagingRulesLoadFailedMessage(result.message);
        setPackageRulesLoadError(message);
        return;
      }
      setPackageRulesLoadError(null);
      setPackageRulesVegetableId(vegetableId);
      setPackageRules(
        result.data.items.map((item) => ({
          packageTypeId: item.packageTypeId,
          deductionWeightHundredths: item.deductionWeightHundredths,
          rentPerPackageMinor: item.rentPerPackageMinor,
          revision: item.revision,
          isActive: item.isActive,
        })),
      );
    });
  }, [vegetable, packageRulesEpoch]);

  useEffect(() => {
    if (!vegetable || !rulesReadyForVegetable) {
      packagesWithRulesRequestGen.current += 1;
      setPackagesWithRulesLabel(null);
      return;
    }
    const activeRules = packageRules.filter((rule) => rule.isActive);
    if (activeRules.length === 0) {
      packagesWithRulesRequestGen.current += 1;
      setPackagesWithRulesLabel(null);
      return;
    }
    if (!window.polivoPackageTypes) {
      setPackagesWithRulesLabel(null);
      return;
    }
    const gen = ++packagesWithRulesRequestGen.current;
    const allowedIds = new Set(activeRules.map((rule) => rule.packageTypeId));
    void window.polivoPackageTypes.list({ active: "active", limit: 100 }).then((result) => {
      if (gen !== packagesWithRulesRequestGen.current) {
        return;
      }
      if (!result.ok) {
        setPackagesWithRulesLabel(null);
        return;
      }
      const matched = result.data.items
        .filter((item) => allowedIds.has(item.id))
        .map((item) => ({ shortCode: item.shortCode }));
      setPackagesWithRulesLabel(formatPackagesWithRulesLabel(matched));
    });
  }, [vegetable, rulesReadyForVegetable, packageRules]);

  useEffect(() => {
    if (!packageType || !vegetable || !rulesReadyForVegetable) {
      return;
    }
    const stillValid = packageRules.some(
      (rule) => rule.packageTypeId === packageType.id && rule.isActive,
    );
    if (!stillValid) {
      setPackageType(null);
    }
  }, [packageType, vegetable, packageRules, rulesReadyForVegetable]);

  useEffect(() => {
    if (!vegetable || !rulesReadyForVegetable || packageType !== null) {
      autoMapPackageRequestGen.current += 1;
      return;
    }
    const activeRules = packageRules.filter((rule) => rule.isActive);
    if (activeRules.length > 1) {
      autoMapPackageRequestGen.current += 1;
      setFocusTarget("package");
      // Imperative focus: setFocusTarget is a no-op if already "package".
      packageInputRef.current?.focus();
      return;
    }
    if (activeRules.length !== 1) {
      autoMapPackageRequestGen.current += 1;
      return;
    }
    if (!window.polivoPackageTypes) {
      return;
    }
    const onlyRule = activeRules[0]!;
    const gen = ++autoMapPackageRequestGen.current;
    void window.polivoPackageTypes.list({ active: "active", limit: 100 }).then((result) => {
      if (gen !== autoMapPackageRequestGen.current) {
        return;
      }
      if (!result.ok) {
        return;
      }
      const match = result.data.items.find((item) => item.id === onlyRule.packageTypeId);
      if (!match) {
        return;
      }
      setPackageType({
        id: match.id,
        shortCode: match.shortCode,
        displayName: match.displayName,
        active: match.isActive,
      });
      setFocusTarget("gross");
      grossRef.current?.focus();
    });
  }, [vegetable, rulesReadyForVegetable, packageRules, packageType]);

  useEffect(() => {
    if (focusTarget === "buyer") {
      buyerInputRef.current?.focus();
    } else if (focusTarget === "farmer") {
      farmerInputRef.current?.focus();
    } else if (focusTarget === "vegetable") {
      vegetableInputRef.current?.focus();
    } else if (focusTarget === "package") {
      packageInputRef.current?.focus();
    } else if (focusTarget === "gross") {
      grossRef.current?.focus();
    } else if (focusTarget === "price") {
      priceRef.current?.focus();
    } else if (focusTarget === "quantity") {
      quantityRef.current?.focus();
    } else if (focusTarget === "man_rent") {
      manRentRef.current?.focus();
    }
  }, [focusTarget]);

  async function applyLoadedDraft(draft: SaleDraftRecordDto): Promise<void> {
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    const buyerResult = window.polivoBuyers
      ? await window.polivoBuyers.get(draft.traderId)
      : { ok: false as const, message: "Buyers bridge missing." };
    if (buyerResult.ok) {
      setBuyer(buyerResult.data);
      await loadHistory(buyerResult.data.id);
    } else {
      // Classification unknown until identity reload succeeds — do not invent permanent.
      setBuyer({
        id: draft.traderId,
        shortCode: "?",
        displayName: "Loaded buyer",
        isActive: true,
        revision: 1,
        contactNumber: null,
        locality: null,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
      });
    }
    const packageLookup = new Map<string, { shortCode: string; displayName: string }>();
    if (window.polivoPackageTypes) {
      const packages = await window.polivoPackageTypes.list({ active: "all", limit: 100 });
      if (packages.ok) {
        for (const item of packages.data.items) {
          packageLookup.set(item.id, {
            shortCode: item.shortCode,
            displayName: item.displayName,
          });
        }
      }
    }
    const accepted: BuyerBillAcceptedLine[] = [];
    for (const line of draft.lines) {
      const [farmerResult, vegResult] = await Promise.all([
        window.polivoFarmers?.get(line.farmerId),
        window.polivoVegetables?.get(line.vegetableId),
      ]);
      const packageType = packageLookup.get(line.packageTypeId);
      accepted.push(
        acceptedLineFromSaleDraftLine(line, {
          farmerShortCode: farmerResult?.ok ? farmerResult.data.shortCode : "?",
          farmerDisplayName: farmerResult?.ok ? farmerResult.data.displayName : "Farmer",
          farmerRegistrationClassification: farmerResult?.ok
            ? farmerResult.data.registrationClassification
            : undefined,
          vegetableShortCode: vegResult?.ok ? vegResult.data.shortCode : "?",
          vegetableDisplayName: vegResult?.ok ? vegResult.data.displayName : "Vegetable",
          packageTypeShortCode: packageType?.shortCode ?? "?",
          packageTypeDisplayName: packageType?.displayName ?? "Package",
        }),
      );
    }
    setLines(accepted);
    setManRentText("");
    setDirty(false);
    setEntryDirty(false);
    setConflict(null);
    setError(null);
    if (accepted.length > 0) {
      const last = accepted[accepted.length - 1]!;
      setRecall({
        vegetableId: last.vegetableId,
        vegetableShortCode: last.vegetableShortCode,
        vegetableDisplayName: last.vegetableDisplayName,
        packageTypeId: last.packageTypeId,
        packageTypeShortCode: last.packageTypeShortCode,
        packageTypeDisplayName: last.packageTypeDisplayName,
        unitPriceText: formatMoneyMinor(last.unitPricePerKgMinor),
        farmerId: last.farmerId,
        farmerShortCode: last.farmerShortCode,
        farmerDisplayName: last.farmerDisplayName,
      });
      // §25: next line starts on seeded farmer short-code input, not a committed chip.
      prepareNextLineFarmerEntry(last.farmerShortCode);
    } else {
      setFarmer(null);
      setFarmerSeedQuery("");
      setFocusTarget("farmer");
    }
  }

  async function loadHistory(traderId: string): Promise<void> {
    if (!window.polivoSalesBilling) {
      setHistory([]);
      return;
    }
    const result = await window.polivoSalesBilling.listTraderBills({
      traderId,
      limit: 5,
    });
    if (!result.ok) {
      setHistory([]);
      return;
    }
    const data = result.data as { items: TraderBillListItem[] };
    setHistory(data.items ?? []);
  }

  function clearLineEntry(preserveFarmer: boolean): void {
    if (!preserveFarmer) {
      setFarmer(null);
    }
    setVegetable(null);
    setPackageType(null);
    setGrossText("");
    setPriceText("");
    setQuantityText("1");
    setManRentText("");
    setEditingLineId(null);
    setEntryDirty(false);
  }

  /** Phase 43E §25: remount farmer input with previous code selected and focused. */
  function prepareNextLineFarmerEntry(previousFarmerShortCode: string): void {
    setFarmer(null);
    setFarmerSeedQuery(previousFarmerShortCode);
    setFarmerSeedKey((key) => key + 1);
    setFocusTarget("farmer");
    window.setTimeout(() => {
      const input = farmerInputRef.current;
      if (!input) {
        return;
      }
      input.focus();
      input.select();
    }, 0);
  }

  function markEntryDirty(): void {
    setEntryDirty(true);
  }

  async function ensureDraft(): Promise<{ saleId: string; revision: number } | null> {
    if (!buyer) {
      setError("Select a buyer before saving.");
      return null;
    }
    if (saleId && revision !== null) {
      return { saleId, revision };
    }
    if (!canCreate || !window.polivoSalesBilling) {
      setError("Missing bills.create capability or sales bridge.");
      return null;
    }
    setBusy(true);
    const result = await window.polivoSalesBilling.createDraft(
      {
        traderId: buyer.id,
        businessDate: businessDate ?? undefined,
        lines: [],
      },
      newClientId("create"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict && buyer) {
        const lookup = await lookupWorkingDraft(buyer.id, businessDate ?? context.workingDate);
        if (lookup === "opened") {
          setInfo("Opened the existing working bill. Its lines were not changed.");
          setError(null);
          setConflict(null);
          return null;
        }
      }
      setError(result.message);
      return null;
    }
    const draft = result.data as SaleDraftRecordDto;
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    setDirty(false);
    onDraftMutated();
    return { saleId: draft.id, revision: draft.revision };
  }

  async function persistLines(
    nextLines: BuyerBillAcceptedLine[],
  ): Promise<SaleDraftRecordDto | null> {
    if (!canEditDraft && !(saleId === null && canCreate)) {
      setError("Missing bills.edit_draft capability.");
      return null;
    }
    if (!hostAvailable) {
      setError("Stall service unreachable. Durable save is disabled.");
      return null;
    }
    const ensured = await ensureDraft();
    if (!ensured) {
      return null;
    }
    if (!window.polivoSalesBilling) {
      return null;
    }
    if (!canEditDraft) {
      setError("Missing bills.edit_draft capability to save lines.");
      return null;
    }
    const date = businessDate;
    if (!date) {
      setError("Working date is required before saving.");
      return null;
    }
    setBusy(true);
    setConflict(null);
    const result = await window.polivoSalesBilling.updateDraft(
      ensured.saleId,
      {
        expectedRevision: ensured.revision,
        traderId: buyer!.id,
        businessDate: date,
        lines: toSaleDraftLines(nextLines),
      },
      newClientId("update"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict) {
        setConflict(
          result.message ||
            "A newer draft version exists. Reload the authoritative draft, then save again.",
        );
        return null;
      }
      setError(result.message);
      return null;
    }
    const draft = result.data as SaleDraftRecordDto;
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    setDirty(false);
    setInfo("Draft saved. No financial posting occurred.");
    onDraftMutated();
    return draft;
  }

  async function saveDraft(): Promise<boolean> {
    if (entryDirty) {
      setError("Finish or clear the in-progress line before saving the draft.");
      return false;
    }
    if (!buyer) {
      setError("Select a buyer before saving.");
      return false;
    }
    if (lines.length === 0 && saleId === null) {
      const created = await ensureDraft();
      return created !== null;
    }
    const saved = await persistLines(lines);
    return saved !== null;
  }

  const closeAction = resolveBuyerBillCloseAction({
    busy,
    loading,
    dirty,
    entryDirty,
    saleId,
    lineCount: lines.length,
  });

  async function saveAndClose(): Promise<boolean> {
    if (closeAction === "noop") {
      return false;
    }
    if (closeAction === "close_directly") {
      onRequestClose();
      return true;
    }
    const ok = await saveDraft();
    if (ok) {
      onRequestClose();
    }
    return ok;
  }

  useEffect(() => {
    if (viewMode !== "draft") {
      onRegisterSaveClose(null);
      return () => onRegisterSaveClose(null);
    }
    onRegisterSaveClose(() => saveAndClose());
    return () => onRegisterSaveClose(null);
    // Re-register when save dependencies change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    buyer,
    lines,
    saleId,
    revision,
    entryDirty,
    dirty,
    busy,
    loading,
    hostAvailable,
    businessDate,
    viewMode,
  ]);

  async function acceptLine(): Promise<void> {
    if (!enterGuard.current.begin({ repeat: false })) {
      return;
    }
    try {
      if (!canMutate) {
        setError(
          hostAvailable
            ? "Draft mutations are unavailable for this session."
            : "Stall service unreachable.",
        );
        return;
      }
      if (!buyer) {
        setError("Select a buyer first.");
        setFocusTarget("buyer");
        return;
      }
      if (!farmer) {
        setError("Select a farmer.");
        setFocusTarget("farmer");
        return;
      }
      if (!vegetable || !packageType) {
        setError("Select vegetable and package type.");
        return;
      }
      if (!activeRule) {
        setError(
          packageRulesLoadError ??
            missingPackagingRuleMessage({
              vegetableShortCode: vegetable.shortCode,
              packageTypeShortCode: packageType.shortCode,
            }),
        );
        return;
      }
      const built = buildBuyerBillLine({
        lineId: editingLineId ?? undefined,
        farmerId: farmer.id,
        farmerShortCode: farmer.shortCode,
        farmerDisplayName: farmer.displayName,
        farmerRegistrationClassification: farmer.registrationClassification,
        vegetableId: vegetable.id,
        vegetableShortCode: vegetable.shortCode,
        vegetableDisplayName: vegetable.displayName,
        packageTypeId: packageType.id,
        packageTypeShortCode: packageType.shortCode,
        packageTypeDisplayName: packageType.displayName,
        quantityText,
        grossWeightText: grossText,
        unitPriceText: priceText,
        manRentText,
        deductionPerPackageHundredths: activeRule.deductionWeightHundredths,
        configuredRentPerPackageMinor: activeRule.rentPerPackageMinor,
      });
      if (!built.ok) {
        setError(built.message);
        return;
      }
      const nextLines = editingLineId
        ? lines.map((line) => (line.lineId === editingLineId ? built.line : line))
        : [...lines, built.line];
      const saved = await persistLines(nextLines);
      if (!saved) {
        return;
      }
      setLines(nextLines);
      setRecall({
        vegetableId: built.line.vegetableId,
        vegetableShortCode: built.line.vegetableShortCode,
        vegetableDisplayName: built.line.vegetableDisplayName,
        packageTypeId: built.line.packageTypeId,
        packageTypeShortCode: built.line.packageTypeShortCode,
        packageTypeDisplayName: built.line.packageTypeDisplayName,
        unitPriceText: formatMoneyMinor(built.line.unitPricePerKgMinor),
        farmerId: built.line.farmerId,
        farmerShortCode: built.line.farmerShortCode,
        farmerDisplayName: built.line.farmerDisplayName,
      });
      clearLineEntry(false);
      setSelectedLineId(built.line.lineId);
      setInfo("Line accepted. Draft saved.");
      prepareNextLineFarmerEntry(built.line.farmerShortCode);
      setError(null);
      void refreshAdrPreview(saved.id);
    } finally {
      enterGuard.current.end();
    }
  }

  async function refreshAdrPreview(id: string): Promise<void> {
    if (!window.polivoSalesBilling || !canEditDraft) {
      return;
    }
    const result = await window.polivoSalesBilling.previewDraft(id);
    if (result.ok) {
      setAdrPreview(result.data as SalePreviewResponse);
    }
  }

  async function resolveFinalization(idempotencyKey: string, currentSaleId: string): Promise<void> {
    if (!window.polivoSalesBilling) {
      return;
    }
    const lookup = await window.polivoSalesBilling.lookupFinalization(idempotencyKey);
    if (lookup.ok) {
      const data = lookup.data as FinalizeSaleResponse;
      await clearFinalizeInFlight();
      enterPostedMode(data.bill, printAfterFinalizeRef.current);
      return;
    }
    const draftStatus = await window.polivoSalesBilling.getDraft(currentSaleId);
    if (draftStatus.ok) {
      setViewMode("outcome_unknown");
      setError(
        "Still checking whether the bill was finalized. Closing this popup does not cancel a submitted finalization.",
      );
      return;
    }
    if (draftStatus.code === "NOT_FOUND" || /finaliz/i.test(draftStatus.message)) {
      const billLookup = await window.polivoSalesBilling.listTraderBills({ limit: 5 });
      if (billLookup.ok && !billLookup.stale) {
        const data = billLookup.data as { items: Array<{ saleId: string; id: string }> };
        const match = data.items.find((item) => item.saleId === currentSaleId);
        if (match) {
          const bill = await window.polivoSalesBilling.getTraderBill(match.id);
          if (bill.ok) {
            await clearFinalizeInFlight();
            enterPostedMode(bill.data as TraderBillRecordDto, printAfterFinalizeRef.current);
            return;
          }
        }
      }
    }
    setViewMode("outcome_unknown");
  }

  async function clearFinalizeInFlight(): Promise<void> {
    await window.polivoSalesBilling?.clearFinalizeRecovery();
    finalizeInFlightRef.current = false;
    finalizeKeyRef.current = null;
  }

  function enterPostedMode(
    bill: TraderBillRecordDto,
    shouldPrint: boolean,
    receiptPosted = false,
  ): void {
    setPostedBill(bill);
    setConfirmSummary(null);
    setAmountReceivedText("");
    setAdrPreview(null);
    setDirty(false);
    setEntryDirty(false);
    setViewMode("posted");
    const issued = receiptPosted
      ? `Issued buyer bill ${bill.billNumber}. Cash received today was recorded.`
      : `Issued buyer bill ${bill.billNumber}. No payment was posted.`;
    setInfo(issued);
    onDraftMutated();
    if (shouldPrint && canPrint) {
      printAfterFinalizeRef.current = false;
      setAutoPrintPending(true);
      setInfo(
        receiptPosted
          ? `Issued buyer bill ${bill.billNumber}. Cash received today was recorded. Print uses the committed document and does not re-finalize.`
          : `Issued buyer bill ${bill.billNumber}. Print uses the committed document and does not re-finalize.`,
      );
    }
  }

  async function beginFinalizeReview(intent: FinalizeIntent): Promise<void> {
    const gate = checkFinalizePreconditions({
      canFinalize: effectiveCanFinalize,
      hostAvailable,
      signedIn,
      saleId,
      revision,
      buyer,
      lines,
      entryDirty,
      busy,
    });
    if (!gate.ok) {
      setError(gate.message);
      return;
    }
    if (intent === "finish_and_print" && !canPrint) {
      setError("Missing documents.print capability for Finish + Print.");
      return;
    }
    if (dirty) {
      const saved = await saveDraft();
      if (!saved) {
        return;
      }
    }
    if (!saleId || !window.polivoSalesBilling || !buyer) {
      setError("Save the draft before finalizing.");
      return;
    }
    setBusy(true);
    setError(null);
    const previewResult = await window.polivoSalesBilling.previewDraft(saleId);
    setBusy(false);
    if (!previewResult.ok) {
      if (previewResult.conflict) {
        setConflict(previewResult.message);
        return;
      }
      setError(previewResult.message);
      return;
    }
    const preview = previewResult.data as SalePreviewResponse;
    setAdrPreview(preview);
    if (!preview.readyToFinalize || !preview.calculationFingerprint) {
      setError(
        preview.issues.map((issue) => issue.message).join(" ") ||
          "Authoritative preview is not ready to finalize.",
      );
      return;
    }
    const summary = buildFinalizeConfirmSummary({
      buyerShortCode: buyer.shortCode,
      buyerDisplayName: buyer.displayName,
      workingDate: preview.businessDate,
      draftReference: preview.draftReference ?? draftReferenceValue ?? saleId,
      lines,
      preview,
      packagingRentPreviewMinor: summarizeBuyerBillLines(lines).packagingRentMinor,
      buyer,
    });
    setConfirmSummary(summary);
    setAmountReceivedText("");
    setFinalizeIntent(intent);
    printAfterFinalizeRef.current = intent === "finish_and_print";
    setViewMode("confirm");
    setInfo("Confirm finalization. Leave Amount received today blank to finish unpaid.");
  }

  async function confirmFinalize(): Promise<void> {
    if (!enterGuard.current.begin({ repeat: false })) {
      return;
    }
    try {
      if (!effectiveCanFinalize || !window.polivoSalesBilling || !saleId || !confirmSummary) {
        return;
      }
      if (!confirmSummary.readyToFinalize || !confirmSummary.calculationFingerprint) {
        setError("Review is not ready. Return to the draft and refresh the calculation.");
        setViewMode("draft");
        return;
      }
      const amountReceived = resolveAmountReceivedToday(
        canReceive ? amountReceivedText : "",
        confirmSummary.finalTotalMinor,
      );
      if (!amountReceived.ok) {
        setError(amountReceived.message);
        return;
      }
      const receivedNowMinor = amountReceived.receivedNowMinor;
      if (finalizeInFlightRef.current && finalizeKeyRef.current) {
        setViewMode("pending");
        await resolveFinalization(finalizeKeyRef.current, saleId);
        return;
      }
      const key = finalizeKeyRef.current ?? newClientId("finalize");
      finalizeKeyRef.current = key;
      finalizeInFlightRef.current = true;
      const payload = {
        expectedRevision: confirmSummary.draftRevision,
        expectedCalculationFingerprint: confirmSummary.calculationFingerprint,
      };
      await window.polivoSalesBilling.setFinalizeRecovery({
        saleId,
        idempotencyKey: key,
        expectedRevision: payload.expectedRevision,
        expectedCalculationFingerprint: payload.expectedCalculationFingerprint,
        startedAt: new Date().toISOString(),
      });
      setViewMode("pending");
      setBusy(true);
      setError(null);
      try {
        const result = await window.polivoSalesBilling.finalizeDraft(saleId, payload, key);
        if (!result.ok) {
          const kind = classifyFinalizeFailure({
            conflict: result.conflict,
            code: result.code,
            message: result.message,
          });
          if (shouldResolveFinalizeOutcome(kind)) {
            setViewMode("outcome_unknown");
            setError("Checking whether the bill was finalized…");
            await resolveFinalization(key, saleId);
            return;
          }
          await clearFinalizeInFlight();
          setBusy(false);
          if (
            kind === "definite_conflict" &&
            /revision|modified by another/i.test(result.message)
          ) {
            setConflict(result.message);
            setViewMode("draft");
            return;
          }
          setError(result.message);
          setViewMode("confirm");
          return;
        }
        const data = result.data as FinalizeSaleResponse;
        await clearFinalizeInFlight();
        const shouldPrint = printAfterFinalizeRef.current;
        let bill = data.bill;
        if (receivedNowMinor > 0) {
          const receipt = await postCurrentBillCashReceipt({
            partyId: buyer?.id ?? bill.traderId,
            billId: bill.id,
            amountMinor: receivedNowMinor,
            businessDate: confirmSummary.workingDate,
            idempotencyKey: newClientId("receipt"),
          });
          if (!receipt.ok) {
            printAfterFinalizeRef.current = false;
            setBusy(false);
            enterPostedMode(bill, false);
            setError(
              `${receipt.message} The bill is posted. Print was not started. Use Receive payment on this bill.`,
            );
            return;
          }
          try {
            const refreshed = await window.polivoSalesBilling.getTraderBill(bill.id);
            if (refreshed.ok) {
              bill = refreshed.data as TraderBillRecordDto;
            }
          } catch {
            // The receipt posted. Keep the bill returned by finalization if the refresh fails.
          }
        }
        setBusy(false);
        enterPostedMode(bill, shouldPrint, receivedNowMinor > 0);
        if (receivedNowMinor > 0) {
          void refreshBuyerSettlementReads(bill);
        }
      } catch {
        setBusy(false);
        setViewMode("outcome_unknown");
        setError("Checking whether the bill was finalized…");
        await resolveFinalization(key, saleId);
      }
    } finally {
      enterGuard.current.end();
    }
  }

  function cancelConfirm(): void {
    if (viewMode === "pending" || viewMode === "outcome_unknown") {
      setInfo(
        "A submitted finalization is not cancelled by leaving confirmation. Resolve the outcome before starting another finalize.",
      );
      return;
    }
    setConfirmSummary(null);
    setAmountReceivedText("");
    setViewMode("draft");
    setInfo(null);
  }

  async function triggerAutoPrint(documentId: string): Promise<void> {
    if (!canPrint || !window.polivoPrint) {
      setAutoPrintPending(false);
      return;
    }
    setAutoPrintPending(false);
    const api = window.polivoPrint;
    await api.flushPendingOutcome();
    const configResult = await api.getConfig();
    if (!configResult.ok || !configResult.data) {
      setError("Bill finalized. Print config is unavailable — use Retry Print on the posted bill.");
      return;
    }
    const result = await api.print({
      documentKind: "buyer_bill",
      documentId,
      classification: "initial",
    });
    if (!result.ok) {
      setError(
        `Bill finalized. Printing failed: ${result.message}. Use Retry Print — do not re-finalize.`,
      );
      return;
    }
    setInfo("Bill finalized and print job submitted for the committed document.");
  }

  useEffect(() => {
    if (!autoPrintPending || !postedBill) {
      return;
    }
    void triggerAutoPrint(postedBill.id);
    // Fire once when Finish + Print lands on the posted bill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrintPending, postedBill?.id]);

  async function removeSelectedLine(): Promise<void> {
    if (!selectedLineId) {
      setError("Select a draft line to remove.");
      return;
    }
    const nextLines = lines.filter((line) => line.lineId !== selectedLineId);
    const saved = await persistLines(nextLines);
    if (!saved) {
      return;
    }
    setLines(nextLines);
    setSelectedLineId(null);
    setInfo("Line removed. Draft saved.");
  }

  async function discardDraft(): Promise<void> {
    if (!saleId || revision === null || !window.polivoSalesBilling) {
      clearLineEntry(false);
      setLines([]);
      setSaleId(null);
      setDraftReferenceValue(null);
      setRevision(null);
      setDiscardConfirm(false);
      setManRentText("");
      setDirty(false);
      setEntryDirty(false);
      onRequestClose();
      return;
    }
    setBusy(true);
    const result = await window.polivoSalesBilling.abandonDraft(
      saleId,
      { expectedRevision: revision },
      newClientId("abandon"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict) {
        setConflict(result.message);
        return;
      }
      setError(result.message);
      return;
    }
    setDiscardConfirm(false);
    onDraftMutated();
    onRequestClose();
  }

  async function reloadAuthoritative(): Promise<void> {
    if (!saleId || !window.polivoSalesBilling) {
      return;
    }
    setBusy(true);
    const result = await window.polivoSalesBilling.getDraft(saleId);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await applyLoadedDraft(result.data as SaleDraftRecordDto);
    setConflict(null);
    setInfo("Reloaded the authoritative draft. Review before saving again.");
  }

  function loadLineIntoEntry(line: BuyerBillAcceptedLine): void {
    setEditingLineId(line.lineId);
    setSelectedLineId(line.lineId);
    setFarmer({
      id: line.farmerId,
      shortCode: line.farmerShortCode,
      displayName: line.farmerDisplayName,
      isActive: true,
      revision: 1,
      contactNumber: null,
      locality: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...(line.farmerRegistrationClassification
        ? { registrationClassification: line.farmerRegistrationClassification }
        : {}),
    });
    setVegetable({
      id: line.vegetableId,
      shortCode: line.vegetableShortCode,
      displayName: line.vegetableDisplayName,
      active: true,
    });
    setPackageType({
      id: line.packageTypeId,
      shortCode: line.packageTypeShortCode,
      displayName: line.packageTypeDisplayName,
      active: true,
    });
    setGrossText(formatWeightMajor(line.grossWeightHundredths));
    setPriceText(formatMoneyMinor(line.unitPricePerKgMinor));
    setQuantityText(String(line.packageQuantity));
    setManRentText(line.manRentMinor > 0 ? formatMoneyMinor(line.manRentMinor) : "");
    setEntryDirty(true);
    setFocusTarget("gross");
  }

  type WorkingDraftLookup = "opened" | "none" | "unavailable";

  async function lookupWorkingDraft(
    traderId: string,
    date: string | null,
  ): Promise<WorkingDraftLookup> {
    if (!date || !window.polivoSalesBilling?.listDrafts || !window.polivoSalesBilling.getDraft) {
      return "none";
    }
    const listed = await window.polivoSalesBilling.listDrafts({
      traderId,
      businessDate: date,
      limit: 20,
    });
    if (!listed.ok) {
      setError(listed.message);
      return "unavailable";
    }
    const data = listed.data as { items?: OpenWorkingDraftCandidate[] };
    const picked = pickOpenWorkingDraft(data.items ?? [], date);
    if (!picked) {
      return "none";
    }
    const loaded = await window.polivoSalesBilling.getDraft(picked.id);
    if (!loaded.ok) {
      setError(loaded.message);
      return "unavailable";
    }
    await applyLoadedDraft(loaded.data as SaleDraftRecordDto);
    return "opened";
  }

  function resetToBuyerSelect(): void {
    setBuyer(null);
    setHistory([]);
    setLines([]);
    setSelectedLineId(null);
    setEditingLineId(null);
    setSaleId(null);
    setDraftReferenceValue(null);
    setRevision(null);
    setBusinessDate(context.workingDate);
    setManRentText("");
    setDirty(false);
    setEntryDirty(false);
    setRecall(emptyRecallMemory());
    setFarmer(null);
    setFarmerSeedQuery("");
    setVegetable(null);
    setPackageType(null);
    setGrossText("");
    setPriceText("");
    setQuantityText("1");
    setAdrPreview(null);
    setConflict(null);
    setError(null);
    setInfo(null);
    setFocusTarget("buyer");
  }

  async function shiftBuyer(): Promise<void> {
    if (!buyer || busy || !draftMutationsAllowed) {
      return;
    }
    const hadLines = lines.length > 0;
    clearLineEntry(false);
    if (hadLines) {
      const saved = await persistLines(lines);
      if (!saved) {
        return;
      }
    }
    resetToBuyerSelect();
    if (hadLines) {
      setInfo("Working bill saved. Select the next buyer.");
    }
  }

  async function commitBuyer(party: PartyRecord): Promise<void> {
    const date = businessDate ?? context.workingDate;
    if (date && window.polivoSalesBilling) {
      setBusy(true);
      const lookup = await lookupWorkingDraft(party.id, date);
      setBusy(false);
      if (lookup === "opened") {
        setInfo("Opened the working bill for this buyer.");
        setError(null);
        return;
      }
      if (lookup === "unavailable") {
        return;
      }
    }
    setBuyer(party);
    setDirty(true);
    setError(null);
    void loadHistory(party.id);
    setFocusTarget("farmer");
  }

  function commitFarmer(party: PartyRecord): void {
    setFarmer(party);
    markEntryDirty();
    setError(null);
    setFocusTarget("vegetable");
  }

  async function searchVegetables(query: string): Promise<ReferenceSearchResult> {
    if (!window.polivoVegetables) {
      return { ok: false, code: "UNAVAILABLE", message: "Vegetables bridge missing." };
    }
    const result = await window.polivoVegetables.list({
      q: query || undefined,
      active: "active",
      limit: 20,
    });
    if (!result.ok) {
      return { ok: false, code: "ERROR", message: result.message };
    }
    return {
      ok: true,
      items: result.data.items.map((item) => ({
        id: item.id,
        shortCode: item.shortCode,
        displayName: item.displayName,
        active: item.isActive,
      })),
    };
  }

  async function searchPackages(query: string): Promise<ReferenceSearchResult> {
    if (!vegetable) {
      return { ok: true, items: [] };
    }
    if (packageRulesLoadError) {
      return { ok: false, code: "ERROR", message: packageRulesLoadError };
    }
    if (!rulesReadyForVegetable) {
      return { ok: true, items: [] };
    }
    if (activeRulesForVegetable.length === 0) {
      return { ok: true, items: [] };
    }
    if (!window.polivoPackageTypes) {
      return { ok: false, code: "UNAVAILABLE", message: "Package types bridge missing." };
    }
    const result = await window.polivoPackageTypes.list({
      q: query || undefined,
      active: "active",
      limit: 50,
    });
    if (!result.ok) {
      return { ok: false, code: "ERROR", message: result.message };
    }
    const mapped = result.data.items.map((item) => ({
      id: item.id,
      shortCode: item.shortCode,
      displayName: item.displayName,
      active: item.isActive,
    }));
    return {
      ok: true,
      items: filterPackagesByActiveRules(mapped, packageRules).slice(0, 20),
    };
  }

  function handlePlusInVegetable(): void {
    if (!recall.vegetableId || !recall.vegetableShortCode || !recall.vegetableDisplayName) {
      setInfo("No previous vegetable to recall.");
      return;
    }
    setVegetable({
      id: recall.vegetableId,
      shortCode: recall.vegetableShortCode,
      displayName: recall.vegetableDisplayName,
      active: true,
    });
    if (recall.packageTypeId && recall.packageTypeShortCode && recall.packageTypeDisplayName) {
      setPackageType({
        id: recall.packageTypeId,
        shortCode: recall.packageTypeShortCode,
        displayName: recall.packageTypeDisplayName,
        active: true,
      });
    } else {
      setPackageType(null);
    }
    markEntryDirty();
    setInfo(null);
    setFocusTarget("gross");
  }

  function handlePlusInPrice(): void {
    if (!recall.unitPriceText) {
      setInfo("No previous price to recall.");
      return;
    }
    setPriceText(recall.unitPriceText);
    markEntryDirty();
    setInfo(null);
    setFocusTarget("quantity");
  }

  const summary = summarizeBuyerBillLines(lines);
  const draftReference = resolveDraftReferenceLabel({
    saleId,
    draftReference: draftReferenceValue,
  });
  const mutationsBlocked = !hostAvailable || !signedIn || !draftMutationsAllowed;
  const finishEnabled =
    effectiveCanFinalize &&
    hostAvailable &&
    signedIn &&
    !busy &&
    viewMode === "draft" &&
    saleId !== null &&
    lines.length > 0 &&
    !entryDirty;

  if (!hostAvailable) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Host unavailable</AlertTitle>
        <AlertDescription>
          Durable draft mutations are disabled until the stall service is reachable.
        </AlertDescription>
      </Alert>
    );
  }

  if (!signedIn) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Sign in required</AlertTitle>
        <AlertDescription>Sign in as Billing Staff or Owner to edit buyer drafts.</AlertDescription>
      </Alert>
    );
  }

  if (loading) {
    return <LoadingState label={context.billId ? "Loading posted bill…" : "Loading draft…"} />;
  }

  if (viewMode === "posted" && postedBill && correctionOpen) {
    return (
      <div className={POPUP_VIEW}>
        <CorrectionReversalPopup
          mode="buyer_correction"
          target={{
            kind: "sale",
            saleId: postedBill.saleId,
            billId: postedBill.id,
            billNumber: postedBill.billNumber,
            sourceRevision: 1,
            paymentStatus: postedBill.paymentStatus,
          }}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canCorrect={canCorrect}
          canCancel={canCancel}
          canReverse={false}
          staffKey={staffKey}
          onCompleted={() => {
            setCorrectionOpen(false);
            onDraftMutated();
          }}
          onRequestClose={() => setCorrectionOpen(false)}
        />
      </div>
    );
  }

  if (viewMode === "posted" && postedBill && returnsOpen) {
    return (
      <div className={POPUP_VIEW}>
        <ReturnsPopup
          entry={{
            returnMode: "buyer",
            saleId: postedBill.saleId,
            billId: postedBill.id,
            billNumber: postedBill.billNumber,
            partyId: postedBill.traderId,
          }}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          staffKey={staffKey}
          onRequestClose={() => setReturnsOpen(false)}
        />
      </div>
    );
  }

  if (viewMode === "posted" && postedBill && settlementMode) {
    return (
      <BillToBillAllocation
        mode={settlementMode}
        partyKind="trader"
        partyId={postedBill.traderId}
        partyShortCode={postedBill.traderShortCode}
        partyDisplayName={postedBill.traderDisplayName}
        isTemporaryParty={false}
        focusBillId={postedBill.id}
        paymentStatus={postedBill.paymentStatus}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        canReceive={canReceive}
        canPay={false}
        canCheque={false}
        canPrint={canPrint}
        staffKey={staffKey}
        onSettled={(payment) => void reloadPostedBillAfterSettlement(payment)}
        onRequestClose={() => setSettlementMode(null)}
        onUnsavedChange={onUnsavedChange}
      />
    );
  }

  if (viewMode === "posted" && postedBill) {
    const settledFromStatus = postedBillSettledMinor(postedBill);
    const outstandingFromStatus = postedBillOutstandingMinor(postedBill);
    const outstandingMinor =
      obligationRemainingMinor !== null ? obligationRemainingMinor : outstandingFromStatus;
    const settledMinor =
      outstandingMinor !== null
        ? postedBill.totalAmountMinor - outstandingMinor
        : settledFromStatus;
    const settlementDisabledReason = !canReceive
      ? "Missing payments.receive_trader (Decision 01 unresolved)."
      : postedBill.paymentStatus === "fully_paid"
        ? "Bill is fully paid."
        : null;
    return (
      <div className={POPUP_VIEW} aria-label="Posted buyer bill">
        <header className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <p className="type-label">Bill No</p>
            <p className="font-mono text-sm font-medium text-text-primary">
              {postedBill.billNumber}
            </p>
          </div>
          <div>
            <p className="type-label">Date</p>
            <p className="type-value">{postedBill.businessDate}</p>
          </div>
          <div>
            <p className="type-label">Buyer</p>
            <p className="type-value">
              {postedBill.traderShortCode} — {postedBill.traderDisplayName}
            </p>
          </div>
          <div>
            <p className="type-label">Financial status</p>
            <p className="type-value font-semibold">
              {settlementLabelFromPaymentStatus(postedBill.paymentStatus)}
            </p>
          </div>
        </header>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Posted bill notice</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {info ? (
          <Alert>
            <AlertTitle>Status</AlertTitle>
            <AlertDescription>{info}</AlertDescription>
          </Alert>
        ) : null}
        <TableContainer fill>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Farmer</TableHead>
                <TableHead>Vegetable</TableHead>
                <TableHead className="text-right">Net wt</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Buyer pays</TableHead>
                <TableHead className="text-right">Commission</TableHead>
                <TableHead className="text-right">Farmer entitlement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {postedBill.lines.map((line) => (
                <TableRow key={line.lineId}>
                  <TableCell>
                    {line.farmerShortCode} — {line.farmerDisplayName}
                  </TableCell>
                  <TableCell>
                    {line.vegetableCode} — {line.vegetableDisplayName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatWeightHundredths(line.netWeightHundredths)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.unitPricePerKgMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.traderPaysMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.commissionAmountMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.farmerReceivesBeforeDeductionsMinor)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <section
          className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-4"
          aria-label="Posted totals"
        >
          {(postedBill.packagingRentMinor ?? 0) > 0 ? (
            <div>
              <p className="type-label">Packaging rent (+)</p>
              <p className="type-figure">
                {formatDashboardMoney(postedBill.packagingRentMinor ?? 0)}
              </p>
            </div>
          ) : null}
          {(postedBill.manRentMinor ?? 0) > 0 ? (
            <div>
              <p className="type-label">Man rent (-)</p>
              <p className="type-figure">{formatDashboardMoney(postedBill.manRentMinor ?? 0)}</p>
            </div>
          ) : null}
          <div>
            <p className="type-label">Bill total</p>
            <p className="type-total">{formatDashboardMoney(postedBill.totalAmountMinor)}</p>
          </div>
          <div>
            <p className="type-label">Settled</p>
            <p className="type-value">
              {settledMinor === null ? "—" : formatDashboardMoney(settledMinor)}
            </p>
          </div>
          <div>
            <p className="type-label">Outstanding</p>
            <p className="type-total">
              {outstandingMinor === null ? "—" : formatDashboardMoney(outstandingMinor)}
            </p>
          </div>
          <div>
            <p className="type-label">Available credit</p>
            <p className="type-figure">{formatDashboardMoney(availableCreditMinor)}</p>
          </div>
        </section>
        {canPrint ? (
          <PrintActions documentKind="buyer_bill" documentId={postedBill.id} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Print controls require documents.print. Financial status is independent of print status.
          </p>
        )}
        {settlementDisabledReason ? (
          <p className="text-sm text-muted-foreground">{settlementDisabledReason}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
          <Button
            type="button"
            disabled={settlementDisabledReason !== null}
            onClick={() => setSettlementMode("buyer_receipt")}
          >
            Receive payment
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={settlementDisabledReason !== null || availableCreditMinor <= 0}
            onClick={() => setSettlementMode("buyer_credit_apply")}
          >
            Apply credit
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!canCorrect}
            title={canCorrect ? undefined : MISSING_CORRECT_CAPABILITY_MESSAGE}
            onClick={() => setCorrectionOpen(true)}
          >
            Correction
          </Button>
          <Button type="button" variant="outline" onClick={() => setReturnsOpen(true)}>
            Return
          </Button>
        </div>
      </div>
    );
  }

  if (viewMode === "confirm" || viewMode === "pending" || viewMode === "outcome_unknown") {
    const amountReceived = confirmSummary
      ? resolveAmountReceivedToday(
          canReceive ? amountReceivedText : "",
          confirmSummary.finalTotalMinor,
        )
      : null;
    const outstandingAfterMinor =
      amountReceived && amountReceived.ok
        ? amountReceived.outstandingAfterFinalizationMinor
        : (confirmSummary?.outstandingAfterFinalizationMinor ?? 0);
    return (
      <div className="space-y-4" aria-label="Buyer bill finalization confirmation">
        <header>
          <h3 className="type-section">
            {viewMode === "pending"
              ? "Finalization in progress"
              : viewMode === "outcome_unknown"
                ? "Finalization outcome unknown"
                : finalizeIntent === "finish_and_print"
                  ? "Confirm Finish + Print"
                  : "Confirm Finish"}
          </h3>
          <p className="text-sm text-muted-foreground">
            Authoritative ADR 0003 totals will be posted. Enter cash received today, or leave it
            blank to finish unpaid.
          </p>
        </header>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Finalization notice</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {info ? (
          <Alert>
            <AlertTitle>Status</AlertTitle>
            <AlertDescription>{info}</AlertDescription>
          </Alert>
        ) : null}
        {confirmSummary ? (
          <section className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-3">
            <div>
              <p className="type-label">Buyer</p>
              <p className="type-value">
                {confirmSummary.buyerShortCode} — {confirmSummary.buyerDisplayName}
              </p>
            </div>
            <div>
              <p className="type-label">Working date</p>
              <p className="type-value">{confirmSummary.workingDate}</p>
            </div>
            <div>
              <p className="type-label">Draft</p>
              <p className="font-mono text-xs font-medium text-text-primary">
                {confirmSummary.draftReference}
              </p>
            </div>
            <div>
              <p className="type-label">Lines</p>
              <p className="type-value">{confirmSummary.lineCount}</p>
            </div>
            <div>
              <p className="type-label">Billing weight</p>
              <p className="type-figure">
                {formatWeightHundredths(confirmSummary.totalBillingWeightHundredths)}
              </p>
            </div>
            <div>
              <p className="type-label">Vegetable subtotal</p>
              <p className="type-figure">
                {formatDashboardMoney(confirmSummary.vegetableSubtotalMinor)}
              </p>
            </div>
            <div>
              <p className="type-label">Package qty</p>
              <p className="type-value">{confirmSummary.packageQuantity}</p>
            </div>
            <div>
              <p className="type-label">Packaging rent (+)</p>
              <p className="type-figure">
                {formatDashboardMoney(confirmSummary.packagingRentPreviewMinor)}
              </p>
            </div>
            {confirmSummary.manRentMinor > 0 ? (
              <div>
                <p className="type-label">Man rent (-)</p>
                <p className="type-figure">{formatDashboardMoney(confirmSummary.manRentMinor)}</p>
              </div>
            ) : null}
            <div>
              <p className="type-label">Final total (ADR 0003)</p>
              <p className="type-total">{formatDashboardMoney(confirmSummary.finalTotalMinor)}</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${baseId}-received-today`}>Amount received today</Label>
              <Input
                id={`${baseId}-received-today`}
                inputMode="decimal"
                autoComplete="off"
                disabled={!canReceive || viewMode !== "confirm" || busy}
                value={amountReceivedText}
                placeholder="0"
                onChange={(event) => {
                  setAmountReceivedText(event.target.value);
                  setError(null);
                }}
              />
              {!canReceive ? (
                <p className="text-xs text-muted-foreground">
                  {MISSING_RECEIVE_CAPABILITY_MESSAGE}
                </p>
              ) : amountReceived && !amountReceived.ok ? (
                <p className="text-xs text-destructive">{amountReceived.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Blank or 0 finishes the bill unpaid.
                </p>
              )}
            </div>
            <div>
              <p className="type-label">Outstanding after finalization</p>
              <p className="type-figure">{formatDashboardMoney(outstandingAfterMinor)}</p>
            </div>
          </section>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={viewMode === "pending"}
            onClick={cancelConfirm}
          >
            Back to draft
          </Button>
          {viewMode === "outcome_unknown" && saleId && finalizeKeyRef.current ? (
            <Button
              type="button"
              onClick={() => void resolveFinalization(finalizeKeyRef.current!, saleId)}
            >
              Resolve outcome
            </Button>
          ) : (
            <Button
              type="button"
              disabled={
                viewMode === "pending" ||
                busy ||
                !confirmSummary?.readyToFinalize ||
                (amountReceived !== null && !amountReceived.ok)
              }
              onClick={() => void confirmFinalize()}
            >
              {finalizeIntent === "finish_and_print" ? "Confirm Finish + Print" : "Confirm Finish"}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={POPUP_VIEW} aria-label="Buyer bill draft">
      {isReturnedStockResale ? (
        <Alert>
          <AlertTitle>Returned-stock resale</AlertTitle>
          <AlertDescription>
            {RESALE_FINALIZE_BLOCKED_UI_MESSAGE}
            {context.returnLotId
              ? ` Lot ${context.returnLotId.slice(0, 8)}. Vegetable locked from the lot.`
              : ""}
            {context.resaleQuantityHundredths
              ? ` Qty ${formatReturnKg(context.resaleQuantityHundredths)}.`
              : ""}
            {context.resaleUnitPricePerKgMinor
              ? ` Price ${formatReturnMoney(context.resaleUnitPricePerKgMinor)}/kg.`
              : ""}{" "}
            Farmer entitlement remains zero. F10 may save a draft; Finish stays gated.
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Draft error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {conflict ? (
        <Alert variant="destructive">
          <AlertTitle>Stale draft</AlertTitle>
          <AlertDescription>{conflict}</AlertDescription>
          <div className="mt-2">
            <Button type="button" variant="outline" onClick={() => void reloadAuthoritative()}>
              Reload authoritative draft
            </Button>
          </div>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Status</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_14rem]`}>
        <div className={POPUP_COLUMN}>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <section className="min-w-0 flex-1 space-y-2" aria-label="Buyer selection">
              {buyer ? (
                <div className="rounded-md border border-accent-primary/30 bg-bg-selected px-3 py-2 text-sm">
                  Buyer: <strong>{buyer.shortCode}</strong> — {buyer.displayName}
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-2"
                    disabled={mutationsBlocked || lines.length > 0}
                    onClick={() => {
                      setBuyer(null);
                      setHistory([]);
                      setDirty(true);
                      setFocusTarget("buyer");
                    }}
                  >
                    Change
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-2"
                    disabled={mutationsBlocked || busy}
                    onClick={() => void shiftBuyer()}
                  >
                    Shift
                  </Button>
                </div>
              ) : canManageParties ? (
                <PartyIdentitySelector
                  kind="buyer"
                  client={identityClient("buyer")}
                  inputRef={buyerInputRef}
                  disabled={mutationsBlocked || !canCreate || busy}
                  registrationMode="popup"
                  onCommit={commitBuyer}
                  onCancelRegistration={() => {
                    setFocusTarget("farmer");
                    // Imperative focus: setFocusTarget is a no-op when already "farmer".
                    // Defer past Radix dialog focus restore on close.
                    window.setTimeout(() => {
                      farmerInputRef.current?.focus();
                    }, 0);
                  }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Party registration capability is required to select a buyer.
                </p>
              )}
            </section>
            <header
              className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 pt-1.5"
              aria-label="Draft details"
            >
              <p className="type-meta">
                Draft reference{" "}
                <span className="font-mono font-medium text-text-primary">{draftReference}</span>
              </p>
              <p className="type-meta">
                Working date{" "}
                <span className="font-medium text-text-primary tabular-nums">
                  {businessDate ?? "Pending"}
                </span>
              </p>
              <p className="type-meta">
                Revision{" "}
                <span className="font-medium text-text-primary tabular-nums">
                  {revision ?? "—"}
                </span>
              </p>
            </header>
          </div>

          <section
            className="space-y-2.5 rounded-lg border border-border p-3"
            aria-label="Line entry"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
              {farmer ? (
                <div className="rounded-md border border-accent-primary/30 bg-bg-selected px-3 py-2 text-sm">
                  Farmer: <strong>{farmer.shortCode}</strong> — {farmer.displayName}
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-2"
                    disabled={mutationsBlocked}
                    onClick={() => {
                      setFarmer(null);
                      markEntryDirty();
                      setFocusTarget("farmer");
                    }}
                  >
                    Change
                  </Button>
                </div>
              ) : canManageParties ? (
                <PartyIdentitySelector
                  key={`farmer-seed-${farmerSeedKey}`}
                  kind="farmer"
                  client={identityClient("farmer")}
                  disabled={mutationsBlocked}
                  registrationMode="popup"
                  inputRef={farmerInputRef}
                  initialQuery={farmerSeedQuery}
                  onCommit={commitFarmer}
                  onCancelRegistration={() => {
                    setFocusTarget("vegetable");
                    window.setTimeout(() => {
                      vegetableInputRef.current?.focus();
                    }, 0);
                  }}
                />
              ) : (
                <p className="text-sm">Farmer selection unavailable.</p>
              )}
              <ReferenceCombobox
                id={`${baseId}-vegetable`}
                label="Vegetable"
                value={vegetable}
                disabled={mutationsBlocked || !buyer}
                inputRef={vegetableInputRef}
                search={searchVegetables}
                onChange={(value) => {
                  setVegetable(value);
                  setPackageType(null);
                  markEntryDirty();
                }}
                onKeyDown={(event) => {
                  if (event.repeat) {
                    event.preventDefault();
                    return;
                  }
                  if (isPlusRecallKey(event.key)) {
                    event.preventDefault();
                    handlePlusInVegetable();
                  }
                }}
              />
              <ReferenceCombobox
                id={`${baseId}-package`}
                label="Package"
                value={packageType}
                disabled={mutationsBlocked || !vegetable}
                inputRef={packageInputRef}
                search={searchPackages}
                onChange={(value) => {
                  setPackageType(value);
                  markEntryDirty();
                  if (value) {
                    setFocusTarget("gross");
                    grossRef.current?.focus();
                  }
                }}
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  disabled={mutationsBlocked || busy}
                  onClick={() => void acceptLine()}
                >
                  {editingLineId ? "Update line" : "Add line"}
                </Button>
                {editingLineId ? (
                  <Button type="button" variant="outline" onClick={() => clearLineEntry(true)}>
                    Cancel edit
                  </Button>
                ) : null}
              </div>
            </div>
            {packageRulesLoadError ||
            packagesWithRulesLabel ||
            (vegetable && rulesReadyForVegetable && activeRulesForVegetable.length === 0) ||
            activeRule ? (
              <div className="space-y-0.5 text-xs text-muted-foreground">
                {packageRulesLoadError ? <p>{packageRulesLoadError}</p> : null}
                {packagesWithRulesLabel ? (
                  <p data-testid="packages-with-rules-hint">{packagesWithRulesLabel}</p>
                ) : vegetable && rulesReadyForVegetable && activeRulesForVegetable.length === 0 ? (
                  <p data-testid="packages-with-rules-hint">
                    {noPackagingRulesForVegetableMessage(vegetable.shortCode)}
                  </p>
                ) : null}
                {activeRule ? (
                  <p data-testid="configured-packaging-rule">
                    Deduction/package: {formatWeightMajor(activeRule.deductionWeightHundredths)} kg
                    {" · "}
                    Rent/package: {formatDashboardMoney(activeRule.rentPerPackageMinor)}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="grid grid-cols-4 items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-gross`}>Gross kg</Label>
                <Input
                  id={`${baseId}-gross`}
                  fieldSize="entry"
                  ref={grossRef}
                  value={grossText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    setGrossText(event.target.value);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      setFocusTarget("price");
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-price`}>Price / kg</Label>
                <Input
                  id={`${baseId}-price`}
                  fieldSize="entry"
                  ref={priceRef}
                  value={priceText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    setPriceText(event.target.value);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (isPlusRecallKey(event.key)) {
                      event.preventDefault();
                      handlePlusInPrice();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      setFocusTarget("quantity");
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-qty`}>Package qty</Label>
                <Input
                  id={`${baseId}-qty`}
                  fieldSize="entry"
                  ref={quantityRef}
                  value={quantityText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    setQuantityText(event.target.value);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      setFocusTarget("man_rent");
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-man-rent`}>Man rent (-)</Label>
                <Input
                  id={`${baseId}-man-rent`}
                  fieldSize="entry"
                  ref={manRentRef}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={manRentText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    setManRentText(event.target.value);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void acceptLine();
                    }
                  }}
                />
              </div>
            </div>
          </section>

          <section aria-label="Draft lines" className="flex min-h-32 flex-1 flex-col">
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Farmer</TableHead>
                    <TableHead>Vegetable</TableHead>
                    <TableHead>Pkg</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Rent</TableHead>
                    <TableHead className="text-right">Man rent</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <TableRow
                      key={line.lineId}
                      data-selected={selectedLineId === line.lineId}
                      className={selectedLineId === line.lineId ? "bg-bg-selected" : undefined}
                      onClick={() => setSelectedLineId(line.lineId)}
                      onDoubleClick={() => loadLineIntoEntry(line)}
                    >
                      <TableCell>{line.farmerShortCode}</TableCell>
                      <TableCell>{line.vegetableShortCode}</TableCell>
                      <TableCell>{line.packageTypeShortCode}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatWeightMajor(line.grossWeightHundredths)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatWeightMajor(line.netWeightHundredths)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatDashboardMoney(line.unitPricePerKgMinor)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {line.packageQuantity}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatDashboardMoney(line.totalPackagingRentMinor)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatDashboardMoney(line.manRentMinor)}
                      </TableCell>
                      <TableCell className="type-figure text-right">
                        {formatDashboardMoney(line.buyerLineTotalMinor)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {lines.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted-foreground">
                  No accepted draft lines yet.
                </p>
              ) : null}
            </TableContainer>
          </section>

          <section
            className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] items-end gap-3 rounded-lg border border-border bg-state-neutral-bg/60 px-3 py-2 text-sm"
            aria-label="Draft summary"
          >
            <div>
              <p className="type-label">Vegetable subtotal</p>
              <p className="type-figure">{formatDashboardMoney(summary.vegetableSubtotalMinor)}</p>
            </div>
            <div>
              <p className="type-label">Bags</p>
              <p className="type-value">{summary.packageCount}</p>
            </div>
            <div>
              <p className="type-label">Man rent (-)</p>
              <p className="type-figure">{formatDashboardMoney(summary.manRentMinor)}</p>
            </div>
            <div>
              <p className="type-label">Packaging rent (+)</p>
              <p className="type-figure">{formatDashboardMoney(summary.packagingRentMinor)}</p>
            </div>
            <div>
              <p className="type-label">Buyer total</p>
              <p className="type-total">{formatDashboardMoney(summary.netBuyerTotalMinor)}</p>
            </div>
            {adrPreview?.totalTraderPaysMinor != null ? (
              <div>
                <p className="type-label">ADR 0003 trader pays preview</p>
                <p className="type-total">
                  {formatDashboardMoney(adrPreview.totalTraderPaysMinor)}
                </p>
              </div>
            ) : null}
          </section>
        </div>

        <div className={POPUP_COLUMN}>
          <aside className="space-y-2" aria-label="Buyer bill actions">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!selectedLineId || mutationsBlocked || busy}
              onClick={() => void removeSelectedLine()}
            >
              Delete line
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={mutationsBlocked || busy}
              onClick={() => {
                if (selectedLineId) {
                  const line = lines.find((item) => item.lineId === selectedLineId);
                  if (line) {
                    loadLineIntoEntry(line);
                  }
                }
              }}
            >
              Edit line
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full"
              disabled={mutationsBlocked || busy}
              onClick={() => setDiscardConfirm(true)}
            >
              Discard draft
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={mutationsBlocked || busy}
              onClick={() => void saveDraft()}
            >
              Save draft
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={busy || loading || (mutationsBlocked && closeAction === "save_and_close")}
              onClick={() => void saveAndClose()}
            >
              Back / F10 save & close
            </Button>
            <Button
              type="button"
              className="w-full"
              disabled={!finishEnabled}
              onClick={() => void beginFinalizeReview("finish")}
            >
              Finish
            </Button>
            <Button
              type="button"
              className="w-full"
              disabled={!finishEnabled || !canPrint}
              onClick={() => void beginFinalizeReview("finish_and_print")}
            >
              Finish + Print
            </Button>
          </aside>
          <ScrollPanel framed={false} className="space-y-3 border-t border-border pt-3">
            <section className="space-y-2" aria-label="Buyer purchase history">
              <h3 className="type-card-title">Purchase history (read-only)</h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No prior trader bills loaded.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {history.map((bill) => (
                    <li
                      key={bill.id}
                      className="rounded-md border border-border px-2.5 py-1.5 tabular-nums"
                    >
                      {bill.billNumber} · {bill.businessDate} ·{" "}
                      {formatDashboardMoney(bill.totalAmountMinor)} · {bill.paymentStatus}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              className="space-y-2 rounded-md border border-dashed border-border p-3"
              aria-label="Bill to bill foundation"
            >
              <h3 className="type-card-title">Bill-to-Bill</h3>
              <p className="text-sm text-muted-foreground">
                Finalize first. Receipt, Bill-to-Bill allocation, and credit application open from
                the posted bill view (Layout A). Finalize posts Received Now = Rs.0; settle money in
                a separate recoverable operation.
              </p>
              <div className="flex flex-col gap-2">
                <Button type="button" disabled>
                  Allocate previous bills
                </Button>
                <Button type="button" disabled>
                  Receive payment
                </Button>
                <Button type="button" disabled>
                  Apply credit
                </Button>
              </div>
            </section>
          </ScrollPanel>
        </div>
      </div>

      {discardConfirm ? (
        <Alert variant="destructive">
          <AlertTitle>Discard entire draft?</AlertTitle>
          <AlertDescription>
            This removes the unposted draft from active results. No financial return is created.
          </AlertDescription>
          <div className="mt-2 flex gap-2">
            <Button type="button" variant="destructive" onClick={() => void discardDraft()}>
              Confirm discard
            </Button>
            <Button type="button" variant="outline" onClick={() => setDiscardConfirm(false)}>
              Cancel
            </Button>
          </div>
        </Alert>
      ) : null}
    </div>
  );
}
