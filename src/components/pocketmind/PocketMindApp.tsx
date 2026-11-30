import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Columns2,
  Cloud,
  Compass,
  Copy,
  ExternalLink,
  FileDown,
  FileCheck2,
  FilePlus2,
  FileText,
  Filter,
  Folder,
  FolderOpen,
  Laptop,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Maximize,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCw,
  Search,
  ScrollText,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Table2,
  Trash2,
  Upload,
  Users,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import {
  buildDemoDocument,
  DEFAULT_COMPLIANCE_ITEMS,
  DEMO_DOC_ID,
  DEMO_RFP_DOC_ID,
  DEMO_RFP_URL,
  restoreDemoDocument,
  type ComplianceMatrixItem,
} from "@/data/sampleTender";
import { buildLabel } from "@/lib/buildInfo";
import { DocumentQaPanel } from "@/components/pocketmind/DocumentQaPanel";
import { EvidenceComparisonPanel } from "@/components/pocketmind/EvidenceComparisonPanel";
import { GuidedTour, shouldAutoStartTour } from "@/components/pocketmind/GuidedTour";
import { GuidePointer } from "@/components/pocketmind/GuidePointer";
import { UploadDocumentModal } from "@/components/pocketmind/UploadDocumentModal";
import { AnalysisCompletenessWarning } from "@/components/pocketmind/AnalysisCompletenessWarning";
import { AnalysisChecksPanel } from "@/components/pocketmind/AnalysisChecksPanel";
import { SmartDiscoveryPanel } from "@/components/pocketmind/SmartDiscoveryPanel";
import { IntegrationsScreen } from "@/components/pocketmind/IntegrationsScreen";
import { LanguageSelector } from "@/components/pocketmind/LanguageSelector";
import { LocalWorkspaceLibrary } from "@/components/pocketmind/LocalWorkspaceLibrary";
import { ProjectsScreen } from "@/components/pocketmind/ProjectsScreen";
import {
  ProcessingMonitor,
  type MonitorEvent,
  type MonitorState,
} from "@/components/pocketmind/ProcessingMonitor";
import { useAnalysisRun } from "@/lib/analysisRunContext";
import { RiskScreen } from "@/components/pocketmind/RiskScreen";
import { SettingsScreen } from "@/components/pocketmind/SettingsScreen";
import { SourceDocumentViewer } from "@/components/pocketmind/SourceDocumentViewer";
import { complianceCsv, downloadText } from "@/lib/services/csv";
import {
  analysisProcessingSource,
  hasCloudResponse,
  processingSourceKeys,
  type InferenceSource,
} from "@/lib/services/inferenceSource";
import {
  assessmentKeys,
  categoryKey,
  complianceAssessment,
  evidenceVerification,
  evidenceVerificationKeys,
  humanReviewKeys,
  humanReviewStatus,
} from "@/lib/services/compliance";
import { useLocale, useT } from "@/lib/i18n";
import {
  extractDocxText,
  extractPdfText,
  extractXlsxText,
  formatBytes,
  getDocumentFormat,
  validateDocumentFile,
} from "@/lib/services/documentProcessing";
import {
  clearLocalWorkspace,
  deleteDocumentRecord,
  deleteEvidenceDocument,
  deleteProjectDocumentLink,
  deleteProjectRecord,
  loadLocalWorkspace,
  saveDocumentBundle,
  saveDocumentRecord,
  saveBidDecisionRecord,
  saveEvidenceDocument,
  saveLocalWorkspaceState,
  saveProjectDocumentLink,
  saveProjectRecord,
} from "@/lib/services/localWorkspace";
import {
  createProjectRecord,
  updateProjectRecord,
  type ProjectDraft,
} from "@/lib/services/projects";
import { riskReviewKey } from "@/lib/services/riskReview";
import {
  getUploadedDocumentActivities,
  summarizeWorkspaceBySource,
} from "@/lib/services/workspaceMetrics";
import { compareEvidenceToRequirement } from "@/lib/services/evidenceComparison";
import { isExternalOcrAvailable, runExternalOcr } from "@/lib/services/externalOcr";
import {
  getOnDeviceTimeoutStage,
  isFirebaseConfigured,
  isInvalidFirebaseAppCheckTokenError,
  isAppCheckThrottledError,
  ON_DEVICE_GENERATION_TIMEOUT_MS,
} from "@/lib/services/firebaseAi";
import { markUnpaginatedEvidenceUnverified } from "@/lib/services/ocrEvidence";
import {
  mergeOcrPageText,
  pagesAnalysedWithoutOcr,
  pagesNeedingExternalOcr,
} from "@/lib/services/ocrNormalize";
import { analyzeTender, withStageTimings } from "@/lib/services/tenderAnalysis";
import {
  defaultPreferences,
  loadPreferences,
  savePreferences,
  type PocketMindPreferences,
} from "@/lib/preferences";
import {
  loadEvidencePanelExpanded,
  loadSidebarExpanded,
  saveEvidencePanelExpanded,
  saveSidebarExpanded,
} from "@/lib/layoutPreferences";
import { useIsMobile } from "@/hooks/use-mobile";
import { LocalDate, useLocalDateFormatter } from "@/components/pocketmind/LocalDate";
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  forgetSessionProcessing,
  recallSessionProcessing,
  rememberSessionProcessing,
} from "@/lib/sessionProcessing";
import {
  CATEGORIES,
  type Analysis,
  type BidDecision,
  type DocumentRecord,
  type PageExtractionMethod,
  type StageTimings,
  type DocumentFormat,
  type DocumentTextSource,
  type EvidenceMatch,
  type Evidence,
  type RequirementEvidenceLink,
  type Review,
  type SupportingEvidenceDocument,
  type InferencePreference,
  type ProjectDocumentLink,
  type ProjectRecord,
  type WorkspaceActivity,
} from "@/lib/types";

type Screen =
  | "overview"
  | "library"
  | "analysis"
  | "compliance"
  | "processing"
  | "risks"
  | "settings"
  | "integrations"
  | "projects";

const SCREEN_PATHS: Record<Screen, string> = {
  overview: "/",
  library: "/documents",
  analysis: "/analysis",
  compliance: "/compliance",
  processing: "/processing",
  risks: "/risks",
  settings: "/settings",
  integrations: "/integrations",
  projects: "/projects",
};

function pathToScreen(pathname: string): Screen {
  if (pathname.startsWith("/analysis")) return "analysis";
  if (pathname.startsWith("/compliance")) return "compliance";
  if (pathname.startsWith("/processing")) return "processing";
  if (pathname.startsWith("/risks")) return "risks";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/integrations")) return "integrations";
  if (pathname.startsWith("/projects")) return "projects";
  if (pathname.startsWith("/documents")) return "library";
  return "overview";
}
type ProcessingChoice = "demo" | InferencePreference;
type ExternalOcrAvailability = "checking" | "enabled" | "disabled" | "error";
type FindingKind = "Requirement" | "Deadline" | "Specification" | "Risk" | "Missing information";

function extractionMethodsFor(
  source: DocumentTextSource,
  pageCount: number,
): PageExtractionMethod[] {
  const method: PageExtractionMethod =
    source === "llamaparse" ? "ocr" : source === "pdfjs" ? "pdfjs" : "browser";
  return Array.from({ length: pageCount }, () => method);
}

type Finding = {
  id: string;
  kind: FindingKind;
  title: string;
  description: string;
  page: number | null;
  sourceIndex: number | null;
  sourceLocation: string | null;
  excerpt: string | null;
  verified: boolean;
  confidence?: number;
  severity?: string;
  mandatory?: boolean;
};

function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "blue" | "green" | "amber" | "red" | "purple";
  children: ReactNode;
}) {
  return <span className={`pm-badge pm-badge--${tone}`}>{children}</span>;
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  detail: string;
  tone: "blue" | "purple" | "amber" | "green";
}) {
  return (
    <article className="pm-metric">
      <div className={`pm-metric-icon pm-metric-icon--${tone}`}>
        <Icon size={20} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="pm-metric-copy">
        <span className="pm-metric-value">{value}</span>
        <span className="pm-metric-label">{label}</span>
        <span className="pm-metric-detail">{detail}</span>
      </div>
    </article>
  );
}

export function findAnalysisItems(analysis: Analysis, t: TFn): Finding[] {
  const missingHints = new Map((analysis.missingEvidence ?? []).map((hint) => [hint.item, hint]));
  return [
    ...analysis.requirements.map((item) => ({
      id: item.id,
      kind: "Requirement" as const,
      title: item.description,
      description: `${item.category} · ${item.mandatory ? t("finding_mandatory") : t("finding_optional")}`,
      page: item.evidence.page,
      sourceIndex: item.evidence.sourceIndex ?? item.evidence.page,
      sourceLocation: item.evidence.sourceLocation ?? null,
      excerpt: item.evidence.excerpt,
      verified: item.evidence.verified,
      confidence: item.confidence,
      mandatory: item.mandatory,
    })),
    ...analysis.deadlines.map((item) => ({
      id: item.id,
      kind: "Deadline" as const,
      title: item.description,
      description: item.date ?? t("finding_date_not_specified"),
      page: item.evidence.page,
      sourceIndex: item.evidence.sourceIndex ?? item.evidence.page,
      sourceLocation: item.evidence.sourceLocation ?? null,
      excerpt: item.evidence.excerpt,
      verified: item.evidence.verified,
    })),
    ...analysis.specifications.map((item) => ({
      id: item.id,
      kind: "Specification" as const,
      title: item.item,
      description: [item.quantity, item.unit, item.details].filter(Boolean).join(" · "),
      page: item.evidence.page,
      sourceIndex: item.evidence.sourceIndex ?? item.evidence.page,
      sourceLocation: item.evidence.sourceLocation ?? null,
      excerpt: item.evidence.excerpt,
      verified: item.evidence.verified,
    })),
    ...analysis.risks.map((item) => ({
      id: item.id,
      kind: "Risk" as const,
      title: item.title,
      description: item.explanation,
      page: item.evidence.page,
      sourceIndex: item.evidence.sourceIndex ?? item.evidence.page,
      sourceLocation: item.evidence.sourceLocation ?? null,
      excerpt: item.evidence.excerpt,
      verified: item.evidence.verified,
      severity: item.severity,
    })),
    ...analysis.missing.map((item, index) => {
      const hint = missingHints.get(item);
      return {
        id: `missing-${index}`,
        kind: "Missing information" as const,
        title: item,
        description: hint
          ? t("finding_missing_possibly_answered", {
              location: hint.sourceLocation ?? (hint.page ? `Page ${hint.page}` : "—"),
            })
          : t("finding_missing_desc"),
        page: hint?.page ?? null,
        sourceIndex: hint?.page ?? null,
        sourceLocation: hint?.sourceLocation ?? null,
        excerpt: hint?.excerpt ?? null,
        verified: false,
      };
    }),
    ...analysis.inconsistencies.map((item, index) => ({
      id: `inconsistency-${index}`,
      kind: "Missing information" as const,
      title: t("finding_inconsistency_title"),
      description: item,
      page: null,
      sourceIndex: null,
      sourceLocation: null,
      excerpt: null,
      verified: false,
    })),
  ];
}

function modeSourceTone(
  source: Analysis["processingSource"] | undefined,
): "green" | "blue" | "amber" | "purple" | "neutral" {
  if (source === "on-device") return "green";
  if (source === "cloud") return "blue";
  if (source === "cloud-fallback") return "amber";
  if (source === "hybrid") return "purple";
  if (source === "demo") return "amber";
  return "neutral";
}

type TFn = ReturnType<typeof useT>;

function modeLabel(source: Analysis["processingSource"] | undefined, t: TFn): string {
  return source ? t(processingSourceKeys[source]) : t("mode_source_unknown");
}

function EvidenceStatus({ evidence }: { evidence: Evidence }) {
  const t = useT();
  return evidence.verified ? (
    <Badge tone="green">
      <Check size={12} /> {t("finding_source_verified")}
    </Badge>
  ) : (
    <Badge tone="amber">
      <AlertCircle size={12} /> {t("finding_verify_source")}
    </Badge>
  );
}

export function PocketMindApp({
  initialScreen = "overview",
  initialDocumentId = DEMO_DOC_ID,
}: {
  initialScreen?: Screen;
  initialDocumentId?: string;
} = {}) {
  const t = useT();
  const { locale, setLocale } = useLocale();
  const navigate = useNavigate();
  const {
    run: analysisRun,
    startRun: startAnalysisRun,
    appendEvent: appendRunEvent,
    setRunStatus: setAnalysisRunStatus,
  } = useAnalysisRun();
  const configuredDefaultMode = isFirebaseConfigured() ? "hybrid" : "local";
  const [preferences, setPreferences] = useState<PocketMindPreferences>(() =>
    defaultPreferences(configuredDefaultMode),
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [documents, setDocuments] = useState<DocumentRecord[]>(() => [buildDemoDocument()]);
  const [selectedDocumentId, setSelectedDocumentId] = useState(initialDocumentId);
  const location = useLocation();
  const screen = pathToScreen(location.pathname);
  // setScreen navigates to the corresponding route.
  // For "analysis", navigate to /analysis/$docId.
  // For "processing", pass ?doc= so the mounted instance knows which document to use.
  function setScreen(s: Screen) {
    if (s === "analysis") {
      void navigate({
        to: "/analysis/$docId",
        params: { docId: selectedDocumentIdRef.current },
      });
    } else if (s === "processing") {
      void navigate({
        to: "/processing",
        search: { doc: selectedDocumentIdRef.current },
      });
    } else {
      void navigate({ to: SCREEN_PATHS[s] });
    }
  }
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [readingAnalysisMode, setReadingAnalysisMode] = useState(false);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [questionDraftsByDocumentId, setQuestionDraftsByDocumentId] = useState<
    Record<string, string>
  >({});
  const [filesByDocumentId, setFilesByDocumentId] = useState<Record<string, File>>({});
  const [evidenceDocuments, setEvidenceDocuments] = useState<SupportingEvidenceDocument[]>([]);
  const [filesByEvidenceId, setFilesByEvidenceId] = useState<Record<string, File>>({});
  const [evidenceLinks, setEvidenceLinks] = useState<RequirementEvidenceLink[]>([]);
  const [evidenceMatches, setEvidenceMatches] = useState<EvidenceMatch[]>([]);
  const [activities, setActivities] = useState<WorkspaceActivity[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectDocumentLinks, setProjectDocumentLinks] = useState<ProjectDocumentLink[]>([]);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [preferencesError, setPreferencesError] = useState("");
  const [selectedEvidenceId, setSelectedEvidenceId] = useState("");
  const [evidenceCloudConsent, setEvidenceCloudConsent] = useState(false);
  const [isComparingEvidence, setIsComparingEvidence] = useState(false);
  const [isAddingEvidence, setIsAddingEvidence] = useState(false);
  const [evidenceComparisonProgress, setEvidenceComparisonProgress] = useState("");
  const [evidenceComparisonError, setEvidenceComparisonError] = useState("");
  // Each route mounts its own PocketMindApp. Restore the mode and cloud consent
  // given for this same document earlier in this page session (memory only,
  // never storage), so Processing -> Analysis does not silently drop consent.
  const [recalledProcessing] = useState(() => recallSessionProcessing(initialDocumentId));
  const [processingChoice, setProcessingChoice] = useState<ProcessingChoice>(
    recalledProcessing?.choice ?? configuredDefaultMode,
  );
  const [cloudConsent, setCloudConsent] = useState(recalledProcessing?.cloudConsent ?? false);
  const [externalOcrConsentDocumentId, setExternalOcrConsentDocumentId] = useState<string | null>(
    null,
  );
  const [scannedDocumentId, setScannedDocumentId] = useState<string | null>(null);
  const [externalOcrAvailability, setExternalOcrAvailability] =
    useState<ExternalOcrAvailability>("checking");
  const [scannedTextByDocumentId, setScannedTextByDocumentId] = useState<Record<string, string[]>>(
    {},
  );
  const [sparsePageNumbersByDocumentId, setSparsePageNumbersByDocumentId] = useState<
    Record<string, number[]>
  >({});
  const [documentTextSources, setDocumentTextSources] = useState<
    Record<string, DocumentTextSource>
  >({});
  const [documentPagination, setDocumentPagination] = useState<Record<string, boolean>>({});
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [bidDecisions, setBidDecisions] = useState<Record<string, BidDecision>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisAttempts, setAnalysisAttempts] = useState<
    Record<string, "running" | "failed" | "completed">
  >({});
  const [cloudResponseReceived, setCloudResponseReceived] = useState(false);
  const [progressDetail, setProgressDetail] = useState("");
  const [firebasePopoverOpen, setFirebasePopoverOpen] = useState(false);
  const [workspacePopoverOpen, setWorkspacePopoverOpen] = useState(false);
  const screenRef = useRef(screen);
  const selectedDocumentIdRef = useRef(selectedDocumentId);
  screenRef.current = screen;
  selectedDocumentIdRef.current = selectedDocumentId;

  useEffect(() => {
    // The router's scroll restoration is disabled, but the browser can still
    // restore a saved scroll position when revisiting an existing history
    // entry (for example /processing?doc=...). Keep route scroll under app
    // control so the navigation reset below wins consistently.
    window.history.scrollRestoration = "manual";
  }, []);

  useEffect(() => {
    // Wait for the new route's DOM and layout before resetting scroll. A task
    // timeout can run before the browser lays out the newly mounted screen.
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (typeof window.scrollTo === "function") window.scrollTo({ top: 0 });
      });
    });
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, [location.pathname, location.search]);
  // Legacy monitor state kept for ProcessingScreen prop compatibility
  const monitor: MonitorState | null = analysisRun
    ? {
        documentId: analysisRun.documentId,
        documentName: analysisRun.documentName,
        status:
          analysisRun.status === "cancelled"
            ? ("failed" as const)
            : (analysisRun.status as "running" | "waiting" | "failed" | "completed"),
        events: analysisRun.events,
        ...(analysisRun.result ? { result: analysisRun.result } : {}),
      }
    : null;
  const [errorMessage, setErrorMessage] = useState("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [activeExcerpt, setActiveExcerpt] = useState<string | null>(null);
  const [activeFinding, setActiveFinding] = useState("all");
  const [selectedRequirementId, setSelectedRequirementId] = useState<string | null>(null);
  const [tourActive, setTourActive] = useState(false);
  const [tourRequestedByUser, setTourRequestedByUser] = useState(false);
  const tourButtonRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = loadPreferences(configuredDefaultMode);
      setPreferences(stored);
      setProcessingChoice(recalledProcessing?.choice ?? stored.defaultProcessingMode);
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Browser preferences could not be loaded.";
      setPreferencesError(`Preferences could not be loaded. ${detail}`);
    }
    // recalledProcessing is fixed for the life of this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configuredDefaultMode]);

  // Remember consent only while it is given; every revocation (document or
  // mode switch, unticking, new preferences) goes through revokeCloudConsent.
  // A route that mounts without consent therefore never erases another
  // document's record.
  useEffect(() => {
    if (!cloudConsent) return;
    rememberSessionProcessing({
      documentId: selectedDocumentId,
      choice: processingChoice,
      cloudConsent: true,
    });
  }, [cloudConsent, processingChoice, selectedDocumentId]);

  function revokeCloudConsent() {
    setCloudConsent(false);
    forgetSessionProcessing();
  }

  useEffect(() => {
    const root = document.documentElement;
    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      setSystemPrefersDark(systemPreference.matches);
      const dark =
        preferences.theme === "dark" ||
        (preferences.theme === "system" && systemPreference.matches);
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };

    applyTheme();
    if (preferences.theme !== "system") return;
    systemPreference.addEventListener("change", applyTheme);
    return () => systemPreference.removeEventListener("change", applyTheme);
  }, [preferences.theme]);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        if (firebasePopoverOpen) setFirebasePopoverOpen(false);
        if (workspacePopoverOpen) setWorkspacePopoverOpen(false);
        if (searchInputRef.current && searchInputRef.current === document.activeElement && search) {
          setSearch("");
          searchInputRef.current.blur();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [firebasePopoverOpen, search, workspacePopoverOpen]);

  useEffect(() => {
    if (!firebasePopoverOpen && !workspacePopoverOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Element) {
        if (!event.target.closest(".pm-firebase-popover-anchor")) {
          setFirebasePopoverOpen(false);
        }
        if (!event.target.closest(".pm-workspace-menu-anchor")) {
          setWorkspacePopoverOpen(false);
        }
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [firebasePopoverOpen, workspacePopoverOpen]);

  useEffect(() => {
    try {
      setSidebarExpanded(loadSidebarExpanded());
    } catch {
      setSidebarExpanded(true);
    }
  }, []);

  function toggleSidebar() {
    setSidebarExpanded((expanded) => {
      const next = !expanded;
      try {
        saveSidebarExpanded(next);
      } catch {
        // Keep the choice for this session when browser storage is unavailable.
      }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    void loadLocalWorkspace()
      .then((workspace) => {
        if (!active) return;
        const demo = restoreDemoDocument(
          workspace.documents.find((document) => document.id === DEMO_DOC_ID),
        );
        const savedDocs = workspace.documents.filter((document) => document.id !== DEMO_DOC_ID);
        setDocuments([demo, ...savedDocs]);
        setFilesByDocumentId(workspace.filesByDocumentId);
        setEvidenceDocuments(workspace.evidenceDocuments);
        setFilesByEvidenceId(workspace.filesByEvidenceId);
        setReviews(workspace.reviews);
        setBidDecisions(workspace.bidDecisions ?? {});
        setEvidenceMatches(workspace.evidenceMatches);
        setEvidenceLinks(workspace.evidenceLinks);
        setActivities(workspace.activities);
        setProjects(workspace.projects);
        setProjectDocumentLinks(workspace.projectDocumentLinks);
      })
      .catch((error) => {
        if (!active) return;
        const detail =
          error instanceof Error ? error.message : "Local workspace could not be opened.";
        setWorkspaceError(`Local files could not be loaded. ${detail}`);
      })
      .finally(() => {
        if (active) setWorkspaceReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!workspaceReady || workspaceError) return;
    void Promise.all(
      documents
        .filter((document) => document.source === "upload")
        .map((document) => saveDocumentRecord(document)),
    ).catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : "Local document storage failed.";
      setWorkspaceError(`Changes could not be saved to this browser. ${detail}`);
    });
  }, [documents, workspaceError, workspaceReady]);

  useEffect(() => {
    if (!workspaceReady || workspaceError) return;
    void saveLocalWorkspaceState({
      reviews,
      bidDecisions,
      evidenceLinks,
      evidenceMatches,
      activities,
    }).catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : "Local workspace storage failed.";
      setWorkspaceError(`Review changes could not be saved to this browser. ${detail}`);
    });
  }, [
    activities,
    bidDecisions,
    evidenceLinks,
    evidenceMatches,
    reviews,
    workspaceError,
    workspaceReady,
  ]);

  useEffect(() => {
    if (tourActive && !tourRequestedByUser) {
      setTourActive(false);
    }
  }, [tourActive, tourRequestedByUser]);

  useEffect(() => {
    if (!workspaceReady || import.meta.env.MODE === "test") return;
    if (!shouldAutoStartTour(window.location.pathname)) return;
    setTourRequestedByUser(true);
    setTourActive(true);
  }, [workspaceReady]);

  // Before the workspace loads, documents only contains the demo record.
  // Do not fall back to documents[0] (Riverside) while IndexedDB is still
  // loading — that would silently replace a real upload with the demo.
  // After workspaceReady: fall back to documents[0] ONLY when the demo is
  // explicitly selected. Any other ID (upload-*, demo-rfp-sample, etc.) must
  // resolve to the exact document or return undefined — never substitute
  // another document's analysis silently.
  const selectedDocument =
    documents.find((document) => document.id === selectedDocumentId) ??
    (workspaceReady && selectedDocumentId === DEMO_DOC_ID ? documents[0] : undefined);
  const file = filesByDocumentId[selectedDocumentId] ?? null;

  // Guided action pointer: highlight the next button in the document flow.
  // The choose-file target is handled inside UploadDocumentModal (it must be
  // rendered in the dialog's top layer).
  const headingButtonVisible =
    screen !== "processing" &&
    screen !== "settings" &&
    screen !== "integrations" &&
    screen !== "projects";
  const guideTarget = tourActive
    ? null
    : uploadModalOpen
      ? null
      : screen === "processing"
        ? selectedDocument &&
          !isAnalyzing &&
          !selectedDocument.analysis &&
          (file || processingChoice === "demo")
          ? "[data-guide='confirm-processing']"
          : null
        : headingButtonVisible
          ? "[data-guide='add-document']"
          : null;

  function startMonitor(document: DocumentRecord) {
    startAnalysisRun(document.id, document.name);
  }

  function appendMonitor(documentId: string, event: MonitorEvent) {
    appendRunEvent(documentId, event);
  }

  function setMonitorStatus(
    documentId: string,
    status: MonitorState["status"],
    result?: Analysis,
    errorMessage?: string,
  ) {
    setAnalysisRunStatus(documentId, status, result, errorMessage);
  }
  const analysis = selectedDocument?.analysis;
  const isDarkTheme =
    preferences.theme === "dark" || (preferences.theme === "system" && systemPrefersDark);
  const firebaseConfigured = isFirebaseConfigured();
  const firebaseStatusLabel = !firebaseConfigured
    ? t("firebase_not_configured")
    : cloudResponseReceived
      ? t("firebase_cloud_response_received")
      : t("firebase_configured");
  const firebaseStatusTone = !firebaseConfigured
    ? "amber"
    : cloudResponseReceived
      ? "green"
      : "neutral";
  const allFindings = useMemo(
    () => (analysis ? findAnalysisItems(analysis, t) : []),
    [analysis, t],
  );
  const visibleFindings = allFindings.filter((finding) => {
    const matchesTab =
      activeFinding === "all" || finding.kind.toLowerCase().startsWith(activeFinding);
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [finding.title, finding.description, finding.excerpt ?? ""].some((value) =>
        value.toLowerCase().includes(query),
      );
    return matchesTab && matchesSearch;
  });
  const workspaceSearch = search.trim().toLocaleLowerCase();
  const matchingSearchDocuments = workspaceSearch
    ? documents.filter((document) =>
        [document.name, document.project ?? "", ...document.pages].some((value) =>
          value.toLocaleLowerCase().includes(workspaceSearch),
        ),
      )
    : [];
  const matchingSearchProjects = workspaceSearch
    ? projects.filter((project) =>
        [project.name, project.description].some((value) =>
          value.toLocaleLowerCase().includes(workspaceSearch),
        ),
      )
    : [];
  const matchingSearchRisks = workspaceSearch
    ? documents.flatMap((document) =>
        (document.analysis?.risks ?? [])
          .filter((risk) =>
            [document.name, risk.title, risk.explanation, risk.evidence.excerpt ?? ""].some(
              (value) => value.toLocaleLowerCase().includes(workspaceSearch),
            ),
          )
          .map((risk) => ({ documentId: document.id, documentName: document.name, risk })),
      )
    : [];
  const matchingSearchRequirements = workspaceSearch
    ? documents.flatMap((document) =>
        (document.analysis?.requirements ?? [])
          .filter((requirement) =>
            [
              document.name,
              requirement.description,
              requirement.category,
              requirement.evidence.excerpt ?? "",
            ].some((value) => value.toLocaleLowerCase().includes(workspaceSearch)),
          )
          .map((requirement) => ({
            documentId: document.id,
            documentName: document.name,
            requirement,
          })),
      )
    : [];
  const workspaceSearchHasResults = Boolean(
    matchingSearchDocuments.length ||
    matchingSearchProjects.length ||
    matchingSearchRisks.length ||
    matchingSearchRequirements.length,
  );
  const requirements = analysis?.requirements ?? [];
  const selectedRequirement =
    requirements.find((requirement) => requirement.id === selectedRequirementId) ?? requirements[0];
  const currentPageText = selectedDocument?.pages[activePage - 1] ?? "";
  const documentFormat = selectedDocument?.format ?? "pdf";
  const sourceLocations =
    selectedDocument?.sourceLocations ??
    selectedDocument?.pages.map((_, index) =>
      documentFormat === "pdf" ? `Page ${index + 1}` : `Source segment ${index + 1}`,
    ) ??
    [];
  const currentSourceLocation = sourceLocations[activePage - 1] ?? `Source segment ${activePage}`;
  const screenTitles: Record<Screen, { title: string; subtitle: string }> = {
    overview: { title: t("screen_overview_title"), subtitle: t("screen_overview_subtitle") },
    library: { title: t("screen_library_title"), subtitle: t("screen_library_subtitle") },
    analysis: { title: t("screen_analysis_title"), subtitle: t("screen_analysis_subtitle") },
    compliance: { title: t("screen_compliance_title"), subtitle: t("screen_compliance_subtitle") },
    processing: { title: t("screen_processing_title"), subtitle: t("screen_processing_subtitle") },
    risks: { title: t("screen_risks_title"), subtitle: t("screen_risks_subtitle") },
    settings: {
      title: t("screen_settings_title"),
      subtitle: t("screen_settings_subtitle"),
    },
    integrations: {
      title: t("screen_integrations_title"),
      subtitle: t("screen_integrations_subtitle"),
    },
    projects: {
      title: t("screen_projects_title"),
      subtitle: t("screen_projects_subtitle"),
    },
  };
  const currentScreenCopy = screenTitles[screen];
  const navigation = [
    { id: "overview" as Screen, label: t("nav_dashboard"), icon: LayoutDashboard },
    { id: "library" as Screen, label: t("nav_library"), icon: FolderOpen },
    { id: "analysis" as Screen, label: t("nav_analysis"), icon: FileText },
    { id: "compliance" as Screen, label: t("nav_compliance"), icon: Table2 },
    { id: "processing" as Screen, label: t("nav_processing"), icon: ShieldCheck },
  ];

  function recordActivity(
    type: WorkspaceActivity["type"],
    documentId: string,
    relatedDocumentId?: string,
    requirementId?: string,
  ) {
    const activity: WorkspaceActivity = {
      id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      documentId,
      at: new Date().toISOString(),
      ...(relatedDocumentId ? { relatedDocumentId } : {}),
      ...(requirementId ? { requirementId } : {}),
    };
    setActivities((current) => [activity, ...current].slice(0, 200));
  }

  function recordInferenceResponse(source: InferenceSource) {
    setCloudResponseReceived((previous) => hasCloudResponse(previous, source));
  }

  async function addDocument(selectedFile: File | undefined) {
    if (!selectedFile) return false;
    if (!workspaceReady || workspaceError) {
      setErrorMessage(
        workspaceError || "Local workspace storage is still loading. Try again shortly.",
      );
      return false;
    }
    const validationError = validateDocumentFile(selectedFile);
    if (validationError) {
      setErrorMessage(t(`file_error_${validationError}`));
      return false;
    }

    const format = getDocumentFormat(selectedFile.name);
    if (!format) {
      setErrorMessage(t("file_error_invalid_format"));
      return false;
    }
    const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newDocument: DocumentRecord = {
      id,
      name: selectedFile.name,
      size: selectedFile.size,
      source: "upload",
      format,
      pages: [],
      sourceLocations: [],
      addedAt: new Date().toISOString(),
    };
    try {
      await saveDocumentBundle(newDocument, selectedFile);
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "The file could not be saved locally.";
      setErrorMessage(`The document was not added to the workspace. ${detail}`);
      return false;
    }
    setDocuments((current) => [newDocument, ...current.filter((document) => document.id !== id)]);
    setSelectedDocumentId(id);
    selectedDocumentIdRef.current = id;
    setFilesByDocumentId((current) => ({ ...current, [id]: selectedFile }));
    setSelectedRequirementId(null);
    setSelectedEvidenceId("");
    setEvidenceCloudConsent(false);
    setActivePage(1);
    setActiveExcerpt(null);
    setProcessingChoice(preferences.defaultProcessingMode);
    revokeCloudConsent();
    setExternalOcrConsentDocumentId(null);
    setScannedDocumentId(null);
    setExternalOcrAvailability("checking");
    setErrorMessage("");
    setScreen("processing");
    recordActivity("document-added", id);
    return true;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void addDocument(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  }

  // The modal stays open until the file is accepted; validation and save
  // failures set errorMessage, which the modal displays inline.
  function handleUploadModalFile(file: File) {
    void addDocument(file).then((accepted) => {
      if (accepted) setUploadModalOpen(false);
    });
  }

  async function addDocumentFromUrl(url: string, docId: string, fileName: string) {
    // Look up by the stable logical key (docId) OR by filename — the actual
    // persisted document uses a resolvedId (upload-<timestamp>-<random>), so
    // we match by name when the logical key is absent.
    const existing =
      documents.find((d) => d.id === docId) ??
      documents.find((d) => d.source === "upload" && d.name === fileName);
    if (existing) {
      // Already loaded — always go to Processing so the user can see the saved
      // result provenance and choose to run a fresh analysis if they want.
      setSelectedDocumentId(existing.id);
      selectedDocumentIdRef.current = existing.id;
      revokeCloudConsent();
      setEvidenceCloudConsent(false);
      setSelectedRequirementId(null);
      setActiveExcerpt(null);
      setActivePage(1);
      setScreen("processing");
      // Also reset scroll when the processing location is already current and
      // its pathname/search dependencies therefore do not trigger the effect.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (typeof window.scrollTo === "function") window.scrollTo({ top: 0 });
        });
      });
      return;
    }
    if (!workspaceReady || workspaceError) {
      setErrorMessage(
        workspaceError || "Local workspace storage is still loading. Try again shortly.",
      );
      return;
    }
    setErrorMessage("");
    // Use a unique upload ID so findings from real analyses never carry the demo prefix
    const resolvedId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let blob: Blob;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      blob = await response.blob();
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Network error.";
      setErrorMessage(`The sample document could not be loaded. ${detail}`);
      return;
    }
    const file = new File([blob], fileName, { type: "application/pdf" });
    const newDocument: DocumentRecord = {
      id: resolvedId,
      name: fileName,
      size: blob.size,
      source: "upload",
      format: "pdf",
      pages: [],
      sourceLocations: [],
      addedAt: new Date().toISOString(),
    };
    try {
      await saveDocumentBundle(newDocument, file);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Storage error.";
      setErrorMessage(`The sample document could not be saved locally. ${detail}`);
      return;
    }
    setDocuments((current) => [newDocument, ...current.filter((d) => d.id !== resolvedId)]);
    setSelectedDocumentId(resolvedId);
    selectedDocumentIdRef.current = resolvedId;
    setFilesByDocumentId((current) => ({ ...current, [resolvedId]: file }));
    setSelectedRequirementId(null);
    setSelectedEvidenceId("");
    setEvidenceCloudConsent(false);
    setActivePage(1);
    setActiveExcerpt(null);
    setProcessingChoice(preferences.defaultProcessingMode);
    revokeCloudConsent();
    setExternalOcrConsentDocumentId(null);
    setScannedDocumentId(null);
    setExternalOcrAvailability("checking");
    setScreen("processing");
    recordActivity("document-added", resolvedId);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void addDocument(event.dataTransfer.files[0]);
  }

  async function extractLocalDocument(
    fileToExtract: File,
    format: DocumentFormat,
    documentId?: string,
  ) {
    if (documentId) appendMonitor(documentId, { type: "text-started" });
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);
    if (format === "pdf") {
      const pages = await extractPdfText(fileToExtract, (completed, total) => {
        setProgressDetail(`Extracting text from page ${completed} of ${total}`);
        if (documentId) appendMonitor(documentId, { type: "text-page", completed, total });
      });
      if (documentId) appendMonitor(documentId, { type: "text-completed" });
      return {
        pages,
        sourceLocations: pages.map((_, index) => `Page ${index + 1}`),
        textSource: "pdfjs" as const,
        paginationVerified: true,
        durationMs: elapsed(),
      };
    }
    setProgressDetail(
      format === "docx"
        ? "Extracting DOCX text in this browser"
        : "Extracting XLSX text in this browser",
    );
    const extracted =
      format === "docx"
        ? await extractDocxText(fileToExtract)
        : await extractXlsxText(fileToExtract);
    if (documentId) appendMonitor(documentId, { type: "text-completed" });
    return {
      ...extracted,
      textSource: "browser" as const,
      paginationVerified: false,
      durationMs: elapsed(),
    };
  }

  async function extractTextOnly() {
    if (!selectedDocument || selectedDocument.source !== "upload") {
      setErrorMessage("Choose an uploaded document before extracting text.");
      return;
    }
    if (
      selectedDocument.pages.some((page) => page.trim()) &&
      selectedDocument.sourceLocations?.length
    ) {
      setScreen("analysis");
      return;
    }
    if (!file) {
      setErrorMessage("The selected file is no longer available in this browser.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage("");
    startMonitor(selectedDocument);
    try {
      const extracted = await extractLocalDocument(
        file,
        selectedDocument.format ?? "pdf",
        selectedDocument.id,
      );
      const updatedDocument: DocumentRecord = {
        ...selectedDocument,
        pages: extracted.pages,
        sourceLocations: extracted.sourceLocations,
        pageExtractionMethods: extractionMethodsFor(extracted.textSource, extracted.pages.length),
        textSource: extracted.textSource,
        paginationVerified: extracted.paginationVerified,
      };
      await saveDocumentRecord(updatedDocument);
      setDocuments((current) =>
        current.map((document) =>
          document.id === selectedDocument.id ? updatedDocument : document,
        ),
      );
      setDocumentTextSources((current) => ({
        ...current,
        [selectedDocument.id]: extracted.textSource,
      }));
      setDocumentPagination((current) => ({
        ...current,
        [selectedDocument.id]: extracted.paginationVerified,
      }));
      setActivePage(1);

      const sparsePageNumbers =
        (selectedDocument.format ?? getDocumentFormat(selectedDocument.name)) === "pdf"
          ? pagesNeedingExternalOcr(extracted.pages)
          : [];
      if (sparsePageNumbers.length > 0) {
        setScannedDocumentId(selectedDocument.id);
        setSparsePageNumbersByDocumentId((current) => ({
          ...current,
          [selectedDocument.id]: sparsePageNumbers,
        }));
        setScannedTextByDocumentId((current) => ({
          ...current,
          [selectedDocument.id]: extracted.pages,
        }));
        setExternalOcrConsentDocumentId(null);
        appendMonitor(selectedDocument.id, { type: "ocr-waiting" });
        setMonitorStatus(selectedDocument.id, "waiting");
        void checkExternalOcrStatus();
        return;
      }

      setScreen("analysis");
    } catch (error) {
      setMonitorStatus(selectedDocument.id, "failed");
      const detail = error instanceof Error ? error.message : "An unexpected error occurred.";
      setErrorMessage(`Text extraction could not be completed. ${detail}`);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function openDemo() {
    setSelectedDocumentId(DEMO_DOC_ID);
    revokeCloudConsent();
    setEvidenceCloudConsent(false);
    setErrorMessage("");
    setScreen("analysis");
  }

  function requestOcrForIncompletePages() {
    if (
      !selectedDocument ||
      (selectedDocument.format ?? getDocumentFormat(selectedDocument.name)) !== "pdf"
    ) {
      return;
    }
    const affectedPages = pagesAnalysedWithoutOcr(
      selectedDocument.pages,
      selectedDocument.pageExtractionMethods,
    );
    if (affectedPages.length === 0) return;

    setScannedDocumentId(selectedDocument.id);
    setSparsePageNumbersByDocumentId((current) => ({
      ...current,
      [selectedDocument.id]: affectedPages,
    }));
    setScannedTextByDocumentId((current) => ({
      ...current,
      [selectedDocument.id]: selectedDocument.pages,
    }));
    setExternalOcrConsentDocumentId(null);
    void checkExternalOcrStatus();
    setScreen("processing");
  }

  function updateReview(id: string, patch: Partial<Review>) {
    const previous = reviews[id];
    setReviews((current) => ({
      ...current,
      [id]: { status: "pending", notes: "", ...current[id], ...patch },
    }));
    if (
      patch.humanReview &&
      patch.humanReview !== humanReviewStatus(previous) &&
      selectedDocument
    ) {
      recordActivity("review-updated", selectedDocument.id, undefined, id);
    }
  }

  async function addEvidenceFile(evidenceFile: File) {
    if (!selectedDocument || selectedDocument.source !== "upload" || !selectedDocument.analysis) {
      setEvidenceComparisonError("Analyze an uploaded tender before adding bidder evidence.");
      return;
    }
    const validationError = validateDocumentFile(evidenceFile);
    if (validationError) {
      setEvidenceComparisonError(t(`file_error_${validationError}`));
      return;
    }
    const format = getDocumentFormat(evidenceFile.name);
    if (!format) {
      setEvidenceComparisonError(t("file_error_invalid_format"));
      return;
    }

    setIsAddingEvidence(true);
    setEvidenceComparisonError("");
    try {
      const extracted = await extractLocalDocument(evidenceFile, format);
      const evidenceId = `evidence-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const evidenceDocument: SupportingEvidenceDocument = {
        id: evidenceId,
        tenderDocumentId: selectedDocument.id,
        name: evidenceFile.name,
        size: evidenceFile.size,
        format,
        pages: extracted.pages,
        sourceLocations: extracted.sourceLocations,
        addedAt: new Date().toISOString(),
      };
      await saveEvidenceDocument(evidenceDocument, evidenceFile);
      setEvidenceDocuments((current) => [evidenceDocument, ...current]);
      setFilesByEvidenceId((current) => ({ ...current, [evidenceId]: evidenceFile }));
      setSelectedEvidenceId(evidenceId);
      setEvidenceCloudConsent(false);
      recordActivity("evidence-added", selectedDocument.id, evidenceId);
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "The evidence file could not be saved.";
      setEvidenceComparisonError(`Evidence was not added to the local workspace. ${detail}`);
    } finally {
      setIsAddingEvidence(false);
    }
  }

  function linkEvidence(requirementId: string, evidenceDocumentId: string) {
    if (!selectedDocument || !selectedDocument.analysis) return;
    setEvidenceLinks((current) => {
      const alreadyLinked = current.some(
        (link) =>
          link.tenderDocumentId === selectedDocument.id &&
          link.requirementId === requirementId &&
          link.evidenceDocumentId === evidenceDocumentId,
      );
      if (alreadyLinked) return current;
      return [
        ...current,
        {
          id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          tenderDocumentId: selectedDocument.id,
          requirementId,
          evidenceDocumentId,
          createdAt: new Date().toISOString(),
        },
      ];
    });
    recordActivity("evidence-linked", selectedDocument.id, evidenceDocumentId, requirementId);
  }

  function unlinkEvidence(linkId: string) {
    setEvidenceLinks((current) => current.filter((link) => link.id !== linkId));
  }

  async function compareEvidence(requirementId: string, evidenceDocumentId: string) {
    if (!selectedDocument?.analysis || selectedDocument.source !== "upload") {
      setEvidenceComparisonError("Analyze an uploaded tender before comparing bidder evidence.");
      return;
    }
    if (!processingChoice || processingChoice === "demo") {
      setEvidenceComparisonError("Choose on-device, cloud, or hybrid processing before comparing.");
      return;
    }
    if ((processingChoice === "cloud" || processingChoice === "hybrid") && !evidenceCloudConsent) {
      setEvidenceComparisonError(
        "Allow cloud processing for this evidence file before continuing.",
      );
      return;
    }
    const requirement = selectedDocument.analysis.requirements.find(
      (item) => item.id === requirementId,
    );
    const evidenceDocument = evidenceDocuments.find(
      (item) => item.id === evidenceDocumentId && item.tenderDocumentId === selectedDocument.id,
    );
    if (!requirement || !evidenceDocument) {
      setEvidenceComparisonError(
        "The selected requirement or evidence file is no longer available.",
      );
      return;
    }
    if (!filesByEvidenceId[evidenceDocument.id]) {
      setEvidenceComparisonError(
        "The selected evidence file is no longer available in this browser.",
      );
      return;
    }

    setIsComparingEvidence(true);
    setEvidenceComparisonError("");
    setEvidenceComparisonProgress("Preparing local evidence text");
    setEvidenceCloudConsent(false);
    try {
      const result = await compareEvidenceToRequirement(requirement, evidenceDocument.pages, {
        format: evidenceDocument.format,
        sourceLocations: evidenceDocument.sourceLocations,
        preference: processingChoice,
        onInference: recordInferenceResponse,
        onProgress: setEvidenceComparisonProgress,
      });
      const match: EvidenceMatch = {
        id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tenderDocumentId: selectedDocument.id,
        requirementId,
        evidenceDocumentId,
        ...result,
        generatedAt: new Date().toISOString(),
      };
      setEvidenceMatches((current) => [
        match,
        ...current.filter(
          (item) =>
            item.tenderDocumentId !== selectedDocument.id ||
            item.requirementId !== requirementId ||
            item.evidenceDocumentId !== evidenceDocumentId,
        ),
      ]);
      recordActivity("evidence-compared", selectedDocument.id, evidenceDocumentId, requirementId);
      setEvidenceComparisonProgress("");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Evidence comparison failed.";
      setEvidenceComparisonError(`Evidence could not be compared. ${detail}`);
      setEvidenceComparisonProgress("");
    } finally {
      setIsComparingEvidence(false);
    }
  }

  async function clearWorkspace() {
    try {
      await clearLocalWorkspace();
      const demo = buildDemoDocument();
      setDocuments([demo]);
      setSelectedDocumentId(DEMO_DOC_ID);
      setFilesByDocumentId({});
      setEvidenceDocuments([]);
      setFilesByEvidenceId({});
      setEvidenceLinks([]);
      setEvidenceMatches([]);
      setActivities([]);
      setProjects([]);
      setProjectDocumentLinks([]);
      setReviews({});
      setBidDecisions({});
      setQuestionDraftsByDocumentId({});
      setDocumentTextSources({});
      setDocumentPagination({});
      setScannedTextByDocumentId({});
      setSelectedRequirementId(null);
      setSelectedEvidenceId("");
      setEvidenceCloudConsent(false);
      setScreen("overview");
      setWorkspaceError("");
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Local workspace could not be cleared.";
      setWorkspaceError(`Local files could not be deleted. ${detail}`);
      throw error;
    }
  }

  const [deleteDocumentPending, setDeleteDocumentPending] = useState<DocumentRecord | null>(null);

  async function deleteDocument(documentId: string) {
    const target = documents.find((document) => document.id === documentId);
    if (!target || target.source === "demo") return;
    try {
      await deleteDocumentRecord(documentId);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Storage error.";
      toast.error(`${t("doc_delete_error")} ${detail}`);
      return;
    }
    setDocuments((current) => current.filter((document) => document.id !== documentId));
    setFilesByDocumentId((current) => {
      const next = { ...current };
      delete next[documentId];
      return next;
    });
    setEvidenceLinks((current) => current.filter((link) => link.tenderDocumentId !== documentId));
    setEvidenceMatches((current) => current.filter((item) => item.tenderDocumentId !== documentId));
    setActivities((current) =>
      current.filter(
        (item) => item.documentId !== documentId && item.relatedDocumentId !== documentId,
      ),
    );
    setProjectDocumentLinks((current) => current.filter((link) => link.documentId !== documentId));
    setReviews((current) => {
      const next: Record<string, Review> = {};
      for (const [key, value] of Object.entries(current)) {
        if (!key.startsWith(documentId)) next[key] = value;
      }
      return next;
    });
    setBidDecisions((current) => {
      const next = { ...current };
      delete next[documentId];
      return next;
    });
    if (selectedDocumentId === documentId) {
      setSelectedDocumentId(DEMO_DOC_ID);
      setScreen("overview");
    }
    setDeleteDocumentPending(null);
    toast.success(t("doc_delete_success", { name: target.name }));
  }

  async function createLocalProject(draft: ProjectDraft) {
    const project = createProjectRecord(draft);
    await saveProjectRecord(project);
    setProjects((current) => [project, ...current]);
  }

  async function updateLocalProject(project: ProjectRecord, draft: ProjectDraft) {
    const updated = updateProjectRecord(project, draft);
    await saveProjectRecord(updated);
    setProjects((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  async function toggleProjectArchived(project: ProjectRecord) {
    const updated = updateProjectRecord(project, {
      status: project.status === "active" ? "archived" : "active",
    });
    await saveProjectRecord(updated);
    setProjects((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  async function removeLocalProject(project: ProjectRecord) {
    await deleteProjectRecord(project.id);
    setProjects((current) => current.filter((item) => item.id !== project.id));
    setProjectDocumentLinks((current) => current.filter((link) => link.projectId !== project.id));
  }

  async function addProjectDocument(link: ProjectDocumentLink) {
    const saved = await saveProjectDocumentLink(link);
    setProjectDocumentLinks((current) => [
      saved,
      ...current.filter(
        (item) =>
          item.id !== saved.id &&
          !(item.projectId === saved.projectId && item.documentId === saved.documentId),
      ),
    ]);
  }

  async function removeProjectDocument(link: ProjectDocumentLink) {
    await deleteProjectDocumentLink(link.id);
    setProjectDocumentLinks((current) => current.filter((item) => item.id !== link.id));
  }

  function applyPreferences(next: PocketMindPreferences) {
    savePreferences(next);
    setPreferences(next);
    setPreferencesError("");
    setLocale(next.locale);
    setProcessingChoice(next.defaultProcessingMode);
    revokeCloudConsent();
    setEvidenceCloudConsent(false);
  }

  function toggleTheme() {
    const nextTheme = isDarkTheme ? "light" : "dark";
    const nextPreferences = { ...preferences, theme: nextTheme as PocketMindPreferences["theme"] };
    try {
      savePreferences(nextPreferences);
    } catch {
      // The theme still changes for this session if local storage is unavailable.
    }
    setPreferences(nextPreferences);
  }

  async function checkExternalOcrStatus() {
    setExternalOcrAvailability("checking");
    try {
      setExternalOcrAvailability((await isExternalOcrAvailable()) ? "enabled" : "disabled");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown status check error.";
      setExternalOcrAvailability("error");
      setErrorMessage(`External OCR availability could not be checked. ${detail}`);
    }
  }

  async function analyzePages(
    pages: string[],
    textSource: DocumentTextSource,
    paginated: boolean,
    locations: string[],
    pageExtractionMethods?: PageExtractionMethod[],
    stageTimings: StageTimings = {},
  ) {
    if (!selectedDocument) {
      throw new Error("Choose a document before starting an analysis.");
    }
    if (processingChoice === "demo") {
      throw new Error("Demo mode never runs external OCR or Firebase AI analysis.");
    }
    const format = selectedDocument.format ?? getDocumentFormat(selectedDocument.name) ?? "pdf";
    const documentId = selectedDocument.id;
    setAnalysisAttempts((current) => ({ ...current, [documentId]: "running" }));
    let result: Analysis;
    try {
      result = await analyzeTender(
        pages,
        processingChoice,
        ({ detail }) => setProgressDetail(detail),
        recordInferenceResponse,
        {
          format,
          sourceLocations: locations,
          paginationVerified: paginated,
          documentId,
          onEvent: (event) => appendMonitor(documentId, event),
          aiProvider: preferences.aiProvider,
          locale,
        },
      );
    } catch (error) {
      setAnalysisAttempts((current) => ({ ...current, [documentId]: "failed" }));
      throw error;
    }
    result = withStageTimings(result, stageTimings);
    const baseAnalysis =
      format === "pdf" && !paginated ? markUnpaginatedEvidenceUnverified(result) : result;
    const resolvedPageExtractionMethods =
      pageExtractionMethods ?? extractionMethodsFor(textSource, pages.length);
    const insufficientTextPages =
      format === "pdf" && textSource === "pdfjs"
        ? pagesAnalysedWithoutOcr(pages, resolvedPageExtractionMethods)
        : [];
    const analysis: Analysis = {
      ...baseAnalysis,
      ...(insufficientTextPages.length > 0 ? { limitations: { insufficientTextPages } } : {}),
    };
    const updatedDocument: DocumentRecord = {
      ...selectedDocument,
      pages,
      sourceLocations: locations,
      pageExtractionMethods: resolvedPageExtractionMethods,
      textSource,
      paginationVerified: paginated,
      analysis,
    };
    if (updatedDocument.source === "demo") {
      // Keeping the sample's live result is a convenience: a storage failure
      // must not turn a successful analysis into a failed one.
      await saveDocumentRecord(updatedDocument).catch(() => undefined);
    } else {
      await saveDocumentRecord(updatedDocument);
    }
    setDocuments((current) =>
      current.map((document) => (document.id === updatedDocument.id ? updatedDocument : document)),
    );
    setDocumentTextSources((current) => ({ ...current, [updatedDocument.id]: textSource }));
    setDocumentPagination((current) => ({ ...current, [updatedDocument.id]: paginated }));
    setScannedDocumentId(null);
    setActivePage(1);
    setActiveExcerpt(null);
    setSelectedRequirementId(null);
    setActiveFinding("all");
    setMonitorStatus(documentId, "completed", analysis);
    setAnalysisAttempts((current) => ({ ...current, [documentId]: "completed" }));
    recordActivity("analysis-completed", selectedDocument.id);
  }

  /** Returns the user-facing message so the processing monitor can show it too. */
  function reportAnalysisError(error: unknown, prefix: string): string {
    const timeoutStage = processingChoice === "local" ? getOnDeviceTimeoutStage(error) : undefined;
    const message =
      timeoutStage === "initialization"
        ? t("on_device_init_timeout_error")
        : timeoutStage === "generation"
          ? t("on_device_generation_timeout_error", {
              seconds: ON_DEVICE_GENERATION_TIMEOUT_MS / 1000,
            })
          : isAppCheckThrottledError(error)
            ? t("firebase_app_check_throttled_error")
            : isInvalidFirebaseAppCheckTokenError(error)
              ? t("firebase_app_check_token_error")
              : `${prefix} ${error instanceof Error ? error.message : "An unexpected error occurred."}`;
    setErrorMessage(message);
    return message;
  }

  async function runAnalysis() {
    if (!selectedDocument || (!file && selectedDocument.source !== "demo")) {
      setErrorMessage("Choose an uploaded document before starting an analysis.");
      return;
    }
    if (processingChoice === "demo") {
      setErrorMessage(
        "Demo mode uses only the fictional sample tender. Choose on-device, cloud, or hybrid processing to analyze an uploaded document.",
      );
      return;
    }
    if ((processingChoice === "cloud" || processingChoice === "hybrid") && !cloudConsent) {
      setErrorMessage("Explicitly allow cloud processing, or choose on-device only.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage("");
    startMonitor(selectedDocument);
    try {
      let pages: string[];
      let locations: string[];
      let textSource: DocumentTextSource = "browser";
      let paginated = true;
      let pageExtractionMethods: PageExtractionMethod[];
      const stageTimings: StageTimings = {};
      if (selectedDocument.source === "demo") {
        appendMonitor(selectedDocument.id, { type: "sample-text" });
        pages = selectedDocument.pages;
        locations =
          selectedDocument.sourceLocations ?? pages.map((_, index) => `Page ${index + 1}`);
        pageExtractionMethods = extractionMethodsFor("browser", pages.length);
        setProgressDetail("Using fictional sample text; no real PDF is uploaded.");
      } else {
        if (!file) {
          throw new Error("The selected file is no longer available in this browser.");
        }
        const format = selectedDocument.format ?? getDocumentFormat(file.name) ?? "pdf";
        const hasSavedText =
          selectedDocument.pages.some((page) => page.trim()) &&
          (selectedDocument.sourceLocations?.length ?? 0) > 0;
        textSource =
          selectedDocument.textSource ??
          documentTextSources[selectedDocument.id] ??
          (format === "pdf" ? "pdfjs" : "browser");
        paginated =
          selectedDocument.paginationVerified ?? documentPagination[selectedDocument.id] ?? true;
        if (hasSavedText) {
          appendMonitor(selectedDocument.id, { type: "text-reused" });
          pages = selectedDocument.pages;
          locations = selectedDocument.sourceLocations ?? [];
          pageExtractionMethods =
            selectedDocument.pageExtractionMethods ??
            extractionMethodsFor(textSource, pages.length);
        } else {
          const extracted = await extractLocalDocument(file, format, selectedDocument.id);
          stageTimings.extractMs = extracted.durationMs;
          pages = extracted.pages;
          locations = extracted.sourceLocations;
          textSource = extracted.textSource;
          paginated = extracted.paginationVerified;
          pageExtractionMethods = extractionMethodsFor(textSource, pages.length);
        }
      }
      const sparsePageNumbers =
        selectedDocument.source === "upload" &&
        (selectedDocument.format ?? getDocumentFormat(selectedDocument.name)) === "pdf" &&
        textSource === "pdfjs"
          ? pagesNeedingExternalOcr(pages).filter(
              (pageNumber) => pageExtractionMethods[pageNumber - 1] !== "ocr",
            )
          : [];
      if (sparsePageNumbers.length > 0) {
        setScannedDocumentId(selectedDocument.id);
        setSparsePageNumbersByDocumentId((current) => ({
          ...current,
          [selectedDocument.id]: sparsePageNumbers,
        }));
        setScannedTextByDocumentId((current) => ({ ...current, [selectedDocument.id]: pages }));
        setExternalOcrConsentDocumentId(null);
        appendMonitor(selectedDocument.id, { type: "ocr-waiting" });
        setMonitorStatus(selectedDocument.id, "waiting");
        void checkExternalOcrStatus();
        // Return to Processing so the user can see the OCR prompt and choose how to proceed.
        // Show a toast so the user understands why the flow paused — without this, the button
        // appears to do nothing when sparse pages are detected on the first click.
        void navigate({ to: "/processing", search: { doc: selectedDocument.id } });
        return;
      }
      void navigate({ to: "/monitor" });
      if (selectedDocument.source === "upload") {
        const updatedDocument: DocumentRecord = {
          ...selectedDocument,
          pages,
          sourceLocations: locations,
          pageExtractionMethods,
          textSource,
          paginationVerified: paginated,
        };
        await saveDocumentRecord(updatedDocument);
        setDocuments((current) =>
          current.map((document) =>
            document.id === selectedDocument.id ? updatedDocument : document,
          ),
        );
        setDocumentTextSources((current) => ({ ...current, [selectedDocument.id]: textSource }));
        setDocumentPagination((current) => ({ ...current, [selectedDocument.id]: paginated }));
      }
      await analyzePages(
        pages,
        textSource,
        paginated,
        locations,
        pageExtractionMethods,
        stageTimings,
      );
    } catch (error) {
      setMonitorStatus(
        selectedDocument.id,
        "failed",
        undefined,
        reportAnalysisError(error, "Analysis could not be completed."),
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function analyzeExtractedTextAnyway() {
    if (!selectedDocument || processingChoice === "demo") {
      setErrorMessage("Choose an AI processing mode before analyzing extracted text.");
      return;
    }
    if ((processingChoice === "cloud" || processingChoice === "hybrid") && !cloudConsent) {
      setErrorMessage("Explicitly allow Firebase cloud processing, or choose on-device only.");
      return;
    }
    const pages = scannedTextByDocumentId[selectedDocument.id];
    if (!pages?.some((page) => page.trim())) {
      setErrorMessage("This PDF has no selectable text to analyze. Use external OCR if enabled.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage("");
    startMonitor(selectedDocument);
    void navigate({ to: "/monitor" });
    appendMonitor(selectedDocument.id, { type: "text-reused" });
    try {
      setProgressDetail("Analyzing the text extracted in this browser");
      const sourceLocations = pages.map((_, index) => `Page ${index + 1}`);
      await analyzePages(pages, "pdfjs", true, sourceLocations);
    } catch (error) {
      setMonitorStatus(
        selectedDocument.id,
        "failed",
        undefined,
        reportAnalysisError(error, "Analysis could not be completed."),
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function runLlamaParseOcr() {
    const targetPages = sparsePageNumbersByDocumentId[selectedDocument?.id ?? ""] ?? [];
    if (
      !selectedDocument ||
      selectedDocument.source !== "upload" ||
      (selectedDocument.format ?? getDocumentFormat(selectedDocument.name)) !== "pdf" ||
      !file ||
      targetPages.length === 0
    ) {
      setErrorMessage("Choose a PDF before starting external text extraction.");
      return;
    }
    if (processingChoice === "demo") {
      setErrorMessage("Demo mode never sends documents to external OCR.");
      return;
    }
    if (externalOcrConsentDocumentId !== selectedDocument.id) {
      setErrorMessage("Explicitly allow external text extraction for this PDF before continuing.");
      return;
    }
    if (externalOcrAvailability !== "enabled") {
      setErrorMessage("External OCR is not enabled for this project.");
      return;
    }
    if ((processingChoice === "cloud" || processingChoice === "hybrid") && !cloudConsent) {
      setErrorMessage("Explicitly allow Firebase cloud processing, or choose on-device only.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage("");
    startMonitor(selectedDocument);
    void navigate({ to: "/monitor" });
    try {
      setProgressDetail(
        `Sending the PDF to LlamaParse to process ${targetPages.length} sparse pages`,
      );
      appendMonitor(selectedDocument.id, { type: "ocr-started" });
      const ocrStartedAt = performance.now();
      const result = await runExternalOcr(file, true, targetPages);
      const ocrMs = Math.round(performance.now() - ocrStartedAt);
      if (!result.pages.some((page) => page.trim())) {
        throw new Error("LlamaParse returned no text for this PDF.");
      }
      if (!result.paginated) {
        throw new Error(
          "LlamaParse did not return page numbers; selective OCR cannot be merged safely.",
        );
      }
      const nativePages = scannedTextByDocumentId[selectedDocument.id] ?? selectedDocument.pages;
      const mergedPages = mergeOcrPageText(nativePages, result.pages);
      const pageExtractionMethods =
        selectedDocument.pageExtractionMethods ?? extractionMethodsFor("pdfjs", nativePages.length);
      const mergedExtractionMethods = pageExtractionMethods.map((method, index) =>
        result.pages[index]?.trim() ? "ocr" : method,
      );
      appendMonitor(selectedDocument.id, { type: "ocr-completed" });
      setDocuments((current) =>
        current.map((document) =>
          document.id === selectedDocument.id
            ? {
                ...document,
                pages: mergedPages,
                sourceLocations:
                  selectedDocument.sourceLocations ??
                  mergedPages.map((_, index) => `Page ${index + 1}`),
                pageExtractionMethods: mergedExtractionMethods,
                textSource: "pdfjs",
                paginationVerified: true,
              }
            : document,
        ),
      );
      setDocumentTextSources((current) => ({ ...current, [selectedDocument.id]: "pdfjs" }));
      setDocumentPagination((current) => ({ ...current, [selectedDocument.id]: true }));
      setProgressDetail("Analyzing extracted text with Firebase AI Logic");
      const sourceLocations =
        selectedDocument.sourceLocations ?? mergedPages.map((_, index) => `Page ${index + 1}`);
      await analyzePages(mergedPages, "pdfjs", true, sourceLocations, mergedExtractionMethods, {
        ocrMs,
      });
    } catch (error) {
      setMonitorStatus(
        selectedDocument.id,
        "failed",
        undefined,
        reportAnalysisError(error, "External text extraction could not be completed."),
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function exportAnalysis() {
    if (!analysis || !selectedDocument) return;
    const bidDecision = bidDecisions[selectedDocument.id];
    const exportPayload = {
      document: selectedDocument.name,
      analysis,
      ...(bidDecision ? { bidDecision } : {}),
    };
    downloadText(
      `${selectedDocument.name.replace(/\.(pdf|docx|xlsx)$/i, "")}-analysis.json`,
      JSON.stringify(exportPayload, null, 2),
      "application/json;charset=utf-8",
    );
  }

  async function updateBidDecision(documentId: string, decision: BidDecision | null) {
    await saveBidDecisionRecord(documentId, decision);
    setBidDecisions((current) => {
      const next = { ...current };
      if (decision) next[documentId] = decision;
      else delete next[documentId];
      return next;
    });
  }

  if (!selectedDocument) {
    if (!workspaceReady) {
      return <main className="pm-empty-analysis">{t("workspace_loading")}</main>;
    }
    // workspaceReady but id not found — explicit message instead of silent demo substitution.
    return <main className="pm-empty-analysis">{t("workspace_document_not_found")}</main>;
  }

  return (
    <div
      className={`pm-app${readingAnalysisMode && screen === "analysis" ? " is-reading-analysis" : ""}`}
    >
      <aside
        id="pm-workspace-sidebar"
        className={`pm-sidebar${sidebarExpanded ? "" : " is-collapsed"}`}
      >
        <div className="pm-brand">
          <div className="pm-brand-mark" aria-hidden="true">
            <BrainCircuit size={21} strokeWidth={2.2} />
          </div>
          <div className="pm-brand-copy pm-collapse-label">
            <span className="pm-brand-name">PocketMind AI</span>
            <span className="pm-brand-tagline">Tender intelligence</span>
          </div>
        </div>

        <div className="pm-side-caption">{t("sidebar_workspace")}</div>
        <nav className="pm-navigation" aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`pm-nav-item${screen === id ? " is-active" : ""}`}
              aria-current={screen === id ? "page" : undefined}
              data-tooltip={label}
              onClick={() => setScreen(id)}
            >
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
              <span className="pm-collapse-label">{label}</span>
            </button>
          ))}
          <button
            type="button"
            className={`pm-nav-item${screen === "risks" ? " is-active" : ""}`}
            aria-current={screen === "risks" ? "page" : undefined}
            data-tooltip={t("sidebar_nav_risks")}
            onClick={() => setScreen("risks")}
          >
            <AlertTriangle size={19} strokeWidth={1.9} aria-hidden="true" />
            <span className="pm-collapse-label">{t("sidebar_nav_risks")}</span>
          </button>
          <button
            type="button"
            className={`pm-nav-item${screen === "projects" ? " is-active" : ""}`}
            aria-current={screen === "projects" ? "page" : undefined}
            data-tooltip={t("sidebar_nav_projects")}
            onClick={() => setScreen("projects")}
          >
            <Folder size={19} strokeWidth={1.9} aria-hidden="true" />
            <span className="pm-collapse-label">{t("sidebar_nav_projects")}</span>
          </button>
          <button
            type="button"
            className="pm-nav-item pm-nav-item--disabled"
            disabled
            aria-disabled="true"
            data-tooltip={`${t("sidebar_nav_team")} (${t("nav_coming_soon")})`}
          >
            <Users size={19} strokeWidth={1.9} aria-hidden="true" />
            <span className="pm-collapse-label">{t("sidebar_nav_team")}</span>
            <span className="pm-nav-soon pm-collapse-label">{t("nav_coming_soon")}</span>
          </button>
          <button
            type="button"
            className={`pm-nav-item${screen === "integrations" ? " is-active" : ""}`}
            aria-current={screen === "integrations" ? "page" : undefined}
            data-tooltip={t("sidebar_nav_integrations")}
            onClick={() => setScreen("integrations")}
          >
            <BrainCircuit size={19} strokeWidth={1.9} aria-hidden="true" />
            <span className="pm-collapse-label">{t("sidebar_nav_integrations")}</span>
          </button>
          <button
            type="button"
            className={`pm-nav-item${screen === "settings" ? " is-active" : ""}`}
            aria-current={screen === "settings" ? "page" : undefined}
            data-tooltip={t("sidebar_nav_settings")}
            onClick={() => setScreen("settings")}
          >
            <Settings size={19} strokeWidth={1.9} aria-hidden="true" />
            <span className="pm-collapse-label">{t("sidebar_nav_settings")}</span>
          </button>
        </nav>

        <div className="pm-workspace-identity">
          <div className="pm-avatar-ss" aria-hidden="true">
            SS
          </div>
          <div className="pm-workspace-meta pm-collapse-label">
            <strong>{t("sidebar_workspace_name")}</strong>
            <span>Workspace</span>
          </div>
        </div>

        <div className="pm-sidebar-spacer" />
        <div className="pm-privacy-note">
          <Shield size={21} strokeWidth={1.8} aria-hidden="true" />
          <div className="pm-collapse-label">
            <strong>{t("sidebar_privacy_title")}</strong>
            <span>{t("sidebar_privacy_note")}</span>
          </div>
        </div>
        <Link to="/changelog" className="pm-changelog-link" data-tooltip={t("sidebar_whats_new")}>
          <ScrollText size={15} aria-hidden="true" />
          <span className="pm-collapse-label">{t("sidebar_whats_new")}</span>
        </Link>
        <button
          ref={tourButtonRef}
          type="button"
          className="pm-tour-replay"
          data-tooltip={t("sidebar_take_tour")}
          onClick={() => {
            setTourRequestedByUser(true);
            setTourActive(true);
          }}
        >
          <Compass size={15} aria-hidden="true" />
          <span className="pm-collapse-label">{t("sidebar_take_tour")}</span>
        </button>
        <div className="pm-workspace-user" data-tooltip={t("sidebar_user_workspace")}>
          <div className="pm-avatar" aria-hidden="true">
            PM
          </div>
          <div className="pm-collapse-label">
            <strong>{t("sidebar_user_workspace")}</strong>
            <span>{t("sidebar_user_session")}</span>
          </div>
          <ChevronDown size={16} className="pm-collapse-label" aria-hidden="true" />
        </div>
        <div className="pm-build-info">
          <a
            href="https://github.com/maurolima-sys/ai-mind-law"
            target="_blank"
            rel="noreferrer"
            className="pm-build-info-link"
            data-tooltip="GitHub"
          >
            GitHub ↗
          </a>
          <span className="pm-collapse-label" aria-hidden="true">
            ·
          </span>
          <span className="pm-collapse-label">{buildLabel()}</span>
        </div>
      </aside>

      <div className="pm-main">
        <header className="pm-topbar">
          <button
            type="button"
            className="pm-panel-toggle pm-sidebar-toggle pm-icon-tooltip"
            aria-controls="pm-workspace-sidebar"
            aria-expanded={sidebarExpanded}
            aria-label={t(sidebarExpanded ? "sidebar_collapse" : "sidebar_expand")}
            data-tooltip={t(sidebarExpanded ? "sidebar_collapse" : "sidebar_expand")}
            onClick={toggleSidebar}
          >
            {sidebarExpanded ? (
              <PanelLeftClose size={18} aria-hidden="true" />
            ) : (
              <PanelLeftOpen size={18} aria-hidden="true" />
            )}
          </button>
          <div className="pm-mobile-brand">
            <div className="pm-brand-mark">
              <BrainCircuit size={19} />
            </div>
            <span className="pm-mobile-brand-name">PocketMind AI</span>
          </div>
          <label className="pm-search">
            <Search size={17} aria-hidden="true" />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder={t("search_placeholder")}
              aria-label={t("search_aria")}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label={t("search_clear")}>
                <X size={15} />
              </button>
            )}
          </label>
          <div className="pm-topbar-right">
            <LanguageSelector />
            <button
              type="button"
              className="pm-theme-toggle pm-icon-tooltip"
              aria-label={t(isDarkTheme ? "theme_switch_light" : "theme_switch_dark")}
              aria-pressed={isDarkTheme}
              data-tooltip={t(isDarkTheme ? "theme_switch_light" : "theme_switch_dark")}
              onClick={toggleTheme}
            >
              {isDarkTheme ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </button>
            <div className="pm-firebase-popover-anchor">
              <button
                type="button"
                className={`pm-firebase-badge-btn pm-firebase-badge-btn--${firebaseStatusTone}`}
                aria-controls="pm-firebase-status-popover"
                aria-expanded={firebasePopoverOpen}
                aria-haspopup="dialog"
                aria-label={`${firebaseStatusLabel}. ${t(firebasePopoverOpen ? "firebase_status_close" : "firebase_status_open")}`}
                onClick={() => setFirebasePopoverOpen((o) => !o)}
              >
                <span className="pm-status-dot" />
                <span className="pm-firebase-badge-label">{firebaseStatusLabel}</span>
              </button>
              {firebasePopoverOpen && (
                <div
                  id="pm-firebase-status-popover"
                  className="pm-firebase-popover"
                  role="dialog"
                  aria-label="Firebase AI Logic status"
                >
                  <div className="pm-firebase-popover-head">
                    <strong>Firebase AI Logic</strong>
                    <button
                      type="button"
                      className="pm-icon-button"
                      aria-label={t("error_dismiss")}
                      onClick={() => setFirebasePopoverOpen(false)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p>
                    {!firebaseConfigured
                      ? t("firebase_setup_desc")
                      : cloudResponseReceived
                        ? t("firebase_cloud_response_received")
                        : t("firebase_configured")}
                  </p>
                  <div className="pm-firebase-popover-actions">
                    {!firebaseConfigured ? (
                      <button
                        type="button"
                        className="pm-firebase-action-btn pm-firebase-action-btn--primary"
                        onClick={() => {
                          setFirebasePopoverOpen(false);
                          setScreen("integrations");
                        }}
                      >
                        <Settings size={13} /> {t("sidebar_nav_integrations")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="pm-firebase-action-btn pm-firebase-action-btn--primary"
                        onClick={() => {
                          setFirebasePopoverOpen(false);
                          setScreen("processing");
                        }}
                      >
                        <ShieldCheck size={13} /> {t("nav_processing")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pm-firebase-action-btn"
                      onClick={() => {
                        setFirebasePopoverOpen(false);
                        setScreen("integrations");
                      }}
                    >
                      <BrainCircuit size={13} /> {t("sidebar_nav_integrations")}
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="pm-workspace-menu-anchor">
              <button
                type="button"
                className="pm-user-pill"
                title={`${t("sidebar_user_workspace")} — ${t("sidebar_user_session")}`}
                aria-label={t("workspace_menu_open")}
                aria-expanded={workspacePopoverOpen}
                aria-haspopup="dialog"
                aria-controls="pm-workspace-menu"
                onClick={() => setWorkspacePopoverOpen((open) => !open)}
              >
                <span className="pm-avatar pm-avatar--small">PM</span>
                <span className="pm-user-text">
                  <strong>{t("sidebar_user_workspace")}</strong>
                  <small>{t("sidebar_user_session")}</small>
                </span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {workspacePopoverOpen && (
                <div
                  id="pm-workspace-menu"
                  className="pm-workspace-menu"
                  role="dialog"
                  aria-label={t("workspace_menu_title")}
                >
                  <div className="pm-workspace-menu-heading">
                    <span className="pm-avatar pm-avatar--small">PM</span>
                    <span className="pm-user-text">
                      <strong>{t("sidebar_user_workspace")}</strong>
                      <small>{t("sidebar_user_session")}</small>
                    </span>
                  </div>
                  <p>{t("workspace_menu_description")}</p>
                  <button
                    type="button"
                    className="pm-workspace-menu-action"
                    onClick={() => {
                      setWorkspacePopoverOpen(false);
                      setScreen("settings");
                    }}
                  >
                    <Settings size={15} aria-hidden="true" /> {t("sidebar_nav_settings")}
                  </button>
                  <button
                    type="button"
                    className="pm-workspace-menu-action"
                    onClick={() => {
                      setWorkspacePopoverOpen(false);
                      setScreen("integrations");
                    }}
                  >
                    <BrainCircuit size={15} aria-hidden="true" /> {t("sidebar_nav_integrations")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="pm-content">
          {search.trim() && (
            <section
              className="pm-workspace-search-results"
              aria-label={t("search_results_title")}
              role="region"
            >
              <div className="pm-workspace-search-heading">
                <h2>{t("search_results_title")}</h2>
                <span>
                  {t("search_results_count", {
                    count:
                      matchingSearchDocuments.length +
                      matchingSearchProjects.length +
                      matchingSearchRisks.length +
                      matchingSearchRequirements.length,
                  })}
                </span>
                <button
                  type="button"
                  className="pm-button pm-button--outline"
                  onClick={() => setSearch("")}
                  aria-label={t("search_clear")}
                >
                  <X size={14} aria-hidden="true" /> {t("search_clear")}
                </button>
              </div>
              {!workspaceSearchHasResults ? (
                <p className="pm-workspace-search-empty">
                  {t("search_no_results", { query: search.trim() })}
                </p>
              ) : (
                <div className="pm-workspace-search-groups">
                  {matchingSearchDocuments.length > 0 && (
                    <section>
                      <h3>{t("search_documents_group")}</h3>
                      {matchingSearchDocuments.slice(0, 6).map((document) => (
                        <button
                          type="button"
                          key={document.id}
                          onClick={() => {
                            setSearch("");
                            setSelectedDocumentId(document.id);
                            selectedDocumentIdRef.current = document.id;
                            revokeCloudConsent();
                            setEvidenceCloudConsent(false);
                            setSelectedEvidenceId("");
                            setSelectedRequirementId(null);
                            setActiveExcerpt(null);
                            setActivePage(1);
                            setActiveFinding("all");
                            setScreen(document.analysis ? "analysis" : "processing");
                          }}
                        >
                          <FileText size={15} aria-hidden="true" />
                          <span>{document.name}</span>
                          <small>
                            {document.analysis ? t("mode_analyzed") : t("mode_not_analyzed")}
                          </small>
                        </button>
                      ))}
                    </section>
                  )}
                  {matchingSearchProjects.length > 0 && (
                    <section>
                      <h3>{t("search_projects_group")}</h3>
                      {matchingSearchProjects.slice(0, 5).map((project) => (
                        <button
                          type="button"
                          key={project.id}
                          onClick={() => {
                            setSearch(project.name);
                            setScreen("projects");
                          }}
                        >
                          <Folder size={15} aria-hidden="true" />
                          <span>{project.name}</span>
                        </button>
                      ))}
                    </section>
                  )}
                  {matchingSearchRisks.length > 0 && (
                    <section>
                      <h3>{t("search_risks_group")}</h3>
                      {matchingSearchRisks.slice(0, 5).map(({ documentId, documentName, risk }) => (
                        <button
                          type="button"
                          key={`${documentId}:${risk.id}`}
                          onClick={() => {
                            setSearch("");
                            setSelectedDocumentId(documentId);
                            selectedDocumentIdRef.current = documentId;
                            setActiveFinding("risk");
                            setSelectedRequirementId(null);
                            setSelectedEvidenceId("");
                            setActiveExcerpt(null);
                            setActivePage(1);
                            setScreen("analysis");
                          }}
                        >
                          <AlertTriangle size={15} aria-hidden="true" />
                          <span>{risk.title}</span>
                          <small>{documentName}</small>
                        </button>
                      ))}
                    </section>
                  )}
                  {matchingSearchRequirements.length > 0 && (
                    <section>
                      <h3>{t("search_requirements_group")}</h3>
                      {matchingSearchRequirements
                        .slice(0, 5)
                        .map(({ documentId, documentName, requirement }) => (
                          <button
                            type="button"
                            key={`${documentId}:${requirement.id}`}
                            onClick={() => {
                              setSearch("");
                              setSelectedDocumentId(documentId);
                              selectedDocumentIdRef.current = documentId;
                              setSelectedRequirementId(requirement.id);
                              setSelectedEvidenceId("");
                              setActiveExcerpt(null);
                              setActivePage(1);
                              setActiveFinding("all");
                              setScreen("analysis");
                            }}
                          >
                            <ClipboardCheck size={15} aria-hidden="true" />
                            <span>{requirement.description}</span>
                            <small>{documentName}</small>
                          </button>
                        ))}
                    </section>
                  )}
                </div>
              )}
            </section>
          )}
          {screen !== "processing" && (
            <div className="pm-page-heading">
              <div>
                <h1>{currentScreenCopy.title}</h1>
                <p>{currentScreenCopy.subtitle}</p>
              </div>
              {screen !== "settings" && screen !== "integrations" && screen !== "projects" && (
                <button
                  className="pm-button pm-button--primary pm-next-action"
                  type="button"
                  data-guide="add-document"
                  onClick={() => setUploadModalOpen(true)}
                >
                  <Upload size={16} /> {t("btn_add_document")}
                </button>
              )}
            </div>
          )}

          {selectedDocument?.source === "demo" &&
            selectedDocument.analysis?.mode === "demo" &&
            screen !== "processing" &&
            screen !== "settings" &&
            screen !== "integrations" &&
            screen !== "projects" && (
              <div className="pm-demo-banner" role="note">
                <Sparkles size={17} />
                <div>
                  <strong>{t("demo_banner_title")}</strong>
                  <span>{t("demo_banner_label")}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen("processing")}
                  aria-label={t("open_processing_aria")}
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            )}

          {screen !== "processing" && analysisAttempts[selectedDocument.id] === "failed" && (
            <div className="pm-demo-banner" role="status">
              <AlertCircle size={17} />
              <span>
                {analysis ? t("runtime_attempt_failed_previous") : t("runtime_attempt_failed")}
              </span>
            </div>
          )}

          {screen === "overview" && (
            <OverviewScreen
              documents={documents}
              reviews={reviews}
              activities={activities}
              search={search}
              onOpenAnalysis={() => setScreen("analysis")}
              onOpenProcessing={() => setScreen("processing")}
              onAddDocument={() => setUploadModalOpen(true)}
              onLoadSampleRfp={() =>
                void addDocumentFromUrl(DEMO_RFP_URL, DEMO_RFP_DOC_ID, "request_for_proposal.pdf")
              }
              onSelectDocument={(id) => {
                setSelectedDocumentId(id);
                selectedDocumentIdRef.current = id;
                revokeCloudConsent();
                setEvidenceCloudConsent(false);
                setSelectedEvidenceId("");
                setSelectedRequirementId(null);
                setActiveExcerpt(null);
                setActivePage(1);
                setActiveFinding("all");
                // Navigate based on the document we just resolved — never
                // fall back to another document's analysis.
                const nextDocument = documents.find((document) => document.id === id);
                if (!nextDocument) return; // workspace not ready yet
                setScreen(nextDocument.analysis ? "analysis" : "processing");
              }}
              onDeleteDocument={(document) => setDeleteDocumentPending(document)}
              onLoadDiscoveredDocument={addDocumentFromUrl}
            />
          )}
          {screen === "library" && (
            <LocalWorkspaceLibrary
              documents={documents}
              evidenceDocuments={evidenceDocuments}
              storageError={workspaceError}
              onAddDocument={() => setUploadModalOpen(true)}
              onOpenDocument={(id) => {
                const target = documents.find((document) => document.id === id);
                if (!target) return;
                setSelectedDocumentId(id);
                selectedDocumentIdRef.current = id;
                revokeCloudConsent();
                setEvidenceCloudConsent(false);
                setSelectedEvidenceId("");
                setSelectedRequirementId(null);
                setActiveExcerpt(null);
                setActivePage(1);
                setScreen(target.analysis ? "analysis" : "processing");
              }}
              onClearWorkspace={() => void clearWorkspace().catch(() => undefined)}
            />
          )}
          {screen === "projects" && (
            <ProjectsScreen
              projects={projects}
              documents={documents}
              links={projectDocumentLinks}
              reviews={reviews}
              activities={activities}
              search={search}
              onCreate={createLocalProject}
              onUpdate={updateLocalProject}
              onArchive={toggleProjectArchived}
              onDelete={removeLocalProject}
              onAddLink={addProjectDocument}
              onRemoveLink={removeProjectDocument}
              onOpenDocument={(id) => {
                const target = documents.find((document) => document.id === id);
                if (!target) return;
                setSelectedDocumentId(id);
                selectedDocumentIdRef.current = id;
                revokeCloudConsent();
                setEvidenceCloudConsent(false);
                setSelectedEvidenceId("");
                setSelectedRequirementId(null);
                setActiveExcerpt(null);
                setActivePage(1);
                setScreen(target.analysis ? "analysis" : "processing");
              }}
            />
          )}
          {screen === "analysis" && (
            <AnalysisScreen
              key={selectedDocument.id}
              document={selectedDocument}
              file={file}
              analysis={analysis}
              findings={visibleFindings}
              totalFindings={allFindings.length}
              activeFinding={activeFinding}
              activePage={activePage}
              pageText={currentPageText}
              sourceLocation={currentSourceLocation}
              activeExcerpt={activeExcerpt}
              sourceLocations={sourceLocations}
              search={search}
              questionDraft={questionDraftsByDocumentId[selectedDocument.id] ?? ""}
              onQuestionDraftChange={(draft) =>
                setQuestionDraftsByDocumentId((current) => ({
                  ...current,
                  [selectedDocument.id]: draft,
                }))
              }
              preference={processingChoice === "demo" ? null : processingChoice}
              cloudConsent={cloudConsent}
              textSource={
                documentTextSources[selectedDocument.id] ?? selectedDocument.textSource ?? null
              }
              paginationVerified={
                documentPagination[selectedDocument.id] ??
                selectedDocument.paginationVerified ??
                true
              }
              evidenceDocuments={evidenceDocuments}
              evidenceLinks={evidenceLinks}
              evidenceMatches={evidenceMatches}
              selectedEvidenceId={selectedEvidenceId}
              selectedRequirementId={selectedRequirementId ?? selectedRequirement?.id ?? ""}
              evidenceCloudConsent={evidenceCloudConsent}
              isAddingEvidence={isAddingEvidence}
              isComparingEvidence={isComparingEvidence}
              evidenceComparisonProgress={evidenceComparisonProgress}
              evidenceComparisonError={evidenceComparisonError}
              onSelectFilter={setActiveFinding}
              onSelectSource={(index, excerpt, requirementId) => {
                setActivePage(index);
                setActiveExcerpt(excerpt);
                if (requirementId) setSelectedRequirementId(requirementId);
              }}
              onSelectRequirement={(id) => {
                setSelectedRequirementId(id);
                setEvidenceComparisonError("");
              }}
              onSelectEvidence={(id) => {
                setSelectedEvidenceId(id);
                setEvidenceCloudConsent(false);
                setEvidenceComparisonError("");
                setEvidenceComparisonProgress("");
              }}
              onUploadEvidence={(evidenceFile) => void addEvidenceFile(evidenceFile)}
              onLinkEvidence={linkEvidence}
              onUnlinkEvidence={unlinkEvidence}
              onCompareEvidence={(requirementId, evidenceId) =>
                void compareEvidence(requirementId, evidenceId)
              }
              onEvidenceCloudConsentChange={(checked) => setEvidenceCloudConsent(checked)}
              onOpenProcessing={() => setScreen("processing")}
              onRequestOcr={requestOcrForIncompletePages}
              onModelResponse={recordInferenceResponse}
              voiceInputEnabled={preferences.voiceInputEnabled}
              answerSpeechEnabled={preferences.answerSpeechEnabled}
              onExport={exportAnalysis}
              decision={bidDecisions[selectedDocument.id]}
              onSaveDecision={(decision) => updateBidDecision(selectedDocument.id, decision)}
              onClearDecision={() => updateBidDecision(selectedDocument.id, null)}
              aiProvider={preferences.aiProvider}
              readingAnalysisMode={readingAnalysisMode}
              onReadingAnalysisModeChange={setReadingAnalysisMode}
            />
          )}
          {screen === "risks" && (
            <RiskScreen
              documents={documents}
              reviews={reviews}
              search={search}
              storageError={workspaceError}
              onOpenProcessing={() => setScreen("processing")}
              onOpenSource={(documentId, sourceIndex, excerpt) => {
                setSelectedDocumentId(documentId);
                selectedDocumentIdRef.current = documentId;
                revokeCloudConsent();
                setEvidenceCloudConsent(false);
                setSelectedEvidenceId("");
                setSelectedRequirementId(null);
                setActivePage(sourceIndex);
                setActiveExcerpt(excerpt);
                setActiveFinding("risk");
                setScreen("analysis");
              }}
              onSaveMitigation={(documentId, riskId, note) => {
                updateReview(riskReviewKey(documentId, riskId), { notes: note });
              }}
            />
          )}
          {screen === "compliance" && (
            <ComplianceScreen
              analysis={analysis}
              document={selectedDocument}
              reviews={reviews}
              search={search}
              selectedRequirement={selectedRequirement}
              selectedRequirementId={selectedRequirementId}
              onSelectRequirement={setSelectedRequirementId}
              onUpdateReview={updateReview}
              onExport={() => {
                if (!analysis) return;
                downloadText(
                  "pocketmind-compliance.csv",
                  complianceCsv(analysis.requirements, reviews, t, selectedDocument),
                );
              }}
              onOpenProcessing={() => setScreen("processing")}
            />
          )}
          {screen === "processing" && (
            <ProcessingScreen
              document={selectedDocument}
              file={file}
              choice={processingChoice}
              cloudConsent={cloudConsent}
              showExternalOcrPrompt={scannedDocumentId === selectedDocument.id}
              ocrPageNumbers={sparsePageNumbersByDocumentId[selectedDocument.id] ?? []}
              externalOcrAvailability={externalOcrAvailability}
              externalOcrConsent={externalOcrConsentDocumentId === selectedDocument.id}
              hasExtractedText={Boolean(
                scannedTextByDocumentId[selectedDocument.id]?.some((page) => page.trim()),
              )}
              firebaseConfigured={firebaseConfigured}
              cloudResponseReceived={cloudResponseReceived}
              analysisAttempt={analysisAttempts[selectedDocument.id]}
              isAnalyzing={isAnalyzing}
              progressDetail={progressDetail}
              monitor={monitor?.documentId === selectedDocument.id ? monitor : null}
              onOpenResults={() => {
                setScreen("analysis");
              }}
              errorMessage={errorMessage}
              onDeviceTimeout={
                processingChoice === "local" &&
                (errorMessage === t("on_device_init_timeout_error") ||
                  errorMessage ===
                    t("on_device_generation_timeout_error", {
                      seconds: ON_DEVICE_GENERATION_TIMEOUT_MS / 1000,
                    }))
              }
              inputRef={fileInputRef}
              onFileChange={handleFileChange}
              onDrop={handleDrop}
              onSelectChoice={(choice) => {
                setProcessingChoice(choice);
                if (choice === "demo" || choice === "local") revokeCloudConsent();
                setEvidenceCloudConsent(false);
                if (choice === "demo") setExternalOcrConsentDocumentId(null);
                setErrorMessage("");
              }}
              onCloudConsentChange={(checked) => {
                if (checked) setCloudConsent(true);
                else revokeCloudConsent();
                setErrorMessage("");
              }}
              onExternalOcrConsentChange={(checked) => {
                setExternalOcrConsentDocumentId(checked ? selectedDocument.id : null);
                setErrorMessage("");
              }}
              onExternalOcr={runLlamaParseOcr}
              onAnalyzeExtractedText={analyzeExtractedTextAnyway}
              onExtractTextOnly={extractTextOnly}
              onCheckExternalOcr={() => void checkExternalOcrStatus()}
              onRunAnalysis={runAnalysis}
              onOpenDemo={openDemo}
              onClearError={() => setErrorMessage("")}
            />
          )}
          {screen === "settings" && (
            <SettingsScreen
              preferences={preferences}
              documentCount={documents.filter((document) => document.source === "upload").length}
              evidenceCount={evidenceDocuments.length}
              storageBytes={
                documents
                  .filter((document) => document.source === "upload")
                  .reduce((total, document) => total + document.size, 0) +
                evidenceDocuments.reduce((total, document) => total + document.size, 0)
              }
              storageError={[workspaceError, preferencesError].filter(Boolean).join(" ")}
              onSave={applyPreferences}
              onClearWorkspace={clearWorkspace}
            />
          )}
          {screen === "integrations" && (
            <IntegrationsScreen
              defaultMode={preferences.defaultProcessingMode}
              onInference={recordInferenceResponse}
            />
          )}
        </main>
      </div>
      <GuidedTour
        active={tourActive}
        screen={
          screen === "settings" || screen === "integrations" || screen === "projects"
            ? "overview"
            : screen
        }
        narrationEnabled={preferences.tourNarrationEnabled}
        onNavigate={(s) => setScreen(s)}
        onEnd={() => {
          setTourRequestedByUser(false);
          setTourActive(false);
        }}
        returnFocusRef={tourButtonRef}
      />
      <GuidePointer targetSelector={guideTarget} />
      <UploadDocumentModal
        open={uploadModalOpen}
        error={errorMessage}
        onClose={() => {
          setUploadModalOpen(false);
          setErrorMessage("");
        }}
        onFile={handleUploadModalFile}
      />
      {deleteDocumentPending && (
        <DeleteDocumentDialog
          document={deleteDocumentPending}
          projectLinkCount={
            projectDocumentLinks.filter((link) => link.documentId === deleteDocumentPending.id)
              .length
          }
          onConfirm={() => void deleteDocument(deleteDocumentPending.id)}
          onCancel={() => setDeleteDocumentPending(null)}
        />
      )}
    </div>
  );
}

function OverviewScreen({
  documents,
  reviews,
  activities,
  search,
  onOpenAnalysis,
  onOpenProcessing,
  onAddDocument,
  onLoadSampleRfp,
  onLoadDiscoveredDocument,
  onSelectDocument,
  onDeleteDocument,
}: {
  documents: DocumentRecord[];
  reviews: Record<string, Review>;
  activities: WorkspaceActivity[];
  search: string;
  onOpenAnalysis: () => void;
  onOpenProcessing: () => void;
  onAddDocument: () => void;
  onLoadSampleRfp: () => void;
  onLoadDiscoveredDocument: (url: string, docId: string, fileName: string) => Promise<void>;
  onSelectDocument: (id: string) => void;
  onDeleteDocument: (document: DocumentRecord) => void;
}) {
  const t = useT();
  const metrics = summarizeWorkspaceBySource(documents, reviews);
  const filteredDocuments = documents.filter((document) =>
    document.name.toLowerCase().includes(search.toLowerCase()),
  );
  const documentNames = new Map(documents.map((document) => [document.id, document.name]));
  const visibleActivities = getUploadedDocumentActivities(documents, activities).slice(0, 4);

  function activityDescription(activity: WorkspaceActivity) {
    const documentId =
      activity.type === "evidence-added" && activity.relatedDocumentId
        ? activity.relatedDocumentId
        : activity.documentId;
    const name = documentNames.get(documentId) ?? t("activity_unknown_document");
    switch (activity.type) {
      case "document-added":
        return t("activity_document_added", { name });
      case "analysis-completed":
        return t("activity_analysis_completed", { name });
      case "evidence-added":
        return t("activity_evidence_added", { name });
      case "evidence-linked":
        return t("activity_evidence_linked", { name });
      case "evidence-compared":
        return t("activity_evidence_compared", { name });
      case "review-updated":
        return t("activity_review_updated", { name });
    }
  }

  return (
    <div className="pm-screen">
      <div className="pm-welcome-banner">
        <div>
          <span className="pm-welcome-badge">Welcome back</span>
          <h1 className="pm-welcome-title">{t("screen_overview_title")}</h1>
          <p className="pm-welcome-desc">{t("screen_overview_subtitle")}</p>
        </div>
        <div className="pm-welcome-meta">
          <time>
            <LocalDate
              locale="en-GB"
              options={{ weekday: "short", day: "numeric", month: "short", year: "numeric" }}
            />
          </time>
          <span>{t("overview_good_to_see")}</span>
        </div>
      </div>

      <section className="pm-hero-cta" aria-label="Quick start">
        <div className="pm-hero-cta-copy">
          <h2>{t("hero_rfp_title")}</h2>
          <p>{t("hero_rfp_subtitle")}</p>
          <div className="pm-hero-cta-meta">
            <span className="pm-filetype-badge pm-filetype-badge--pdf">PDF</span>
            <span>Request for Proposal · 3 pages · 245 KB</span>
          </div>
        </div>
        <div className="pm-hero-cta-actions">
          <button
            type="button"
            className="pm-button pm-button--primary pm-hero-primary-btn pm-next-action"
            onClick={onLoadSampleRfp}
          >
            <Sparkles size={16} /> {t("hero_rfp_cta")}
          </button>
          <button type="button" className="pm-button pm-button--outline" onClick={onAddDocument}>
            <Upload size={16} /> {t("hero_upload_cta")}
          </button>
        </div>
      </section>

      <SmartDiscoveryPanel onLoadDocument={onLoadDiscoveredDocument} />

      <section className="pm-kpi-grid" aria-label="Workspace summary">
        <div className="pm-kpi-card">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">{t("metric_docs_label")}</span>
            <div className="pm-kpi-icon-box pm-kpi-icon-box--blue">
              <FileText size={20} />
            </div>
          </div>
          <div className="pm-kpi-value-row">
            <span className="pm-kpi-value">{metrics.upload.documentCount}</span>
          </div>
          <span className="pm-kpi-sub">{t("metric_docs_detail")}</span>
          <span className="pm-kpi-demo-count">
            {t("metric_demo_count", { count: metrics.demo.documentCount })}
          </span>
        </div>

        <div className="pm-kpi-card">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">{t("metric_reqs_label_real")}</span>
            <div className="pm-kpi-icon-box pm-kpi-icon-box--purple">
              <ClipboardCheck size={20} />
            </div>
          </div>
          <div className="pm-kpi-value-row">
            <span className="pm-kpi-value">{metrics.upload.requirementCount}</span>
          </div>
          <span className="pm-kpi-sub">{t("metric_reqs_detail_real")}</span>
          <span className="pm-kpi-demo-count">
            {t("metric_demo_count", { count: metrics.demo.requirementCount })}
          </span>
        </div>

        <div className="pm-kpi-card">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">{t("metric_risks_label")}</span>
            <div className="pm-kpi-icon-box pm-kpi-icon-box--orange">
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="pm-kpi-value-row">
            <span className="pm-kpi-value">{metrics.upload.criticalRiskCount}</span>
          </div>
          <span className="pm-kpi-sub">{t("metric_risks_detail")}</span>
          <span className="pm-kpi-demo-count">
            {t("metric_demo_count", { count: metrics.demo.criticalRiskCount })}
          </span>
        </div>

        <div className="pm-kpi-card">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">{t("metric_pending_label")}</span>
            <div className="pm-kpi-icon-box pm-kpi-icon-box--green">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="pm-kpi-value-row">
            <span className="pm-kpi-value">{metrics.upload.pendingReviewCount}</span>
          </div>
          <span className="pm-kpi-sub">{t("metric_pending_detail")}</span>
          <span className="pm-kpi-demo-count">
            {t("metric_demo_count", { count: metrics.demo.pendingReviewCount })}
          </span>
        </div>
      </section>

      <div className="pm-overview-grid">
        <section className="pm-panel pm-recent-panel">
          <div className="pm-panel-heading">
            <div>
              <h2>{t("overview_recent_title")}</h2>
              <p>{t("overview_recent_subtitle")}</p>
            </div>
            <button className="pm-link-button" type="button" onClick={onOpenProcessing}>
              {t("overview_view_all")} <ArrowRight size={15} />
            </button>
          </div>
          {filteredDocuments.length > 0 ? (
            <div className="pm-table-wrap">
              <table className="pm-table pm-documents-table">
                <thead>
                  <tr>
                    <th>{t("table_col_document")}</th>
                    <th>{t("overview_table_col_project")}</th>
                    <th>{t("overview_table_col_analysed_on")}</th>
                    <th>{t("table_col_status")}</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filteredDocuments.map((document) => {
                    const isPdf = (document.format ?? "pdf") === "pdf";
                    const isDocx = document.format === "docx";
                    const isXlsx = document.format === "xlsx";
                    const statusText =
                      document.source === "demo"
                        ? t("status_prepared_sample")
                        : document.status === "Processing"
                          ? t("status_processing")
                          : document.analysis
                            ? t("status_analyzed")
                            : t("status_not_analyzed");
                    return (
                      <tr
                        key={document.id}
                        onClick={() => onSelectDocument(document.id)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ")
                            onSelectDocument(document.id);
                        }}
                      >
                        <td>
                          <div className="pm-doc-title-group">
                            <span
                              className={`pm-filetype-badge ${
                                isPdf
                                  ? "pm-filetype-badge--pdf"
                                  : isDocx
                                    ? "pm-filetype-badge--docx"
                                    : "pm-filetype-badge--xlsx"
                              }`}
                            >
                              {isPdf ? "PDF" : isDocx ? "W" : "X"}
                            </span>
                            <div className="pm-doc-name-col">
                              <strong>{document.name}</strong>
                              <span
                                className={`pm-badge pm-origin-badge ${
                                  document.source === "demo" ? "pm-badge--amber" : "pm-badge--blue"
                                }`}
                              >
                                {t(
                                  document.source === "demo"
                                    ? "data_origin_demo"
                                    : "data_origin_upload",
                                )}
                              </span>
                              <small>
                                {document.pages.length} {t("toolbar_pages")} ·{" "}
                                {formatBytes(document.size)}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="pm-muted-label">{document.project ?? "—"}</span>
                        </td>
                        <td>
                          <span className="pm-muted-label">
                            {document.source === "demo" ? "—" : (document.analysedOn ?? "—")}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`pm-status-dot-pill ${
                              document.source === "demo" || document.analysis
                                ? "pm-status-dot-pill--analysed"
                                : document.status === "Processing"
                                  ? "pm-status-dot-pill--processing"
                                  : "pm-status-dot-pill--pending"
                            }`}
                          >
                            <span className="pm-dot-indicator" />
                            {statusText}
                          </span>
                        </td>
                        <td>
                          {document.source === "upload" ? (
                            <button
                              className="pm-icon-button"
                              type="button"
                              aria-label={t("doc_delete_menu_aria", { name: document.name })}
                              onClick={(event) => {
                                event.stopPropagation();
                                onDeleteDocument(document);
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : (
                            <button
                              className="pm-icon-button"
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onSelectDocument(document.id);
                              }}
                              aria-label={`Open ${document.name}`}
                            >
                              <MoreHorizontal size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="pm-empty-state">
              <Search size={22} />
              <strong>{t("docs_empty_title")}</strong>
              <span>{t("docs_empty_detail")}</span>
            </div>
          )}
          <div className="pm-panel-foot">
            <span>
              {t("docs_showing", { shown: filteredDocuments.length, total: documents.length })}
            </span>
            <button className="pm-text-button" type="button" onClick={onOpenAnalysis}>
              {t("docs_open_analysis")}
            </button>
          </div>
        </section>

        <aside className="pm-overview-side">
          <div className="pm-quick-upload-card">
            <div className="pm-quick-upload-icon">
              <Upload size={26} />
            </div>
            <h3>{t("upload_tile_title")}</h3>
            <p>{t("upload_tile_detail")}</p>
            <button className="pm-upload-btn-main" type="button" onClick={onAddDocument}>
              {t("upload_tile_cta")}
            </button>
            <span className="pm-quick-upload-footer">{t("upload_supports")}</span>
          </div>

          <section className="pm-activity-feed-card">
            <div className="pm-activity-feed-header">
              <h3>{t("activity_title")}</h3>
              <button type="button" className="pm-link-button" onClick={onOpenAnalysis}>
                {t("overview_view_all")}
              </button>
            </div>
            <ul className="pm-feed-list">
              {visibleActivities.length ? (
                visibleActivities.map((activity) => {
                  const tone = activity.tone ?? "blue";
                  const docName =
                    activity.documentName ??
                    documentNames.get(activity.documentId) ??
                    t("activity_unknown_document");
                  const title = activity.title ?? activityDescription(activity);
                  const timeStr =
                    activity.timeAgo ??
                    new Date(activity.at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                  const FeedIcon =
                    activity.type === "analysis-completed"
                      ? BrainCircuit
                      : activity.type === "document-added"
                        ? FilePlus2
                        : activity.type === "evidence-added"
                          ? FileCheck2
                          : activity.type === "evidence-compared"
                            ? BadgeCheck
                            : activity.type === "review-updated"
                              ? ClipboardCheck
                              : FileText;
                  return (
                    <li key={activity.id} className="pm-feed-item">
                      <span className={`pm-feed-icon pm-feed-icon--${tone}`}>
                        <FeedIcon size={11} strokeWidth={2.2} />
                      </span>
                      <div className="pm-feed-content">
                        <strong>{title}</strong>
                        <span>{docName}</span>
                        <time>{timeStr}</time>
                      </div>
                    </li>
                  );
                })
              ) : (
                <li className="pm-feed-empty">{t("activity_empty")}</li>
              )}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function AnalysisScreen({
  document,
  file,
  analysis,
  findings,
  totalFindings,
  activeFinding,
  activePage,
  pageText,
  sourceLocation,
  activeExcerpt,
  sourceLocations,
  search,
  questionDraft,
  onQuestionDraftChange,
  preference,
  cloudConsent,
  textSource,
  paginationVerified,
  evidenceDocuments,
  evidenceLinks,
  evidenceMatches,
  selectedEvidenceId,
  selectedRequirementId,
  evidenceCloudConsent,
  isAddingEvidence,
  isComparingEvidence,
  evidenceComparisonProgress,
  evidenceComparisonError,
  onSelectFilter,
  onSelectSource,
  onSelectRequirement,
  onSelectEvidence,
  onUploadEvidence,
  onLinkEvidence,
  onUnlinkEvidence,
  onCompareEvidence,
  onEvidenceCloudConsentChange,
  onOpenProcessing,
  onRequestOcr,
  onModelResponse,
  voiceInputEnabled,
  answerSpeechEnabled,
  onExport,
  decision,
  onSaveDecision,
  onClearDecision,
  aiProvider,
  readingAnalysisMode,
  onReadingAnalysisModeChange,
}: {
  document: DocumentRecord;
  file: File | null;
  analysis: Analysis | undefined;
  findings: Finding[];
  totalFindings: number;
  activeFinding: string;
  activePage: number;
  pageText: string;
  sourceLocation: string;
  activeExcerpt: string | null;
  sourceLocations: string[];
  search: string;
  questionDraft: string;
  onQuestionDraftChange: (draft: string) => void;
  preference: InferencePreference | null;
  cloudConsent: boolean;
  textSource: DocumentTextSource | null;
  paginationVerified: boolean;
  evidenceDocuments: SupportingEvidenceDocument[];
  evidenceLinks: RequirementEvidenceLink[];
  evidenceMatches: EvidenceMatch[];
  selectedEvidenceId: string;
  selectedRequirementId: string;
  evidenceCloudConsent: boolean;
  isAddingEvidence: boolean;
  isComparingEvidence: boolean;
  evidenceComparisonProgress: string;
  evidenceComparisonError: string;
  onSelectFilter: (filter: string) => void;
  onSelectSource: (index: number, excerpt: string | null, requirementId?: string) => void;
  onSelectRequirement: (id: string) => void;
  onSelectEvidence: (id: string) => void;
  onUploadEvidence: (file: File) => void;
  onLinkEvidence: (requirementId: string, evidenceDocumentId: string) => void;
  onUnlinkEvidence: (linkId: string) => void;
  onCompareEvidence: (requirementId: string, evidenceDocumentId: string) => void;
  onEvidenceCloudConsentChange: (checked: boolean) => void;
  onOpenProcessing: () => void;
  onRequestOcr: () => void;
  onModelResponse: (source: InferenceSource) => void;
  voiceInputEnabled: boolean;
  answerSpeechEnabled: boolean;
  onExport: () => void;
  decision: BidDecision | undefined;
  onSaveDecision: (decision: BidDecision) => Promise<void>;
  onClearDecision: () => Promise<void>;
  aiProvider?: import("@/lib/preferences").AiProvider;
  readingAnalysisMode: boolean;
  onReadingAnalysisModeChange: (open: boolean) => void;
}) {
  const t = useT();
  const formatDate = useLocalDateFormatter();
  const [activeTab, setActiveTab] = useState<"analysis" | "summary" | "qa" | "compare" | "checks">(
    "analysis",
  );
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [mobileTab, setMobileTab] = useState<"pdf" | "findings">("findings");
  const [analysisPanelOpen, setAnalysisPanelOpen] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [readingMode, setReadingMode] = useState(false);
  const [fitMode, setFitMode] = useState<"none" | "width" | "page">("none");
  const immersiveScrollRef = useRef<HTMLDivElement | null>(null);
  const splitScrollRef = useRef<HTMLDivElement | null>(null);
  const splitDragRef = useRef(false);
  const splitWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const [pdfPaneRatio, setPdfPaneRatio] = useState(58);
  const findingsPanelRef = useRef<HTMLElement | null>(null);
  const splitAnalysisScrollRef = useRef<number | null>(null);
  const readingDialogRef = useRef<HTMLDialogElement | null>(null);
  const format = document.format ?? "pdf";
  const termSourceLocations = useMemo(
    () =>
      document.sourceLocations ??
      document.pages.map((_, index) =>
        format === "pdf" ? `Page ${index + 1}` : `Source segment ${index + 1}`,
      ),
    [document.pages, document.sourceLocations, format],
  );
  const hasPdfPagination = format === "pdf" && paginationVerified;
  const canNavigateSources = document.pages.length > 1;
  const sourceFile = format === "pdf" && hasPdfPagination ? file : null;

  function handleSourceSelection(index: number, excerpt: string | null, requirementId?: string) {
    onSelectSource(index, excerpt, requirementId);
    if (readingAnalysisMode) {
      requestAnimationFrame(() =>
        splitScrollRef.current
          ?.querySelector(`[data-page="${index}"]`)
          ?.scrollIntoView({ block: "start" }),
      );
    }
  }

  function resizeReadingSplit(clientX: number) {
    const bounds = splitWorkspaceRef.current?.getBoundingClientRect();
    if (!bounds?.width) return;
    setPdfPaneRatio(Math.max(32, Math.min(72, ((clientX - bounds.left) / bounds.width) * 100)));
  }

  function openFullscreenReader() {
    if (!sourceFile) return;
    // Remember where the reader was in the analysis column, so coming back
    // from the fullscreen PDF restores the split exactly as it was.
    if (readingAnalysisMode) {
      splitAnalysisScrollRef.current = findingsPanelRef.current?.scrollTop ?? null;
    }
    onReadingAnalysisModeChange(false);
    setFitMode("none");
    setReadingMode(true);
  }

  function openSplitReader() {
    setReadingMode(false);
    onReadingAnalysisModeChange(true);
    const savedScroll = splitAnalysisScrollRef.current;
    splitAnalysisScrollRef.current = null;
    requestAnimationFrame(() => {
      if (savedScroll !== null && findingsPanelRef.current) {
        findingsPanelRef.current.scrollTop = savedScroll;
      }
      splitScrollRef.current
        ?.querySelector(`[data-page="${activePage}"]`)
        ?.scrollIntoView({ block: "start" });
    });
  }

  useEffect(() => {
    if (!readingMode) return;
    const dialog = readingDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    return () => {
      if (!dialog?.open) return;
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    };
  }, [readingMode]);

  function downloadOriginal() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = globalThis.document.createElement("a");
    link.href = url;
    link.download = document.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function goToReaderPage(page: number) {
    onSelectSource(page, null);
    immersiveScrollRef.current
      ?.querySelector(`[data-page="${page}"]`)
      ?.scrollIntoView({ block: "start" });
  }

  function updateReaderPageFromScroll() {
    const pages = immersiveScrollRef.current?.querySelectorAll<HTMLElement>(".pm-immersive-page");
    if (!pages?.length) return;
    const scrollTop = immersiveScrollRef.current?.getBoundingClientRect().top ?? 0;
    let nearestPage = activePage;
    let nearestDistance = Number.POSITIVE_INFINITY;
    pages.forEach((page, index) => {
      const distance = Math.abs(page.getBoundingClientRect().top - scrollTop);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestPage = index + 1;
      }
    });
    if (nearestPage !== activePage) onSelectSource(nearestPage, null);
  }

  function updateSplitPageFromScroll() {
    const pages = splitScrollRef.current?.querySelectorAll<HTMLElement>(".pm-immersive-page");
    if (!pages?.length) return;
    const scrollTop = splitScrollRef.current?.getBoundingClientRect().top ?? 0;
    let nearestPage = activePage;
    let nearestDistance = Number.POSITIVE_INFINITY;
    pages.forEach((page, index) => {
      const distance = Math.abs(page.getBoundingClientRect().top - scrollTop);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestPage = index + 1;
      }
    });
    if (nearestPage !== activePage) onSelectSource(nearestPage, null);
  }
  const filterOptions = [
    { id: "all", label: t("filter_all"), count: totalFindings },
    {
      id: "requirement",
      label: t("filter_requirements"),
      count: analysis?.requirements.length ?? 0,
    },
    { id: "deadline", label: t("filter_deadlines"), count: analysis?.deadlines.length ?? 0 },
    {
      id: "specification",
      label: t("filter_specifications"),
      count: analysis?.specifications.length ?? 0,
    },
    { id: "risk", label: t("filter_risks"), count: analysis?.risks.length ?? 0 },
    {
      id: "missing",
      label: t("filter_missing"),
      count: (analysis?.missing.length ?? 0) + (analysis?.inconsistencies.length ?? 0),
    },
  ];
  const panelToggle = (
    <div className="pm-analysis-panel-controls">
      <button
        type="button"
        className="pm-panel-toggle"
        aria-controls="pm-analysis-side-panel"
        aria-expanded={analysisPanelOpen}
        onClick={() => setAnalysisPanelOpen((open) => !open)}
      >
        {analysisPanelOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
        {t(analysisPanelOpen ? "analysis_panel_hide" : "analysis_panel_show")}
      </button>
    </div>
  );

  if (!analysis) {
    if (document.pages.some((page) => page.trim())) {
      return (
        <div className={`pm-analysis-screen${readingAnalysisMode ? " is-reading-analysis" : ""}`}>
          {panelToggle}
          <div className={`pm-analysis-layout${analysisPanelOpen ? "" : " is-panel-collapsed"}`}>
            <section className="pm-panel pm-source-panel">
              <div className="pm-panel-heading pm-source-heading">
                <div>
                  <h2>{t("source_panel_title")}</h2>
                  <p>
                    {format !== "pdf"
                      ? t("source_office_document")
                      : textSource === "llamaparse"
                        ? paginationVerified
                          ? t("source_llamaparse_paginated")
                          : t("source_llamaparse_unpaginated")
                        : t("source_pdfjs")}
                  </p>
                </div>
                <div className="pm-page-controls">
                  {canNavigateSources && (
                    <button
                      type="button"
                      className="pm-icon-button"
                      aria-label={t("source_prev_page")}
                      disabled={activePage <= 1}
                      onClick={() => handleSourceSelection(activePage - 1, null)}
                    >
                      <ChevronLeft size={17} />
                    </button>
                  )}
                  <span>
                    {hasPdfPagination
                      ? t("source_page_of", { page: activePage, total: document.pages.length })
                      : sourceLocation}
                  </span>
                  {canNavigateSources && (
                    <button
                      type="button"
                      className="pm-icon-button"
                      aria-label={t("source_next_page")}
                      disabled={activePage >= document.pages.length}
                      onClick={() => handleSourceSelection(activePage + 1, null)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>
              </div>
              <SourceDocumentViewer
                file={sourceFile}
                format={format}
                name={document.name}
                pageText={pageText}
                pageNumber={activePage}
                pageCount={document.pages.length}
                sourceLocation={sourceLocation}
                excerpt={activeExcerpt}
              />
            </section>
            <div id="pm-analysis-side-panel" hidden={!analysisPanelOpen}>
              <DocumentQaPanel
                key={document.id}
                documentName={document.name}
                pages={document.pages}
                format={format}
                sourceLocations={sourceLocations}
                draft={questionDraft}
                onDraftChange={onQuestionDraftChange}
                preference={preference}
                cloudConsent={cloudConsent}
                paginationVerified={hasPdfPagination}
                onOpenProcessing={onOpenProcessing}
                onSelectPage={(index, excerpt) => handleSourceSelection(index, excerpt ?? null)}
                onModelResponse={onModelResponse}
                voiceInputEnabled={voiceInputEnabled}
                answerSpeechEnabled={answerSpeechEnabled}
                {...(aiProvider !== undefined ? { aiProvider } : {})}
              />
            </div>
          </div>
        </div>
      );
    }
    return <EmptyAnalysis onOpenProcessing={onOpenProcessing} />;
  }
  const processingSource = analysisProcessingSource(analysis);

  return (
    <div className={`pm-analysis-screen${readingAnalysisMode ? " is-reading-analysis" : ""}`}>
      {readingAnalysisMode && (
        <div className="pm-analysis-reading-toolbar" aria-label={t("source_reading_analysis")}>
          <div className="pm-reading-title">
            <FileText size={17} aria-hidden="true" />
            <strong title={document.name}>{document.name}</strong>
            <span className="pm-reading-badge">{t("source_reading_analysis")}</span>
          </div>
          <div className="pm-reading-controls">
            <button
              type="button"
              className="pm-reading-mode-switch"
              onClick={() => onReadingAnalysisModeChange(false)}
            >
              {t("source_standard_analysis")}
            </button>
            <button
              type="button"
              className="pm-reading-mode-switch"
              disabled={!sourceFile}
              onClick={openFullscreenReader}
            >
              <Maximize2 size={14} /> {t("source_fullscreen_pdf")}
            </button>
          </div>
        </div>
      )}
      {/* Document header */}
      <div className="pm-doc-subheader-aligned">
        <div className="pm-doc-sub-left">
          <span className="pm-file-icon pm-file-icon--large">
            <FileText size={20} />
          </span>
          <div>
            <h2>{document.name}</h2>
            <div className="pm-doc-sub-meta">
              <span>
                {document.source === "demo"
                  ? t("toolbar_fictional_sample")
                  : format === "pdf"
                    ? t("toolbar_pdf_document")
                    : format === "docx"
                      ? t("toolbar_docx_document")
                      : t("toolbar_xlsx_document")}
              </span>
              <span>·</span>
              <span>
                {hasPdfPagination
                  ? `${document.pages.length} ${t("toolbar_pages")}`
                  : `${document.pages.length} ${t("toolbar_source_sections")}`}
              </span>
              <span>·</span>
              <span>{formatBytes(document.size)}</span>
              <Badge tone={modeSourceTone(processingSource)}>
                {modeLabel(processingSource, t)}
              </Badge>
              {textSource === "llamaparse" && (
                <Badge tone="amber">{t("toolbar_llamaparse_badge")}</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="pm-doc-sub-actions">
          {format === "pdf" && (
            <button
              className="pm-button pm-button--outline"
              type="button"
              onClick={() => onReadingAnalysisModeChange(true)}
            >
              <Columns2 size={16} aria-hidden="true" /> {t("source_reading_analysis")}
            </button>
          )}
          <button className="pm-button pm-button--dark" type="button" onClick={onExport}>
            <ArrowDownToLine size={16} /> {t("toolbar_export_json")}
          </button>
        </div>
      </div>

      {/* A prepared (mode "demo") analysis is already labelled by the workspace demo banner. */}
      {document.source === "demo" && analysis.mode !== "demo" && (
        <div className="pm-inline-warning">
          <Sparkles size={16} />
          <span>{t("warning_demo_ai")}</span>
        </div>
      )}

      {document.source === "upload" && (
        <div className="pm-inline-warning" role="note">
          <Calendar size={16} />
          <span>
            {t("analysis_saved_result", {
              date: formatDate(analysis.generatedAt, { kind: "datetime" }),
              mode: modeLabel(processingSource, t),
            })}
          </span>
          <button
            type="button"
            className="pm-button pm-button--outline"
            style={{ marginLeft: "auto", flexShrink: 0 }}
            onClick={onOpenProcessing}
          >
            {t("empty_analysis_cta")}
          </button>
        </div>
      )}

      {textSource === "llamaparse" && !paginationVerified && (
        <div className="pm-inline-warning" role="status">
          <AlertCircle size={16} />
          <span>{t("warning_llamaparse_no_pages")}</span>
        </div>
      )}

      <AnalysisCompletenessWarning
        pages={analysis.limitations?.insufficientTextPages ?? []}
        onReviewOcr={onRequestOcr}
      />

      {/* Summary strip — collapsible */}
      <section className="pm-summary-strip">
        <div className="pm-summary-icon">
          <Sparkles size={18} />
        </div>
        <div className="pm-summary-body">
          <strong>{t("summary_title")}</strong>
          <p className={summaryExpanded ? "" : "pm-summary-clamp"}>{analysis.summary}</p>
          {analysis.summary && analysis.summary.length > 160 && (
            <button
              type="button"
              className="pm-summary-toggle"
              onClick={() => setSummaryExpanded((v) => !v)}
            >
              {summaryExpanded ? t("summary_show_less") : t("summary_show_more")}
            </button>
          )}
        </div>
        <div className="pm-summary-meta">
          <span>{analysis.engine}</span>
          <small>
            <LocalDate value={analysis.generatedAt} />
          </small>
        </div>
      </section>

      {/* Mobile tab switcher (< 900 px) */}
      <div className="pm-analysis-mobile-tabs" role="tablist" aria-label="Analysis panels">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "pdf"}
          className={`pm-analysis-mobile-tab${mobileTab === "pdf" ? " is-active" : ""}`}
          onClick={() => setMobileTab("pdf")}
        >
          <FileText size={14} /> PDF
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "findings"}
          className={`pm-analysis-mobile-tab${mobileTab === "findings" ? " is-active" : ""}`}
          onClick={() => setMobileTab("findings")}
        >
          <ScrollText size={14} /> {t("filter_all")}
        </button>
      </div>

      {/* Split-screen layout */}
      {panelToggle}
      <div
        ref={readingAnalysisMode ? splitWorkspaceRef : undefined}
        className={`pm-analysis-layout${analysisPanelOpen ? "" : " is-panel-collapsed"} pm-analysis-layout--mobile-${mobileTab}${readingAnalysisMode ? " pm-analysis-layout--reading-analysis" : ""}`}
        style={
          readingAnalysisMode
            ? {
                gridTemplateColumns: `minmax(0, ${pdfPaneRatio}fr) 8px minmax(0, ${100 - pdfPaneRatio}fr)`,
              }
            : undefined
        }
      >
        {/* Left: source viewer */}
        <section
          className={`pm-panel pm-source-panel pm-analysis-mobile-panel--pdf${readingAnalysisMode ? " is-reading-analysis" : ""}`}
        >
          {/* Viewer toolbar */}
          <div className="pm-viewer-toolbar">
            <div className="pm-toolbar-group">
              <button
                type="button"
                className="pm-toolbar-icon-btn"
                aria-label={t("source_prev_page")}
                disabled={activePage <= 1}
                onClick={() => handleSourceSelection(activePage - 1, null)}
              >
                <ChevronLeft size={15} />
              </button>
              <span className="pm-page-counter-pill">
                {hasPdfPagination
                  ? t("source_page_of", { page: activePage, total: document.pages.length })
                  : sourceLocation}
              </span>
              <button
                type="button"
                className="pm-toolbar-icon-btn"
                aria-label={t("source_next_page")}
                disabled={activePage >= document.pages.length}
                onClick={() => handleSourceSelection(activePage + 1, null)}
              >
                <ChevronRight size={15} />
              </button>
            </div>
            <div className="pm-toolbar-group">
              <button
                type="button"
                className="pm-toolbar-icon-btn"
                aria-label={t("source_zoom_out")}
                disabled={zoom <= 50}
                onClick={() => setZoom((value) => Math.max(50, value - 10))}
              >
                <ZoomOut size={14} />
              </button>
              <span className="pm-zoom-pill">{zoom}%</span>
              <button
                type="button"
                className="pm-toolbar-icon-btn"
                aria-label={t("source_zoom_in")}
                disabled={zoom >= 200}
                onClick={() => setZoom((value) => Math.min(200, value + 10))}
              >
                <ZoomIn size={14} />
              </button>
              {sourceFile && (
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_expand")}
                  onClick={openFullscreenReader}
                >
                  <Maximize2 size={14} />
                </button>
              )}
            </div>
          </div>
          <div
            className={`pm-source-display${readingAnalysisMode ? " is-reading-analysis" : ""}`}
            ref={readingAnalysisMode ? splitScrollRef : undefined}
            onScroll={readingAnalysisMode ? updateSplitPageFromScroll : undefined}
          >
            <SourceDocumentViewer
              file={sourceFile}
              format={format}
              name={document.name}
              pageText={pageText}
              pageNumber={activePage}
              pageCount={document.pages.length}
              sourceLocation={sourceLocation}
              excerpt={activeExcerpt}
              zoom={zoom}
              immersive={readingAnalysisMode}
              fitMode={readingAnalysisMode ? "width" : "none"}
            />
          </div>
          {/* Thumbnail strip */}
          {document.pages.length > 1 && (
            <div className="pm-thumbnail-strip">
              {document.pages.slice(0, 8).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`pm-thumb-box${activePage === idx + 1 ? " is-active" : ""}`}
                  onClick={() => handleSourceSelection(idx + 1, null)}
                  aria-label={`Page ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              ))}
              {document.pages.length > 8 && (
                <span className="pm-zoom-pill">+{document.pages.length - 8}</span>
              )}
            </div>
          )}
        </section>

        {readingAnalysisMode && (
          <div
            className="pm-reading-splitter"
            role="separator"
            aria-label={t("source_resize_panels")}
            aria-orientation="vertical"
            aria-valuemin={32}
            aria-valuemax={72}
            aria-valuenow={Math.round(pdfPaneRatio)}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") setPdfPaneRatio((ratio) => Math.max(32, ratio - 2));
              if (event.key === "ArrowRight") setPdfPaneRatio((ratio) => Math.min(72, ratio + 2));
            }}
            onPointerDown={(event) => {
              splitDragRef.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (splitDragRef.current) resizeReadingSplit(event.clientX);
            }}
            onPointerUp={(event) => {
              splitDragRef.current = false;
              event.currentTarget.releasePointerCapture(event.pointerId);
            }}
            onPointerCancel={() => {
              splitDragRef.current = false;
            }}
          />
        )}

        {/* Right: tabbed analysis panel */}
        <section
          id="pm-analysis-side-panel"
          ref={findingsPanelRef}
          className="pm-findings-panel pm-analysis-mobile-panel--findings"
          hidden={!analysisPanelOpen}
        >
          {/* Tabs */}
          <div className="pm-analysis-tabs-header">
            {(["analysis", "summary", "qa", "compare", "checks"] as const).map((tab) => {
              const tabLabel =
                tab === "analysis"
                  ? "Analysis"
                  : tab === "summary"
                    ? "Summary"
                    : tab === "qa"
                      ? "Q&A"
                      : tab === "compare"
                        ? "Compare"
                        : t("analysis_tab_checks");
              return (
                <button
                  key={tab}
                  type="button"
                  className={`pm-analysis-tab-btn${activeTab === tab ? " is-active" : ""}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab === "analysis" && <ScrollText size={14} />}
                  {tab === "summary" && <Sparkles size={14} />}
                  {tab === "qa" && <CircleHelp size={14} />}
                  {tab === "compare" && <Table2 size={14} />}
                  {tab === "checks" && <ClipboardCheck size={14} />}
                  {tabLabel}
                </button>
              );
            })}
          </div>

          {activeTab === "analysis" && (
            <>
              {/* Filter chips */}
              <div
                className="pm-filter-row pm-filter-row--wrap"
                aria-label="Filter findings"
                style={{ padding: "10px 12px 0" }}
              >
                {filterOptions.map((option) => (
                  <button
                    type="button"
                    aria-pressed={activeFinding === option.id}
                    className={`pm-filter-chip${activeFinding === option.id ? " is-selected" : ""}`}
                    key={option.id}
                    onClick={() => onSelectFilter(option.id)}
                  >
                    {option.label}
                    <span>{option.count}</span>
                  </button>
                ))}
              </div>

              <div className="pm-findings-list">
                {findings.length ? (
                  findings.map((finding) => {
                    const conf = finding.confidence ?? 0;
                    const confTag = conf >= 0.8 ? "green" : conf >= 0.6 ? "yellow" : "orange";
                    return (
                      <article className="pm-finding-card-clean" key={finding.id}>
                        <div className="pm-finding-card-meta">
                          <Badge
                            tone={
                              finding.kind === "Risk"
                                ? finding.severity === "Critical" || finding.severity === "High"
                                  ? "red"
                                  : "amber"
                                : finding.kind === "Missing information"
                                  ? "amber"
                                  : "blue"
                            }
                          >
                            {finding.kind}
                          </Badge>
                          {finding.severity && (
                            <Badge
                              tone={
                                finding.severity === "Critical" || finding.severity === "High"
                                  ? "red"
                                  : "amber"
                              }
                            >
                              {finding.severity}
                            </Badge>
                          )}
                          {finding.confidence !== undefined && (
                            <span className={`pm-confidence-tag pm-confidence-tag--${confTag}`}>
                              {Math.round(finding.confidence * 100)}%
                            </span>
                          )}
                        </div>
                        <h5>{finding.title}</h5>
                        {finding.excerpt && <blockquote>"{finding.excerpt}"</blockquote>}
                        <div className="pm-finding-meta" style={{ marginTop: "8px" }}>
                          {finding.sourceIndex !== null ? (
                            <button
                              className="pm-page-link"
                              type="button"
                              onClick={() => {
                                if (finding.sourceIndex !== null) {
                                  handleSourceSelection(
                                    finding.sourceIndex,
                                    finding.excerpt,
                                    finding.kind === "Requirement" ? finding.id : undefined,
                                  );
                                }
                              }}
                            >
                              <FileText size={13} />{" "}
                              {finding.page !== null
                                ? t("finding_page", { page: finding.page })
                                : (finding.sourceLocation ??
                                  `Source section ${finding.sourceIndex}`)}
                            </button>
                          ) : (
                            <span className="pm-muted-label">{t("finding_no_source_page")}</span>
                          )}
                          <EvidenceStatus
                            evidence={{
                              page: finding.page,
                              excerpt: finding.excerpt,
                              verified: finding.verified,
                              sourceIndex: finding.sourceIndex,
                              sourceLocation: finding.sourceLocation,
                            }}
                          />
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="pm-empty-state">
                    <Filter size={22} />
                    <strong>
                      {search ? t("findings_empty_search") : t("findings_empty_category")}
                    </strong>
                    <span>{t("findings_empty_hint")}</span>
                  </div>
                )}
              </div>
              <div className="pm-human-review-note">
                <CircleHelp size={16} />
                <span>{t("findings_disclaimer")}</span>
              </div>
            </>
          )}

          {activeTab === "summary" && (
            <div style={{ padding: "16px" }}>
              <section className="pm-inference-report" aria-label="Analysis run status">
                <div className="pm-inference-report-heading">
                  <strong>{t("inference_title")}</strong>
                  <Badge tone={modeSourceTone(processingSource)}>
                    {t("inference_processing_source")} {modeLabel(processingSource, t)}
                  </Badge>
                </div>
                <dl>
                  <div>
                    <dt>{t("inference_firebase_label")}</dt>
                    <dd>
                      {processingSource === "demo"
                        ? t("inference_firebase_not_used")
                        : processingSource
                          ? t("inference_response_received")
                          : t("mode_source_unknown")}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("inference_model_label")}</dt>
                    <dd>{analysis.model ?? analysis.engine}</dd>
                  </div>
                  <div>
                    <dt>{t("inference_evidence_label")}</dt>
                    <dd>{t("inference_evidence_value")}</dd>
                  </div>
                  <div>
                    <dt>{t("inference_demo_label")}</dt>
                    <dd>{document.source === "demo" ? t("inference_yes") : t("inference_no")}</dd>
                  </div>
                </dl>
              </section>
            </div>
          )}

          {activeTab === "qa" && (
            <DocumentQaPanel
              key={document.id}
              documentName={document.name}
              pages={document.pages}
              format={format}
              sourceLocations={sourceLocations}
              draft={questionDraft}
              onDraftChange={onQuestionDraftChange}
              preference={preference}
              cloudConsent={cloudConsent}
              paginationVerified={hasPdfPagination}
              onOpenProcessing={onOpenProcessing}
              onSelectPage={(index, excerpt) => handleSourceSelection(index, excerpt ?? null)}
              onModelResponse={onModelResponse}
              voiceInputEnabled={voiceInputEnabled}
              answerSpeechEnabled={answerSpeechEnabled}
              {...(aiProvider !== undefined ? { aiProvider } : {})}
            />
          )}

          {activeTab === "compare" && (
            <EvidenceComparisonPanel
              tenderDocumentId={document.id}
              requirements={analysis.requirements}
              selectedRequirementId={selectedRequirementId}
              evidenceDocuments={evidenceDocuments}
              links={evidenceLinks}
              matches={evidenceMatches}
              selectedEvidenceId={selectedEvidenceId}
              preference={preference}
              cloudConsent={evidenceCloudConsent}
              isAddingEvidence={isAddingEvidence}
              isComparing={isComparingEvidence}
              progress={evidenceComparisonProgress}
              error={evidenceComparisonError}
              demo={document.source === "demo"}
              onSelectRequirement={onSelectRequirement}
              onSelectEvidence={onSelectEvidence}
              onUpload={onUploadEvidence}
              onLink={onLinkEvidence}
              onUnlink={onUnlinkEvidence}
              onCompare={onCompareEvidence}
              onCloudConsentChange={onEvidenceCloudConsentChange}
            />
          )}

          {activeTab === "checks" && (
            <AnalysisChecksPanel
              key={document.id}
              documentId={document.id}
              pages={document.pages}
              sourceLocations={termSourceLocations}
              decision={decision}
              onSelectSource={(index, excerpt) => {
                handleSourceSelection(index, excerpt);
                setMobileTab("pdf");
              }}
              onSaveDecision={onSaveDecision}
              onClearDecision={onClearDecision}
            />
          )}
        </section>
      </div>
      {readingMode &&
        format === "pdf" &&
        createPortal(
          <dialog
            ref={readingDialogRef}
            className="pm-reading-mode"
            aria-label={t("source_reading_mode")}
            onClose={() => setReadingMode(false)}
            onCancel={() => setReadingMode(false)}
          >
            <header className="pm-reading-toolbar">
              <div className="pm-reading-title">
                <FileText size={18} aria-hidden="true" />
                <h1 title={document.name}>{document.name}</h1>
                <span className="pm-reading-badge">{t("source_reading_mode")}</span>
              </div>
              <div className="pm-reading-controls">
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_prev_page")}
                  disabled={activePage <= 1}
                  onClick={() => goToReaderPage(activePage - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <span className="pm-page-counter-pill">
                  {t("source_page_of", { page: activePage, total: document.pages.length })}
                </span>
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_next_page")}
                  disabled={activePage >= document.pages.length}
                  onClick={() => goToReaderPage(activePage + 1)}
                >
                  <ChevronRight size={17} />
                </button>
                <span className="pm-reading-divider" />
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_zoom_out")}
                  disabled={zoom <= 50}
                  onClick={() => {
                    setFitMode("none");
                    setZoom((value) => Math.max(50, value - 10));
                  }}
                >
                  <ZoomOut size={16} />
                </button>
                <span className="pm-zoom-pill">{zoom}%</span>
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_zoom_in")}
                  disabled={zoom >= 200}
                  onClick={() => {
                    setFitMode("none");
                    setZoom((value) => Math.min(200, value + 10));
                  }}
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  className={`pm-reading-fit${fitMode === "width" ? " is-active" : ""}`}
                  aria-label={t("source_fit_width")}
                  onClick={() => setFitMode("width")}
                >
                  <Maximize2 size={15} />
                  <span>{t("source_fit_width")}</span>
                </button>
                <button
                  type="button"
                  className={`pm-reading-fit${fitMode === "page" ? " is-active" : ""}`}
                  aria-label={t("source_fit_page")}
                  onClick={() => setFitMode("page")}
                >
                  <Maximize size={15} />
                  <span>{t("source_fit_page")}</span>
                </button>
                <button type="button" className="pm-reading-fit" onClick={openSplitReader}>
                  <Columns2 size={15} />
                  <span>{t("source_reading_analysis")}</span>
                </button>
                <button
                  type="button"
                  className="pm-toolbar-icon-btn"
                  aria-label={t("source_download")}
                  disabled={!file}
                  onClick={downloadOriginal}
                >
                  <FileDown size={17} />
                </button>
                <button
                  type="button"
                  className="pm-reading-close"
                  aria-label={t("source_close_reading_mode")}
                  onClick={() => setReadingMode(false)}
                >
                  <X size={17} />
                  <span>{t("source_close_reading_mode")}</span>
                </button>
              </div>
            </header>
            <div
              className="pm-reading-scroll"
              ref={immersiveScrollRef}
              onScroll={updateReaderPageFromScroll}
            >
              <SourceDocumentViewer
                file={sourceFile}
                format={format}
                name={document.name}
                pageText={pageText}
                pageNumber={activePage}
                pageCount={document.pages.length}
                sourceLocation={sourceLocation}
                excerpt={null}
                zoom={zoom}
                immersive
                fitMode={fitMode}
              />
            </div>
          </dialog>,
          globalThis.document.body,
        )}
    </div>
  );
}

function SourceEvidencePanel({
  mode,
  reviews,
  selectedRequirement,
  onClose,
  onUpdateReview,
}: {
  mode: "column" | "dialog";
  document: DocumentRecord;
  reviews: Record<string, Review>;
  selectedRequirement: Analysis["requirements"][number] | undefined;
  onClose: () => void;
  onUpdateReview: (id: string, patch: Partial<Review>) => void;
}) {
  const t = useT();
  const panel = (
    <aside className="pm-source-drawer" aria-label={t("evidence_panel_title")}>
      <div className="pm-source-drawer-head">
        <h3>{t("evidence_panel_title")}</h3>
        <button
          type="button"
          className="pm-source-drawer-close"
          aria-label={t("evidence_panel_close")}
          onClick={onClose}
        >
          <X size={15} />
        </button>
      </div>
      {selectedRequirement ? (
        <>
          <div className="pm-drawer-doc-badge">
            <span style={{ fontWeight: 700, color: "var(--pm-ink)", fontSize: "0.8rem" }}>
              {selectedRequirement.description.slice(0, 60)}
              {selectedRequirement.description.length > 60 ? "..." : ""}
            </span>
            <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
              <Badge tone="purple">
                {(() => {
                  const key = categoryKey(selectedRequirement.category);
                  return key ? t(key) : selectedRequirement.category;
                })()}
              </Badge>
              {selectedRequirement.evidence.page && (
                <Badge tone="blue">
                  {t("evidence_page_badge", { page: selectedRequirement.evidence.page })}
                </Badge>
              )}
            </div>
          </div>
          {selectedRequirement.evidence.excerpt ? (
            <div className="pm-extracted-ai-box">
              <div className="pm-extracted-ai-header">
                <span>{t("source_panel_title")}</span>
                <EvidenceStatus evidence={selectedRequirement.evidence} />
              </div>
              <p>"{selectedRequirement.evidence.excerpt}"</p>
            </div>
          ) : (
            <div className="pm-evidence-missing">{t("evidence_no_excerpt")}</div>
          )}
          <label className="pm-notes-label">
            {t("evidence_notes_label")}
            <textarea
              value={reviews[selectedRequirement.id]?.notes ?? ""}
              onChange={(e) =>
                onUpdateReview(selectedRequirement.id, { notes: e.currentTarget.value })
              }
              placeholder={t("evidence_notes_placeholder")}
              rows={4}
            />
          </label>
        </>
      ) : (
        <div className="pm-empty-inline">{t("evidence_select_hint")}</div>
      )}
    </aside>
  );
  if (mode === "dialog") {
    return (
      <div
        className="pm-evidence-dialog-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={t("evidence_panel_title")}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {panel}
      </div>
    );
  }
  return panel;
}
function DeleteDocumentDialog({
  document,
  projectLinkCount,
  onConfirm,
  onCancel,
}: {
  document: DocumentRecord;
  projectLinkCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  return createPortal(
    <div
      className="pm-evidence-dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pm-delete-doc-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="pm-delete-doc-modal">
        <div className="pm-delete-doc-modal-head">
          <h3 id="pm-delete-doc-title">{t("doc_delete_dialog_title")}</h3>
          <button
            type="button"
            className="pm-source-drawer-close"
            aria-label={t("doc_delete_cancel")}
            onClick={onCancel}
          >
            <X size={15} />
          </button>
        </div>
        <p className="pm-delete-doc-modal-body">
          {t("doc_delete_dialog_body", { name: document.name })}
        </p>
        {projectLinkCount > 0 && (
          <p className="pm-delete-doc-modal-warn">
            <AlertTriangle size={13} aria-hidden="true" />
            {t("doc_delete_dialog_projects", { count: projectLinkCount })}
          </p>
        )}
        <div className="pm-delete-doc-modal-actions">
          <button type="button" className="pm-button pm-button--outline" onClick={onCancel}>
            {t("doc_delete_cancel")}
          </button>
          <button
            type="button"
            className="pm-button pm-button--primary pm-delete-doc-modal-confirm"
            onClick={onConfirm}
          >
            <Trash2 size={15} aria-hidden="true" /> {t("doc_delete_confirm")}
          </button>
        </div>
      </div>
    </div>,
    window.document.body,
  );
}

function AnalysisProgressBar({ detail }: { detail: string }) {
  const STEPS = ["Extracting text", "Preparing model", "Analyzing sections", "Verifying evidence"];
  const stepIndex = detail.toLowerCase().includes("extract")
    ? 0
    : detail.toLowerCase().includes("prepar") || detail.toLowerCase().includes("download")
      ? 1
      : detail.toLowerCase().includes("analyz") || detail.toLowerCase().includes("section")
        ? 2
        : detail.toLowerCase().includes("verif")
          ? 3
          : 1;
  const pct = Math.round(((stepIndex + 0.5) / STEPS.length) * 100);
  return (
    <div className="pm-progress-bar-wrap" role="status" aria-live="polite">
      <div className="pm-progress-bar-label">
        <span>
          <LoaderCircle size={14} className="pm-spin" />
          {detail}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="pm-progress-bar-track">
        <div className="pm-progress-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="pm-progress-steps">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={`pm-progress-step${
              i < stepIndex ? " is-done" : i === stepIndex ? " is-active" : ""
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function EmptyAnalysis({ onOpenProcessing }: { onOpenProcessing: () => void }) {
  const t = useT();
  return (
    <section className="pm-panel pm-empty-analysis">
      <div className="pm-empty-illustration">
        <FilePlus2 size={30} />
      </div>
      <h2>{t("empty_analysis_title")}</h2>
      <p>{t("empty_analysis_detail")}</p>
      <button className="pm-button pm-button--primary" type="button" onClick={onOpenProcessing}>
        {t("empty_analysis_cta")} <ArrowRight size={16} />
      </button>
    </section>
  );
}

export function ComplianceScreen({
  analysis,
  document,
  reviews,
  search,
  selectedRequirement,
  selectedRequirementId,
  onSelectRequirement,
  onUpdateReview,
  onExport,
  onOpenProcessing,
}: {
  analysis: Analysis | undefined;
  document: DocumentRecord;
  reviews: Record<string, Review>;
  search: string;
  selectedRequirement: Analysis["requirements"][number] | undefined;
  selectedRequirementId: string | null;
  onSelectRequirement: (id: string) => void;
  onUpdateReview: (id: string, patch: Partial<Review>) => void;
  onExport: () => void;
  onOpenProcessing: () => void;
}) {
  const t = useT();
  const isMobile = useIsMobile();
  // Desktop shows evidence as a side column; phones open it as a dialog only
  // after the reviewer picks a requirement.
  const [evidenceOpen, setEvidenceOpen] = useState(true);
  const [evidenceDialogOpen, setEvidenceDialogOpen] = useState(false);
  const evidenceTriggerRef = useRef<HTMLElement | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const requirements = analysis?.requirements ?? [];
  const categoryLabel = (category: string) => {
    const key = categoryKey(category);
    return key ? t(key) : category;
  };
  const filteredRequirements = requirements.filter((requirement) => {
    const review = humanReviewStatus(reviews[requirement.id]);
    const matchesCategory = categoryFilter === "all" || requirement.category === categoryFilter;
    const matchesStatus = statusFilter === "all" || review === statusFilter;
    const matchesSearch =
      !search ||
      [
        requirement.description,
        requirement.category,
        categoryLabel(requirement.category),
        requirement.evidence.excerpt ?? "",
      ].some((value) => value.toLowerCase().includes(search.toLowerCase()));
    return matchesCategory && matchesStatus && matchesSearch;
  });

  const showEvidenceDialog = isMobile && evidenceDialogOpen;

  useEffect(() => {
    if (!showEvidenceDialog) return;
    const app = window.document.querySelector(".pm-app");
    const trigger = evidenceTriggerRef.current;
    if (app instanceof HTMLElement) app.inert = true;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setEvidenceDialogOpen(false);
    }
    window.document.addEventListener("keydown", onKey);
    return () => {
      if (app instanceof HTMLElement) app.inert = false;
      window.document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [showEvidenceDialog]);

  if (!analysis) return <EmptyAnalysis onOpenProcessing={onOpenProcessing} />;

  const verifiedCount = requirements.filter((r) => r.evidence.verified).length;
  const pendingCount = requirements.filter(
    (r) => humanReviewStatus(reviews[r.id]) === "pending",
  ).length;
  const showEvidenceColumn = evidenceOpen && !isMobile;

  function selectRequirement(id: string, trigger?: HTMLElement) {
    onSelectRequirement(id);
    if (isMobile) {
      evidenceTriggerRef.current = trigger ?? null;
      setEvidenceDialogOpen(true);
    } else {
      setEvidenceOpen(true);
    }
  }

  function closeEvidence() {
    if (isMobile) setEvidenceDialogOpen(false);
    else setEvidenceOpen(false);
  }

  const evidencePanel = (
    <SourceEvidencePanel
      mode={isMobile ? "dialog" : "column"}
      document={document}
      reviews={reviews}
      selectedRequirement={selectedRequirement}
      onClose={closeEvidence}
      onUpdateReview={onUpdateReview}
    />
  );

  return (
    <div className="pm-compliance-screen">
      {/* Evidence and review status remain independent dimensions. */}
      <div className="pm-compliance-sub">
        <div className="pm-compliance-sub-right">
          <span className="pm-pill-in-review">
            <CheckCircle2 size={12} /> {verifiedCount} {t("compliance_summary_verified")}
          </span>
          {pendingCount > 0 && (
            <span className="pm-status-pill-score pm-status-pill-score--pending">
              {pendingCount} {t("compliance_status_pending")}
            </span>
          )}
        </div>
      </div>

      {/* A demo document already shows the app-level sample banner; repeat the
          notice here only for demo-mode results on a non-demo document. */}
      {analysis.mode === "demo" && document.source !== "demo" && (
        <div className="pm-inline-warning">
          <Sparkles size={16} />
          <span>{t("compliance_demo_inline")}</span>
        </div>
      )}
      <p className="pm-compliance-dimensions">{t("compliance_dimensions_detail")}</p>

      {/* Toolbar */}
      <div className="pm-compliance-toolbar">
        <label className="pm-table-search">
          <Search size={16} />
          <span aria-label="Search requirements">{search || t("compliance_search_hint")}</span>
        </label>
        <label className="pm-select-wrap">
          <span className="sr-only">{t("compliance_category_filter_sr")}</span>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.currentTarget.value)}>
            <option value="all">{t("compliance_all_categories")}</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabel(cat)}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        <label className="pm-select-wrap">
          <span className="sr-only">{t("compliance_status_filter_sr")}</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.currentTarget.value)}>
            <option value="all">{t("compliance_all_statuses")}</option>
            <option value="pending">{t("compliance_status_pending")}</option>
            <option value="reviewed">{t("compliance_status_reviewed")}</option>
            <option value="approved">{t("compliance_status_approved")}</option>
          </select>
          <ChevronDown size={15} />
        </label>
        <button
          className="pm-button pm-button--primary pm-export-button"
          type="button"
          onClick={onExport}
        >
          <ArrowDownToLine size={16} /> {t("compliance_export_csv")}
        </button>
      </div>

      <div className={`pm-compliance-layout${showEvidenceColumn ? "" : " is-evidence-collapsed"}`}>
        {/* Matrix table */}
        <section className="pm-panel pm-matrix-panel">
          {filteredRequirements.length ? (
            <div
              className="pm-table-wrap"
              role="region"
              aria-label={t("screen_compliance_title")}
              tabIndex={0}
            >
              <table className="pm-table pm-matrix-table">
                <thead>
                  <tr>
                    <th className="pm-matrix-col-requirement">{t("compliance_col_requirement")}</th>
                    <th className="pm-matrix-col-category">{t("compliance_col_category")}</th>
                    <th className="pm-matrix-col-evidence">{t("compliance_col_evidence")}</th>
                    <th className="pm-matrix-col-review">{t("compliance_col_review")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequirements.map((req) => {
                    const review = reviews[req.id];
                    const verification = evidenceVerification(req.evidence, document);
                    const sourceLabel =
                      req.evidence.sourceLocation ??
                      (req.evidence.page
                        ? t("compliance_source_link", { page: req.evidence.page })
                        : null);
                    return (
                      <tr
                        key={req.id}
                        className={selectedRequirementId === req.id ? "is-selected" : ""}
                      >
                        <td>
                          <button
                            className="pm-requirement-select"
                            type="button"
                            onClick={(e) => selectRequirement(req.id, e.currentTarget)}
                          >
                            {req.description}
                          </button>
                        </td>
                        <td>
                          <div className="pm-matrix-cell-stack">
                            <Badge tone="purple">{categoryLabel(req.category)}</Badge>
                            <span
                              className={
                                req.mandatory ? "pm-matrix-mandatory" : "pm-matrix-optional"
                              }
                            >
                              {req.mandatory
                                ? t("compliance_mandatory_badge")
                                : t("compliance_optional_badge")}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="pm-matrix-cell-stack">
                            <span
                              className={
                                verification === "verified"
                                  ? "pm-verified-text"
                                  : "pm-unverified-text"
                              }
                            >
                              {t(evidenceVerificationKeys[verification])}
                            </span>
                            {sourceLabel ? (
                              <button
                                className="pm-matrix-source-link"
                                type="button"
                                aria-label={`${t("compliance_source_link_aria", {
                                  description: req.description,
                                })} (${sourceLabel})`}
                                onClick={(e) => selectRequirement(req.id, e.currentTarget)}
                              >
                                <FileText size={12} aria-hidden="true" />
                                {sourceLabel}
                              </button>
                            ) : (
                              <span className="pm-matrix-optional">
                                {t("compliance_no_source")}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="pm-matrix-cell-stack pm-matrix-review-stack">
                            <label className="pm-status-select">
                              <span className="sr-only">
                                {t("compliance_assessment_sr", { description: req.description })}
                              </span>
                              <select
                                value={complianceAssessment(review)}
                                onChange={(e) => {
                                  const value = e.currentTarget.value;
                                  if (
                                    value === "not-assessed" ||
                                    value === "compliant" ||
                                    value === "partially-compliant" ||
                                    value === "non-compliant"
                                  ) {
                                    onUpdateReview(req.id, { assessment: value });
                                  }
                                }}
                              >
                                {Object.entries(assessmentKeys).map(([value, key]) => (
                                  <option key={value} value={value}>
                                    {t(key)}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={14} />
                            </label>
                            <label className="pm-status-select">
                              <span className="sr-only">
                                {t("review_status_sr", { description: req.description })}
                              </span>
                              <select
                                value={humanReviewStatus(review)}
                                onChange={(e) => {
                                  const value = e.currentTarget.value;
                                  if (
                                    value === "pending" ||
                                    value === "reviewed" ||
                                    value === "approved"
                                  ) {
                                    onUpdateReview(req.id, { humanReview: value });
                                  }
                                }}
                              >
                                {Object.entries(humanReviewKeys).map(([value, key]) => (
                                  <option key={value} value={value}>
                                    {t(key)}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={14} />
                            </label>
                            {review?.status === "unclear" && (
                              <small>{t("compliance_legacy_unclear")}</small>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="pm-empty-state">
              <Search size={21} />
              <strong>{t("compliance_empty_title")}</strong>
              <span>{t("compliance_empty_detail")}</span>
            </div>
          )}
          <div className="pm-panel-foot">
            <span>{t("compliance_footer_session")}</span>
            <span>
              {filteredRequirements.length} {t("compliance_count_of")} {requirements.length}
            </span>
          </div>
        </section>

        {/* Right drawer */}
        <aside className="pm-source-drawer">
          <div className="pm-source-drawer-head">
            <h3>{t("evidence_panel_title")}</h3>
            <FileCheck2 size={16} />
          </div>
          {selectedRequirement ? (
            <>
              {/* Doc badge */}
              <div className="pm-drawer-doc-badge">
                <span style={{ fontWeight: 700, color: "var(--pm-ink)", fontSize: "0.8rem" }}>
                  {selectedRequirement.description.slice(0, 60)}
                  {selectedRequirement.description.length > 60 ? "…" : ""}
                </span>
                <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                  <Badge tone="purple">{categoryLabel(selectedRequirement.category)}</Badge>
                  {selectedRequirement.evidence.page && (
                    <Badge tone="blue">
                      {t("evidence_page_badge", { page: selectedRequirement.evidence.page })}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Extracted excerpt */}
              {selectedRequirement.evidence.excerpt ? (
                <div className="pm-extracted-ai-box">
                  <div className="pm-extracted-ai-header">
                    <span>{t("source_panel_title")}</span>
                    <EvidenceStatus evidence={selectedRequirement.evidence} />
                  </div>
                  <p>"{selectedRequirement.evidence.excerpt}"</p>
                </div>
              ) : (
                <div className="pm-evidence-missing">{t("evidence_no_excerpt")}</div>
              )}

              {/* Review notes */}
              <label className="pm-notes-label">
                {t("evidence_notes_label")}
                <textarea
                  value={reviews[selectedRequirement.id]?.notes ?? ""}
                  onChange={(e) =>
                    onUpdateReview(selectedRequirement.id, { notes: e.currentTarget.value })
                  }
                  placeholder={t("evidence_notes_placeholder")}
                  rows={4}
                />
              </label>
            </>
          ) : (
            <div className="pm-empty-inline">{t("evidence_select_hint")}</div>
          )}
        </aside>
      </div>
      {/* Portalled outside .pm-app, which is inert while the dialog is open. */}
      {showEvidenceDialog && createPortal(evidencePanel, window.document.body)}
    </div>
  );
}

export function ProcessingScreen({
  document,
  file,
  choice,
  cloudConsent,
  showExternalOcrPrompt,
  ocrPageNumbers = [],
  externalOcrAvailability,
  externalOcrConsent,
  hasExtractedText,
  firebaseConfigured,
  cloudResponseReceived,
  analysisAttempt,
  isAnalyzing,
  progressDetail,
  monitor,
  onOpenResults,
  errorMessage,
  onDeviceTimeout,
  inputRef,
  confirmButtonRef,
  onFileChange,
  onDrop,
  onSelectChoice,
  onCloudConsentChange,
  onExternalOcrConsentChange,
  onExternalOcr,
  onAnalyzeExtractedText,
  onExtractTextOnly,
  onCheckExternalOcr,
  onRunAnalysis,
  onOpenDemo,
  onClearError,
}: {
  document: DocumentRecord;
  file: File | null;
  choice: ProcessingChoice;
  cloudConsent: boolean;
  showExternalOcrPrompt: boolean;
  ocrPageNumbers?: number[];
  externalOcrAvailability: ExternalOcrAvailability;
  externalOcrConsent: boolean;
  hasExtractedText: boolean;
  firebaseConfigured: boolean;
  cloudResponseReceived: boolean;
  analysisAttempt?: "running" | "failed" | "completed" | undefined;
  isAnalyzing: boolean;
  progressDetail: string;
  monitor?: MonitorState | null;
  onOpenResults: () => void;
  errorMessage: string;
  onDeviceTimeout: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  confirmButtonRef?: RefObject<HTMLButtonElement | null>;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onSelectChoice: (choice: ProcessingChoice) => void;
  onCloudConsentChange: (checked: boolean) => void;
  onExternalOcrConsentChange: (checked: boolean) => void;
  onExternalOcr: () => void;
  onAnalyzeExtractedText: () => void;
  onExtractTextOnly: () => void;
  onCheckExternalOcr: () => void;
  onRunAnalysis: () => void;
  onOpenDemo: () => void;
  onClearError: () => void;
}) {
  const t = useT();
  const cloudConsentRef = useRef<HTMLInputElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const hasQuestionText = document.pages.some((page) => page.trim());

  // Claim focus on the inert container synchronously (before paint) so the
  // browser never auto-scrolls to the first focusable child (the confirm
  // button). useLayoutEffect runs before the browser commits the frame.
  useLayoutEffect(() => {
    screenRef.current?.focus({ preventScroll: true });
  }, []);

  // A scanned PDF sends the user back here with the OCR panel as the next
  // step. It renders far below the fold, so bring it into view and move
  // focus to it; otherwise "Confirm and continue" looks like it did nothing.
  const ocrPanelRef = useRef<HTMLElement>(null);
  const ocrPanelVisible =
    showExternalOcrPrompt && document.source === "upload" && choice !== "demo";
  useEffect(() => {
    if (!ocrPanelVisible) return;
    ocrPanelRef.current?.focus({ preventScroll: true });
    // The app resets scroll to the top two animation frames after every route
    // change (see the location effect in PocketMindApp). Scroll one frame
    // later so the reset does not undo it when we arrive from /monitor.
    const frames: number[] = [];
    const after = (depth: number) => {
      frames.push(
        requestAnimationFrame(() => {
          if (depth > 0) after(depth - 1);
          else ocrPanelRef.current?.scrollIntoView?.({ block: "start" });
        }),
      );
    };
    after(2);
    return () => frames.forEach((frame) => cancelAnimationFrame(frame));
  }, [ocrPanelVisible]);

  return (
    <div ref={screenRef} tabIndex={-1} className="pm-processing-screen" style={{ outline: "none" }}>
      <div className="pm-setup-header">
        <span className="pm-setup-category">{t("processing_setup_badge")}</span>
        <h1>{t("processing_setup_title")}</h1>
        <p>{t("processing_setup_desc")}</p>
      </div>

      {errorMessage && (
        <div className="pm-error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="pm-error-content">
            <span>{errorMessage}</span>
            {onDeviceTimeout && (
              <button
                className="pm-button pm-button--outline pm-error-action"
                type="button"
                onClick={() => {
                  onSelectChoice("cloud");
                  requestAnimationFrame(() => cloudConsentRef.current?.focus());
                }}
              >
                {t("on_device_timeout_choose_cloud")}
              </button>
            )}
          </div>
          <button
            className="pm-error-dismiss"
            type="button"
            onClick={onClearError}
            aria-label={t("error_dismiss")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="pm-decision-grid">
        {/* Card 1: Local processing */}
        <div
          role="button"
          tabIndex={0}
          className={`pm-decision-card${choice === "local" ? " is-active" : ""}`}
          onClick={() => onSelectChoice("local")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectChoice("local");
            }
          }}
        >
          <div className="pm-decision-top">
            <div className="pm-decision-title-row">
              <span className="pm-radio-circle">
                {choice === "local" && <span className="pm-radio-dot" />}
              </span>
              <span>{t("proc_card_local_title")}</span>
            </div>
            <Badge tone="blue">{t("proc_card_local_badge")}</Badge>
          </div>

          <div className="pm-decision-illustration">
            <div style={{ position: "relative", display: "inline-flex" }}>
              <Laptop size={64} strokeWidth={1.5} style={{ color: "#93c5fd" }} />
              <FileText
                size={24}
                strokeWidth={1.75}
                style={{
                  position: "absolute",
                  top: "14px",
                  left: "20px",
                  color: "#2563eb",
                  background: "#ffffff",
                  borderRadius: "2px",
                }}
              />
            </div>
          </div>

          <h4>{t("proc_card_local_heading")}</h4>
          <p>{t("proc_card_local_desc")}</p>

          <ul className="pm-decision-points">
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_local_p1")}</span>
            </li>
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_local_p2")}</span>
            </li>
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_local_p3")}</span>
            </li>
          </ul>
        </div>

        {/* Card 2: Cloud AI processing */}
        <div
          role="button"
          tabIndex={0}
          className={`pm-decision-card${choice === "cloud" || choice === "hybrid" ? " is-active" : ""}`}
          onClick={() => onSelectChoice("cloud")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectChoice("cloud");
            }
          }}
        >
          <div className="pm-decision-top">
            <div className="pm-decision-title-row">
              <span className="pm-radio-circle">
                {(choice === "cloud" || choice === "hybrid") && <span className="pm-radio-dot" />}
              </span>
              <span>
                {choice === "hybrid" ? t("proc_card_hybrid_selected") : t("proc_card_cloud_title")}
              </span>
            </div>
            <Badge tone="purple">{t("proc_card_cloud_badge")}</Badge>
          </div>

          <div className="pm-decision-illustration">
            <div style={{ position: "relative", display: "inline-flex" }}>
              <Cloud size={64} strokeWidth={1.5} style={{ color: "#c4b5fd" }} />
              <FileText
                size={24}
                strokeWidth={1.75}
                style={{
                  position: "absolute",
                  top: "18px",
                  left: "20px",
                  color: "#7c3aed",
                  background: "#ffffff",
                  borderRadius: "2px",
                }}
              />
            </div>
          </div>

          <label
            className="pm-consent-switch-box"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <input
              ref={cloudConsentRef}
              type="checkbox"
              className="pm-visually-hidden"
              checked={cloudConsent}
              onChange={(e) => onCloudConsentChange(e.currentTarget.checked)}
            />
            <div className={`pm-switch-track${cloudConsent ? " is-checked" : ""}`}>
              <div className="pm-switch-thumb" />
            </div>
            <span>{t("proc_card_cloud_consent")}</span>
          </label>

          <div className="pm-amber-callout">
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{t("proc_card_cloud_warning")}</span>
          </div>

          <ul className="pm-decision-points">
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_cloud_p1")}</span>
            </li>
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_cloud_p2")}</span>
            </li>
            <li>
              <CircleHelp size={15} style={{ color: "#64748b" }} />
              <span>{t("proc_card_cloud_p3")}</span>
            </li>
          </ul>
        </div>

        {/* Card 3: Demo mode */}
        <div
          role="button"
          tabIndex={0}
          className={`pm-decision-card${choice === "demo" ? " is-active" : ""}`}
          onClick={() => onSelectChoice("demo")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectChoice("demo");
            }
          }}
        >
          <div className="pm-decision-top">
            <div className="pm-decision-title-row">
              <span className="pm-radio-circle">
                {choice === "demo" && <span className="pm-radio-dot" />}
              </span>
              <span>{t("proc_card_demo_title")}</span>
            </div>
            <Badge tone="neutral">{t("proc_card_demo_badge")}</Badge>
          </div>

          <div className="pm-decision-illustration">
            <div style={{ position: "relative", display: "inline-flex" }}>
              <FileText size={56} strokeWidth={1.5} style={{ color: "#94a3b8" }} />
              <FileText
                size={48}
                strokeWidth={1.5}
                style={{
                  position: "absolute",
                  top: "8px",
                  left: "14px",
                  color: "#64748b",
                }}
              />
            </div>
          </div>

          <h4>{t("proc_card_demo_heading")}</h4>
          <p>{t("proc_card_demo_desc")}</p>

          <ul className="pm-decision-points">
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_demo_p1")}</span>
            </li>
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_demo_p2")}</span>
            </li>
            <li>
              <CheckCircle2 size={15} className="pm-check-green" />
              <span>{t("proc_card_demo_p3")}</span>
            </li>
          </ul>
        </div>
      </div>

      <div
        className={`pm-file-drop${choice === "demo" ? " pm-file-drop--dimmed" : ""}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          className="pm-visually-hidden"
          type="file"
          accept=".pdf,.docx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={onFileChange}
          aria-label={t("file_input_aria")}
        />
        {file ? (
          <div className="pm-chosen-file">
            <span className="pm-file-icon pm-file-icon--large">
              <FileText size={21} />
            </span>
            <div>
              <strong>{file.name}</strong>
              <span>
                {formatBytes(file.size)} · {getDocumentFormat(file.name)?.toUpperCase()} ·{" "}
                {t("file_stored")}
              </span>
            </div>
            {document.source === "upload" && (
              <button
                className="pm-button pm-button--outline"
                type="button"
                onClick={onExtractTextOnly}
                disabled={isAnalyzing || (!file && !hasQuestionText)}
              >
                <FileText size={15} /> {hasQuestionText ? t("btn_ask_pdf") : t("btn_extract_text")}
              </button>
            )}
            <button
              className="pm-button pm-button--outline"
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              <FolderOpen size={15} /> {t("file_replace")}
            </button>
          </div>
        ) : (
          <div className="pm-drop-empty">
            <span className="pm-drop-icon">
              <Upload size={22} />
            </span>
            <strong>{t("drop_title")}</strong>
            <span>{t("drop_or")}</span>
            <button
              className="pm-button pm-button--outline"
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              <FolderOpen size={15} /> {t("drop_choose")}
            </button>
            <small>{t("drop_note")}</small>
          </div>
        )}
      </div>

      {/* Confirmation Bar */}
      <div className="pm-confirm-bar">
        <div className="pm-confirm-col">
          <span className="pm-confirm-label">{t("proc_confirm_mode_label")}</span>
          <div className="pm-confirm-status">
            {choice === "local" ? (
              <Laptop size={18} style={{ color: "#2563eb" }} />
            ) : choice === "demo" ? (
              <FileText size={18} style={{ color: "#2563eb" }} />
            ) : (
              <Cloud size={18} style={{ color: "#2563eb" }} />
            )}
            <Badge tone={choice === "demo" ? "neutral" : choice === "local" ? "blue" : "purple"}>
              {choice === "demo"
                ? t("proc_card_demo_title")
                : choice === "local"
                  ? t("proc_card_local_title")
                  : choice === "hybrid"
                    ? t("proc_card_hybrid_selected")
                    : t("proc_card_cloud_title")}
            </Badge>
          </div>
        </div>

        <div className="pm-confirm-col">
          <span className="pm-confirm-label">{t("proc_confirm_privacy_label")}</span>
          <div className="pm-confirm-status">
            <ShieldCheck
              size={18}
              className={choice === "local" ? "pm-check-green" : "pm-icon-blue"}
            />
            <Badge tone={choice === "local" ? "green" : choice === "demo" ? "neutral" : "blue"}>
              {choice === "local"
                ? t("proc_confirm_privacy_on_device")
                : choice === "demo"
                  ? t("proc_confirm_privacy_simulated")
                  : t("proc_confirm_privacy_cloud")}
            </Badge>
            <span className="pm-confirm-subtext">
              {choice === "local"
                ? t("proc_confirm_privacy_stays")
                : choice === "demo"
                  ? t("proc_confirm_privacy_simulated_desc")
                  : choice === "hybrid"
                    ? t("proc_confirm_privacy_hybrid_desc")
                    : t("proc_confirm_privacy_cloud_desc")}
            </span>
          </div>
        </div>

        <div className="pm-confirm-cta-col">
          {ocrPanelVisible ? (
            <>
              <button
                type="button"
                className="pm-button pm-button--outline"
                data-guide="confirm-processing"
                onClick={() => {
                  ocrPanelRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
                  ocrPanelRef.current?.focus({ preventScroll: true });
                }}
              >
                {t("ocr_go_to_extraction")}
              </button>
              <span className="pm-confirm-subtext">{t("ocr_go_to_extraction_sub")}</span>
            </>
          ) : (
            <>
              <button
                ref={confirmButtonRef}
                type="button"
                className="pm-confirm-cta-btn pm-next-action"
                data-guide="confirm-processing"
                onClick={() => {
                  if ((choice === "cloud" || choice === "hybrid") && !cloudConsent) {
                    toast.warning(t("proc_consent_required"));
                    cloudConsentRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                    requestAnimationFrame(() => cloudConsentRef.current?.focus());
                    return;
                  }
                  if (choice === "demo") {
                    onOpenDemo();
                  } else if (file || hasQuestionText) {
                    onRunAnalysis();
                  } else {
                    inputRef.current?.click();
                  }
                }}
                disabled={isAnalyzing || (choice !== "demo" && !file && !hasQuestionText)}
              >
                {isAnalyzing ? (
                  <>
                    <LoaderCircle size={16} className="pm-spin" /> {t("btn_processing")}
                  </>
                ) : (
                  <>{t("processing_confirm_btn")}</>
                )}
              </button>
              <span className="pm-confirm-subtext">
                {choice !== "demo" && !file && !hasQuestionText
                  ? t("processing_confirm_needs_file")
                  : t("processing_confirm_sub")}
              </span>
            </>
          )}
        </div>
      </div>

      {ocrPanelVisible && (
        <section
          ref={ocrPanelRef}
          tabIndex={-1}
          className="pm-external-ocr-panel"
          aria-live="polite"
          style={{ outline: "none", scrollMarginTop: "80px" }}
        >
          <div className="pm-external-ocr-heading">
            <AlertCircle size={18} />
            <div>
              <strong>{t("ocr_sparse_title", { count: ocrPageNumbers.length })}</strong>
              <p>{t("ocr_sparse_desc")}</p>
              <p>{t("ocr_sparse_pages", { pages: ocrPageNumbers.join(", ") })}</p>
              <ol className="pm-external-ocr-steps">
                <li>{t("ocr_step1")}</li>
                <li>{choice === "local" ? t("ocr_step2_local") : t("ocr_step2_cloud")}</li>
              </ol>
            </div>
          </div>
          {hasExtractedText && (
            <button
              className="pm-button pm-button--outline"
              type="button"
              onClick={onAnalyzeExtractedText}
              disabled={
                isAnalyzing || ((choice === "cloud" || choice === "hybrid") && !cloudConsent)
              }
            >
              {t("ocr_analyze_browser")}
            </button>
          )}
          {externalOcrAvailability === "checking" && (
            <div className="pm-external-ocr-status">
              <LoaderCircle size={15} className="pm-spin" />
              {t("ocr_checking")}
            </div>
          )}
          {externalOcrAvailability === "disabled" && (
            <div className="pm-external-ocr-status" role="status">
              <strong>{t("ocr_disabled_title")}</strong> {t("ocr_disabled_desc")}
              <button
                className="pm-button pm-button--outline"
                type="button"
                onClick={onCheckExternalOcr}
              >
                {t("ocr_check_again")}
              </button>
            </div>
          )}
          {externalOcrAvailability === "error" && (
            <div className="pm-external-ocr-status" role="status">
              {t("ocr_error")}
              <button
                className="pm-button pm-button--outline"
                type="button"
                onClick={onCheckExternalOcr}
              >
                {t("ocr_retry")}
              </button>
            </div>
          )}
          {externalOcrAvailability === "enabled" && (
            <>
              <label className="pm-cloud-consent pm-external-ocr-consent">
                <input
                  type="checkbox"
                  checked={externalOcrConsent}
                  onChange={(event) => onExternalOcrConsentChange(event.currentTarget.checked)}
                />
                <span className="pm-consent-check">
                  <Check size={14} />
                </span>
                <span>
                  <strong>{t("ocr_consent_title")}</strong>
                  <small>{t("ocr_consent_detail")}</small>
                </span>
              </label>
              <button
                className="pm-button pm-button--primary"
                type="button"
                onClick={onExternalOcr}
                disabled={
                  isAnalyzing ||
                  !externalOcrConsent ||
                  ((choice === "cloud" || choice === "hybrid") && !cloudConsent)
                }
              >
                {isAnalyzing ? (
                  <>
                    <LoaderCircle size={16} className="pm-spin" /> {t("ocr_extracting")}
                  </>
                ) : (
                  <>
                    {t("ocr_extract_btn")} <ArrowRight size={16} />
                  </>
                )}
              </button>
              {(choice === "cloud" || choice === "hybrid") && !cloudConsent && (
                <p className="pm-confirm-subtext" role="status">
                  {t("ocr_needs_cloud_consent")}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {isAnalyzing && !monitor && (
        <AnalysisProgressBar detail={progressDetail || t("progress_default")} />
      )}

      <div className="pm-flow-footer-card">
        <div className="pm-flow-left">
          <h4>{t("flow_title")}</h4>
          <p>{t("flow_subtitle")}</p>
          <div className="pm-flow-steps-row">
            <div className="pm-flow-step-item">
              <span className="pm-flow-step-icon">
                <FilePlus2 size={16} />
              </span>
              <div>
                <strong>{t("proc_flow_step1_title")}</strong>
                <span>{t("proc_flow_step1_desc")}</span>
              </div>
            </div>
            <ArrowRight size={15} className="pm-flow-arrow" />
            <div className="pm-flow-step-item">
              <span className="pm-flow-step-icon">
                <BrainCircuit size={16} />
              </span>
              <div>
                <strong>{t("proc_flow_step2_title")}</strong>
                <span>{t("proc_flow_step2_desc")}</span>
              </div>
            </div>
            <ArrowRight size={15} className="pm-flow-arrow" />
            <div className="pm-flow-step-item">
              <span className="pm-flow-step-icon">
                <ClipboardCheck size={16} />
              </span>
              <div>
                <strong>{t("proc_flow_step3_title")}</strong>
                <span>{t("proc_flow_step3_desc")}</span>
              </div>
            </div>
            <ArrowRight size={15} className="pm-flow-arrow" />
            <div className="pm-flow-step-item">
              <span className="pm-flow-step-icon">
                <BadgeCheck size={16} />
              </span>
              <div>
                <strong>{t("proc_flow_step4_title")}</strong>
                <span>{t("proc_flow_step4_desc")}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="pm-sample-output-box">
          <div className="pm-sample-output-title">{t("proc_sample_output_title")}</div>
          <div className="pm-sample-row">
            <span>{t("proc_sample_invoice")}</span>
            <span className="pm-sample-badge pm-sample-badge--verified">
              {t("proc_sample_verified")}
            </span>
          </div>
          <div className="pm-sample-row">
            <span>{t("proc_sample_date")}</span>
            <span className="pm-sample-badge pm-sample-badge--verified">
              {t("proc_sample_verified")}
            </span>
          </div>
          <div className="pm-sample-row">
            <span>{t("proc_sample_amount")}</span>
            <span className="pm-sample-badge pm-sample-badge--uncertain">
              {t("proc_sample_uncertain")}
            </span>
          </div>
          <div className="pm-sample-row">
            <span>{t("proc_sample_vendor")}</span>
            <span className="pm-sample-badge pm-sample-badge--verified">
              {t("proc_sample_verified")}
            </span>
          </div>
        </div>
      </div>

      {!firebaseConfigured && choice !== "demo" && (
        <div className="pm-setup-notice">
          <AlertCircle size={18} />
          <div>
            <strong>{t("firebase_setup_title")}</strong>
            <span>{t("firebase_setup_desc")}</span>
          </div>
        </div>
      )}

      <section className="pm-runtime-status" aria-label="Firebase AI Logic status">
        <div>
          <span>{t("runtime_firebase_label")}</span>
          <strong>
            {!firebaseConfigured
              ? t("runtime_not_configured")
              : cloudResponseReceived
                ? t("runtime_cloud_response_received")
                : t("runtime_configured_no_response")}
          </strong>
        </div>
        <div>
          <span>{t("runtime_selected_document")}</span>
          <strong>{document.name}</strong>
        </div>
        <div>
          <span>{t("runtime_document_content")}</span>
          <strong>
            {document.source === "demo"
              ? t("runtime_sample_content")
              : t("runtime_uploaded_content")}
          </strong>
        </div>
        <div>
          <span>{t("runtime_text_extraction")}</span>
          <strong>
            {document.source === "demo"
              ? t("runtime_sample_text")
              : !hasQuestionText
                ? t("runtime_text_not_extracted")
                : document.textSource === "llamaparse"
                  ? t("runtime_text_external_ocr")
                  : document.textSource === "pdfjs" || document.textSource === "browser"
                    ? t("runtime_text_local")
                    : t("runtime_text_unknown")}
          </strong>
        </div>
        <div>
          <span>{t("runtime_processing_source")}</span>
          <strong>
            {document.analysis
              ? modeLabel(analysisProcessingSource(document.analysis), t)
              : t("runtime_not_run")}
          </strong>
        </div>
        <div>
          <span>{t("runtime_latest_attempt")}</span>
          <strong>
            {analysisAttempt === "running"
              ? t("runtime_attempt_running")
              : analysisAttempt === "failed"
                ? document.analysis
                  ? t("runtime_attempt_failed_previous")
                  : t("runtime_attempt_failed")
                : analysisAttempt === "completed"
                  ? t("runtime_attempt_completed")
                  : t("runtime_attempt_not_started")}
          </strong>
        </div>
      </section>
    </div>
  );
}
