import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { FiCrosshair, FiRefreshCw, FiSmartphone, FiVolume2, FiVolumeX, FiZap, FiZapOff } from "react-icons/fi";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import styles from "./GamePage.module.css";
import Button from "../../Components/Button/Button.jsx";
import ConfirmModal from "../../Components/ConfirmModal/ConfirmModal.jsx";
import { useToast } from "../../Components/Toast/ToastProvider.jsx";
import Game from "./Game.jsx";
import {
  gameEvents,
  GAME_LEVEL_CODE_EVALUATED,
  GAME_LEVEL_OUTCOME,
  GAME_LEVEL_DIALOGUE_TRIGGERED,
  GAME_LEVEL_DIALOGUE_CLOSED,
  GAME_ACCESSIBILITY_CHANGED,
  GAME_LEVEL_RESET,
} from "./gameEvents";
import { buildApiUrl, getAuthHeaders, getUser, subscribeToAuthChanges } from "../../utils/auth";
import { buildValidatorFromConfig } from "./levels/buildValidator";
import {
  getLevelConfigByProgressKey,
  getLevelRoute,
} from "./levels/levelConfigs";
import {
  readAudioPreferences,
  saveAudioPreferences,
} from "./audio/audioPreferences";
import { bgmManager } from "./audio/bgmManager";
import {
  dialogueSfxManager,
  shouldPlayDialogueBlipForProgress,
} from "./audio/dialogueSfxManager";
import GameTutorial from "./tutorial/GameTutorial.jsx";
import { getGameTutorialSteps } from "./tutorial/gameTutorialSteps.js";
import { shouldOpenTutorial } from "./tutorial/gameTutorialState.js";
import { finishGameTutorialSession } from "./tutorial/gameTutorialFlow.js";
import { readGameAuthHeaders, readGameDraft, removeGameDraft } from "./gamePageStorage.js";
import { getProgress } from "../../services/studentAssessmentService.js";
import {
  buildMapHref,
  isLevelAssessmentRestriction,
  resolveLevelAssessmentAction,
  withExactClassroom,
} from "../../utils/lessonProgressionNavigation.js";
import { buildExactClassroomProgressUrl, createGameCompletionAction } from "./gameCompletionNavigation.js";
import { focusDialog, handleDialogKeyDown, restoreDialogFocus } from "../../utils/dialogFocus.js";
import {
  GAMEPLAY_TABS,
  cancelEvaluation,
  commitIntentionalGameExit,
  createEvaluationLifecycle,
  dispatchEvaluation,
  getNextGameplayTab,
  shouldAcceptEvaluationOutcome,
} from "./gamePageInteractions.js";
import {
  createGameFullscreenInterruptionController,
  initialGameFullscreenInterruptionState,
} from "./gameFullscreenInterruptionController.js";
import {
  createGameInterruptionKey,
  createGameInterruptionReportingController,
  initialGameInterruptionReportingState,
} from "./gameInterruptionReportingController.js";
import {
  recordGameInterruptionEvent,
  startGameInterruptionSession,
} from "../../services/gameInterruptionReportingService.js";
import {
  createGameInterruptionCompletionFlow,
  createGameInterruptionLifecycleController,
} from "./gameInterruptionCompletionFlow.js";
import {
  clearGameCompletionRequest,
  disposeGameOutcomeOperationController,
  ensureGameOutcomeOperationController,
  getOrStartGameCompletionRequest,
  invalidateGameOutcomeForReset,
} from "./gameOutcomeOperationController.js";
import { GameFullscreenGate } from "./GameFullscreenGate.jsx";
import { GameCompletionRewards } from "./GameCompletionRewards.jsx";

const DIALOGUE_TYPING_SPEED_MS = 24;
const MOTION_PREFERENCE_KEY = "sharprunner:game-reduced-motion";
const MOBILE_GAME_QUERY = "(max-width: 820px) and (orientation: portrait), (max-height: 500px) and (orientation: landscape)";
const createRequestId = () => window.crypto?.randomUUID?.()
  ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`;

const readBooleanPreference = (key, fallback = false) => {
  try {
    const saved = window.localStorage.getItem(key);
    return saved == null ? fallback : saved === "true";
  } catch {
    return fallback;
  }
};

const getGameStorage = () => {
  try { return window.localStorage; } catch { return null; }
};

const getGameAuthHeaders = () => readGameAuthHeaders(getAuthHeaders);

const getTutorialUserId = () => {
  try {
    const user = getUser();
    return user?.id ?? user?.userId ?? null;
  } catch {
    return null;
  }
};

const getDraftKey = (levelConfig) =>
  levelConfig?.progressKey ? `sharprunner:code-draft:${levelConfig.progressKey}` : null;

const getIdleResult = (levelConfig) => ({
  type: "idle",
  message:
    levelConfig?.idleResultMessage ?? "Declare at least one variable, then click Run.",
});

const hasIntroDialogue = (levelConfig) =>
  Boolean(levelConfig?.dialogue?.intro && levelConfig.dialogue.intro.length > 0);

const getDefaultDialogueScript = (levelConfig) => levelConfig?.dialogue?.intro ?? [];

const shouldStartWithDialogue = (levelConfig) => {
  if (!hasIntroDialogue(levelConfig)) {
    return false;
  }

  if (typeof levelConfig?.startWithDialogue === "boolean") {
    return levelConfig.startWithDialogue;
  }

  return true;
};

const isCodeLockedByDialogue = (levelConfig) =>
  Boolean(levelConfig?.lockCodeUntilDialogueDone && hasIntroDialogue(levelConfig));

const getCompletedLevelResult = (progressPayload, levelKey) =>
  progressPayload?.levels?.find((level) => level.levelKey === levelKey) ?? null;

const renderEmphasizedText = (text) =>
  String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>;
      }

      return part;
    });

const formatPhilippineDeadline = (value) => value
  ? new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value))
  : "";

function GamePage({ levelConfig, classroomId, levelCompleted: initiallyCompleted = false }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [tutorialUserId] = useState(getTutorialUserId);
  const [gameAccountId, setGameAccountId] = useState(getTutorialUserId);
  const [tutorialRequested, setTutorialRequested] = useState(
    () => shouldOpenTutorial(getGameStorage(), tutorialUserId),
  );
  const tutorialRequestedRef = useRef(tutorialRequested);
  tutorialRequestedRef.current = tutorialRequested;
  const gamePageRef = useRef(null);
  const fullscreenContinueRef = useRef(null);
  const fullscreenOpenerRef = useRef(null);
  const fullscreenBgmOwnerRef = useRef(Symbol("game-fullscreen-gate"));
  const fullscreenControllerRef = useRef(null);
  const [fullscreenState, setFullscreenState] = useState(initialGameFullscreenInterruptionState);
  const [reportingState, setReportingState] = useState(initialGameInterruptionReportingState);
  const reportingControllerRef = useRef(null);
  const completionTransportRef = useRef(null);
  const completionResponseRef = useRef(null);
  const completionErrorRef = useRef(null);
  const completionRetryRef = useRef(null);
  const [completionSaveState, setCompletionSaveState] = useState({
    status: "idle", error: null, pendingCount: 0,
  });
  const completionFlowRef = useRef(null);
  const interruptionLifecycleRef = useRef(null);
  if (!interruptionLifecycleRef.current) {
    interruptionLifecycleRef.current = createGameInterruptionLifecycleController({
      createReportingController: createGameInterruptionReportingController,
      createCompletionFlow: createGameInterruptionCompletionFlow,
      createKey: createGameInterruptionKey,
    });
  }
  const [levelCompleted, setLevelCompleted] = useState(initiallyCompleted);
  const reportingEnabledRef = useRef(!initiallyCompleted);
  reportingEnabledRef.current = !levelCompleted;
  const gameplayPermittedRef = useRef(false);
  const pendingEvaluationOutcomeRef = useRef(null);
  const outcomeHandlerRef = useRef(null);
  const sessionPermissionSyncRef = useRef(null);
  const gameActivityActiveRef = useRef(false);
  gameplayPermittedRef.current = fullscreenState.gameplayPermitted;
  useEffect(() => {
    const controller = createGameFullscreenInterruptionController({
      onStateChange: setFullscreenState,
      onInterruption: (interruption) => {
        if (reportingEnabledRef.current) {
          reportingControllerRef.current?.acceptInterruption(interruption);
        }
      },
    });
    fullscreenControllerRef.current = controller;
    return () => {
      controller.dispose();
      if (fullscreenControllerRef.current === controller) fullscreenControllerRef.current = null;
    };
  }, []);
  const pendingDialogueRef = useRef(null);
  const deferredIntroRef = useRef(tutorialRequested && shouldStartWithDialogue(levelConfig));
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_GAME_QUERY).matches);
  const [isPortrait, setIsPortrait] = useState(() =>
    window.matchMedia?.("(orientation: portrait)").matches ?? false,
  );
  const orientationDialogRef = useRef(null);
  const isPortraitGameBlocked = isMobile && isPortrait;
  const [activeMobileTab, setActiveMobileTab] = useState("game");
  const mobileTabRefs = useRef({});
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const [recenterRequest, setRecenterRequest] = useState(0);

  useEffect(() => {
    const mobileQuery = window.matchMedia(MOBILE_GAME_QUERY);
    const portraitQuery = window.matchMedia("(orientation: portrait)");
    const check = () => {
      setIsMobile(mobileQuery.matches);
      setIsPortrait(portraitQuery.matches);
    };
    check();
    window.addEventListener("resize", check);
    mobileQuery.addEventListener?.("change", check);
    portraitQuery.addEventListener?.("change", check);
    return () => {
      window.removeEventListener("resize", check);
      mobileQuery.removeEventListener?.("change", check);
      portraitQuery.removeEventListener?.("change", check);
    };
  }, []);

  useEffect(() => {
    setCameraAvailable(false);
    setRecenterRequest(0);
  }, [levelConfig]);

  useEffect(() => {
    const resizeTimer = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 0);
    return () => window.clearTimeout(resizeTimer);
  }, [activeMobileTab, isMobile, isPortrait]);

  useEffect(() => {
    if (!isPortraitGameBlocked) return undefined;
    const keepFocusOnOrientationMessage = (event) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      orientationDialogRef.current?.focus();
    };
    orientationDialogRef.current?.focus();
    document.addEventListener("keydown", keepFocusOnOrientationMessage, true);
    return () => document.removeEventListener("keydown", keepFocusOnOrientationMessage, true);
  }, [isPortraitGameBlocked]);

  const nextLevelTimerRef = useRef(null);
  const completionRequestRef = useRef(null);
  const runLevelCheckRef = useRef(null);
  const evaluationActivityIdRef = useRef(null);
  const evaluationInFlightRef = useRef(false);
  const outcomeOperationControllerRef = useRef(null);
  const outcomeOperationScopeRef = useRef(null);
  outcomeOperationScopeRef.current = {
    accountId: gameAccountId,
    classroomId,
    levelIdentity: levelConfig?.progressKey,
  };
  ensureGameOutcomeOperationController(
    outcomeOperationControllerRef,
    outcomeOperationScopeRef.current,
  );
  const [isEvaluationRunning, setIsEvaluationRunning] = useState(false);
  const evaluationLifecycleRef = useRef(null);
  if (!evaluationLifecycleRef.current) {
    evaluationLifecycleRef.current = createEvaluationLifecycle(
      setIsEvaluationRunning,
      evaluationInFlightRef,
    );
  }
  const dialogueButtonRef = useRef(null);
  const hintButtonRef = useRef(null);
  const hintDialogRef = useRef(null);
  const hintOpenerRef = useRef(null);
  const gradeButtonRef = useRef(null);
  const gradeDialogRef = useRef(null);
  const previousTypedCharactersRef = useRef(0);
  const elapsedSecondsRef = useRef(0);
  const confirmedSecondsRef = useRef(0);
  const activeTimerAnchorRef = useRef(null);
  const levelSessionIdRef = useRef(null);
  const levelSessionActiveRef = useRef(false);
  const heartbeatStopRef = useRef(null);
  const accessChangedRef = useRef(null);
  const failedAttemptsRef = useRef(0);
  const hintsEnabledRef = useRef(true);
  const hintContextRef = useRef({ stage: null, failureCode: null });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [effectiveDueAt, setEffectiveDueAt] = useState(null);
  const [hasDeadlineExtension, setHasDeadlineExtension] = useState(false);
  const [deadlineExpired, setDeadlineExpired] = useState(false);
  const [accessRevoked, setAccessRevoked] = useState(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [hintUnlockThreshold, setHintUnlockThreshold] = useState(3);
  const [hintUnlocked, setHintUnlocked] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [basicHint, setBasicHint] = useState(null);
  const [detailedHint, setDetailedHint] = useState(null);
  const [hintStage, setHintStage] = useState(null);
  const [hintFeedback, setHintFeedback] = useState(null);
  const [detailedHintUnlocked, setDetailedHintUnlocked] = useState(false);
  const [detailedHintXpCost, setDetailedHintXpCost] = useState(null);
  const [currentXp, setCurrentXp] = useState(null);
  const [activeHint, setActiveHint] = useState(null);
  const hintOpen = Boolean(activeHint);
  const [showHintPurchase, setShowHintPurchase] = useState(false);
  const [isPurchasingHint, setIsPurchasingHint] = useState(false);
  const [dialogueScript, setDialogueScript] = useState(getDefaultDialogueScript(levelConfig));
  const [activeDialogueId, setActiveDialogueId] = useState(null);
  const [showStoryIntro, setShowStoryIntro] = useState(
    shouldStartWithDialogue(levelConfig) && !tutorialRequested,
  );
  const [dialogueStep, setDialogueStep] = useState(0);
  const [typedCharacters, setTypedCharacters] = useState(0);
  const [isCodeLocked, setIsCodeLocked] = useState(isCodeLockedByDialogue(levelConfig));
  const [code, setCode] = useState(levelConfig?.defaultCode ?? "");
  const [result, setResult] = useState(getIdleResult(levelConfig));
  const [mergedLevelConfig, setMergedLevelConfig] = useState(levelConfig);
  const [gradeModal, setGradeModal] = useState(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [audioPreferences, setAudioPreferences] = useState(readAudioPreferences);
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    readBooleanPreference(
      MOTION_PREFERENCE_KEY,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    ),
  );
  const fullscreenScopeApplicable = Boolean(
    gameAccountId != null
    && classroomId != null
    && levelConfig?.progressKey
    && !deadlineExpired
    && !accessRevoked
    && !gradeModal
  );
  const fullscreenGateApplicable = fullscreenScopeApplicable
    && !["draining", "saving", "uncertain", "error"].includes(completionSaveState.status);
  const reportingRequired = !levelCompleted;

  useEffect(() => subscribeToAuthChanges(() => {
    outcomeOperationControllerRef.current?.invalidate();
    setGameAccountId(getTutorialUserId());
  }), []);

  useEffect(() => {
    setLevelCompleted(initiallyCompleted);
  }, [classroomId, gameAccountId, initiallyCompleted, levelConfig?.progressKey]);

  useEffect(() => {
    const scope = {
      accountId: gameAccountId,
      classroomId,
      levelKey: levelConfig?.progressKey,
    };
    if (gameAccountId == null || classroomId == null || !levelConfig?.progressKey) return undefined;
    const owned = interruptionLifecycleRef.current.setup({
      scope,
      reportingOptions: {
        startSession: startGameInterruptionSession,
        recordEvent: recordGameInterruptionEvent,
        onChange: setReportingState,
      },
      completionOptions: {
        sendCompletion: (payload) => completionTransportRef.current(payload),
        validateResponse: (payload, requestedScope) => {
          const completed = getCompletedLevelResult(payload, requestedScope.levelKey);
          return completed?.isCompleted === true && Number.isFinite(Number(completed.finalScore));
        },
        onSuccess: (payload) => { completionResponseRef.current = payload; },
        onError: (error) => { completionErrorRef.current = error; },
        onChange: setCompletionSaveState,
      },
    });
    reportingControllerRef.current = owned.reportingController;
    completionFlowRef.current = owned.completionFlow;
    completionResponseRef.current = null;
    completionErrorRef.current = null;
    if (!levelCompleted) {
      void owned.reportingController.startSession();
    }
    return () => {
      interruptionLifecycleRef.current.cleanup(owned);
      if (reportingControllerRef.current === owned.reportingController) reportingControllerRef.current = null;
      if (completionFlowRef.current === owned.completionFlow) completionFlowRef.current = null;
    };
  }, [classroomId, gameAccountId, levelCompleted, levelConfig?.progressKey]);

  useEffect(() => {
    const controller = ensureGameOutcomeOperationController(
      outcomeOperationControllerRef,
      outcomeOperationScopeRef.current,
    );
    return () => {
      disposeGameOutcomeOperationController(outcomeOperationControllerRef, controller);
    };
  }, []);

  useEffect(() => {
    const controller = fullscreenControllerRef.current;
    if (!fullscreenScopeApplicable) {
      controller.invalidate();
      return undefined;
    }

    controller.setScope({
      accountId: gameAccountId,
      classroomId,
      levelIdentity: levelConfig.progressKey,
      element: gamePageRef.current,
    });
    return undefined;
  }, [classroomId, fullscreenScopeApplicable, gameAccountId, levelConfig?.progressKey]);

  useEffect(() => {
    const owner = fullscreenBgmOwnerRef.current;
    if (fullscreenState.gameplayPermitted) {
      bgmManager.resumeTemporarily(owner);
    } else {
      bgmManager.pauseTemporarily(owner);
      dialogueSfxManager.stop();
    }
  }, [fullscreenState.gameplayPermitted]);

  useEffect(() => () => {
    bgmManager.resumeTemporarily(fullscreenBgmOwnerRef.current);
  }, []);

  useEffect(() => {
    sessionPermissionSyncRef.current?.(fullscreenState.gameplayPermitted);
    if (!fullscreenState.gameplayPermitted || !pendingEvaluationOutcomeRef.current) return;
    const pendingOutcome = pendingEvaluationOutcomeRef.current;
    pendingEvaluationOutcomeRef.current = null;
    outcomeHandlerRef.current?.(pendingOutcome);
  }, [fullscreenState.gameplayPermitted]);

  const continueFullscreenGameplay = () => {
    if (reportingRequired && reportingState.sessionStatus !== "current") return;
    fullscreenOpenerRef.current = document.activeElement;
    const operation = fullscreenControllerRef.current?.continueGameplay();
    if (!operation) return;
    void Promise.resolve(operation).then((permitted) => {
      if (!permitted || !gameplayPermittedRef.current) return;
      if (!restoreDialogFocus(fullscreenOpenerRef.current)) gamePageRef.current?.focus?.();
      fullscreenOpenerRef.current = null;
    });
  };

  useEffect(() => {
    if (!fullscreenGateApplicable || fullscreenState.gameplayPermitted || isPortraitGameBlocked) return undefined;
    focusDialog(gamePageRef.current?.querySelector?.(`.${styles.fullscreenGateDialog}`), fullscreenContinueRef.current);
    const onKeyDown = (event) => handleDialogKeyDown({
      event,
      dialog: gamePageRef.current?.querySelector?.(`.${styles.fullscreenGateDialog}`),
      disabled: true,
      onDismiss: () => {},
    });
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [fullscreenGateApplicable, fullscreenState.gameplayPermitted, isPortraitGameBlocked]);

  const syncHintState = useCallback((payload = {}) => {
    if (payload.hintUnlockThreshold != null) {
      setHintUnlockThreshold(payload.hintUnlockThreshold);
    }
    if (payload.hintsEnabled != null) {
      hintsEnabledRef.current = payload.hintsEnabled !== false;
    }
    if (payload.hintUnlocked != null) setHintUnlocked(Boolean(payload.hintUnlocked));
    if (payload.hintUsed != null) setHintUsed(Boolean(payload.hintUsed));
    if (Object.hasOwn(payload, "basicHint")) setBasicHint(payload.basicHint);
    if (Object.hasOwn(payload, "detailedHint")) setDetailedHint(payload.detailedHint);
    if (Object.hasOwn(payload, "personalizedHint")) setDetailedHint(payload.personalizedHint);
    if (Object.hasOwn(payload, "hintStage")) {
      if (hintContextRef.current.stage !== payload.hintStage) setHintFeedback(null);
      hintContextRef.current.stage = payload.hintStage;
      setHintStage(payload.hintStage);
    }
    if (Object.hasOwn(payload, "failureCode")) {
      if (hintContextRef.current.failureCode !== payload.failureCode) setHintFeedback(null);
      hintContextRef.current.failureCode = payload.failureCode;
    }
    if (payload.detailedHintUnlocked != null) {
      setDetailedHintUnlocked(Boolean(payload.detailedHintUnlocked));
    }
    if (payload.detailedHintXpCost != null) {
      setDetailedHintXpCost(Number(payload.detailedHintXpCost));
    }
    if (payload.currentXp != null) setCurrentXp(Number(payload.currentXp));
  }, []);

  const clearNextLevelTimer = useCallback(() => {
    if (!nextLevelTimerRef.current) {
      return;
    }

    window.clearTimeout(nextLevelTimerRef.current);
    nextLevelTimerRef.current = null;
  }, []);

  const stopForStaleAccess = useCallback(() => {
    outcomeOperationControllerRef.current?.invalidate();
    levelSessionActiveRef.current = false;
    activeTimerAnchorRef.current = null;
    heartbeatStopRef.current?.();
    clearNextLevelTimer();
    cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);
    setActiveHint(null);
    setShowHintPurchase(false);
    setGradeModal(null);
    void bgmManager.fadeOut();
    dialogueSfxManager.stop();
  }, [clearNextLevelTimer]);

  const handleStaleAccessError = useCallback((error) => {
    const payload = error?.response?.data;
    if (!payload || typeof payload !== "object") return false;

    const action = resolveLevelAssessmentAction({ classroomId, level: payload });
    const invalidAssessmentState = isLevelAssessmentRestriction(payload);
    if (!action && !invalidAssessmentState) return false;

    stopForStaleAccess();
    if (action?.routable && action.href) {
      navigate(action.href, { replace: true });
      return true;
    }

    setAccessRevoked({
      kind: action?.kind === "recovery" ? "recovery" : "invalid",
      label: action?.kind === "recovery"
        ? action.label
        : "Level access changed — return to the map",
    });
    return true;
  }, [classroomId, navigate, stopForStaleAccess]);

  useEffect(() => {
    if (accessRevoked) accessChangedRef.current?.focus();
  }, [accessRevoked]);

  const reportGameActivity = useCallback(async (isPlayingGame) => {
    try {
      await axios.post(
        buildApiUrl("/api/progress/activity"),
        { isPlayingGame },
        { headers: getGameAuthHeaders() },
      );
    } catch {
      // Activity reporting is best effort and must not interrupt the lesson.
    }
  }, []);

  useEffect(() => {
    clearNextLevelTimer();
    completionRequestRef.current = null;
    cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);
    setMergedLevelConfig(levelConfig);
    setDialogueScript(getDefaultDialogueScript(levelConfig));
    setActiveDialogueId(null);
    const draftKey = getDraftKey(levelConfig);
    const savedDraft = readGameDraft(getGameStorage(), draftKey);
    setCode(savedDraft ?? levelConfig?.defaultCode ?? "");
    setDraftRestored(Boolean(savedDraft && savedDraft !== levelConfig?.defaultCode));
    setResult(getIdleResult(levelConfig));
    setDialogueStep(0);
    setTypedCharacters(0);
    deferredIntroRef.current = tutorialRequestedRef.current && shouldStartWithDialogue(levelConfig);
    pendingDialogueRef.current = null;
    setShowStoryIntro(shouldStartWithDialogue(levelConfig) && !tutorialRequestedRef.current);
    setIsCodeLocked(isCodeLockedByDialogue(levelConfig));
    setFailedAttempts(0);
    setHintUnlockThreshold(3);
    setHintUnlocked(false);
    setHintUsed(false);
    setBasicHint(null);
    setDetailedHint(null);
    setHintStage(null);
    hintContextRef.current = { stage: null, failureCode: null };
    setHintFeedback(null);
    setDetailedHintUnlocked(false);
    setDetailedHintXpCost(null);
    setCurrentXp(null);
    setActiveHint(null);
    setShowHintPurchase(false);
    setIsPurchasingHint(false);
    hintsEnabledRef.current = true;
    failedAttemptsRef.current = 0;
    setElapsedSeconds(0);
    elapsedSecondsRef.current = 0;
    confirmedSecondsRef.current = 0;
    activeTimerAnchorRef.current = null;
    levelSessionIdRef.current = null;
    levelSessionActiveRef.current = false;
    heartbeatStopRef.current = null;
    pendingEvaluationOutcomeRef.current = null;
    setEffectiveDueAt(null);
    setHasDeadlineExtension(false);
    setDeadlineExpired(false);
    setAccessRevoked(null);
  }, [classroomId, clearNextLevelTimer, gameAccountId, levelConfig]);

  const { bgmVolume, bgmMuted, sfxVolume, sfxMuted } = audioPreferences;

  useEffect(() => {
    try {
      localStorage.setItem(MOTION_PREFERENCE_KEY, String(reducedMotion));
    } catch {
      // Preferences remain usable for this session when storage is unavailable.
    }
    saveAudioPreferences(audioPreferences);
    bgmManager.setMusicPreferences({ volume: bgmVolume, muted: bgmMuted });
    dialogueSfxManager.setSfxPreferences({ volume: sfxVolume, muted: sfxMuted });
    dialogueSfxManager.preload();
    gameEvents.emit(GAME_ACCESSIBILITY_CHANGED, { isMuted: sfxMuted, reducedMotion });
  }, [audioPreferences, bgmMuted, bgmVolume, reducedMotion, sfxMuted, sfxVolume, levelConfig?.levelNumber]);

  useEffect(() => () => dialogueSfxManager.stop(), []);

  useEffect(() => {
    if (!levelConfig?.progressKey) return;
    let cancelled = false;
    axios
      .get(
        buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/content`, classroomId)),
        { headers: getGameAuthHeaders() },
      )
      .then((res) => {
        if (cancelled) return;
        const override = res.data?.override;
        if (!override) return;

        const merged = { ...levelConfig };

        if (override.hintsEnabled === false) {
          hintsEnabledRef.current = false;
          setActiveHint(null);
        } else {
          hintsEnabledRef.current = true;
        }
        const threshold = Number(override.hintUnlockThreshold) || 3;
        setHintUnlockThreshold(threshold);
        setHintUnlocked(
          override.hintsEnabled !== false && failedAttemptsRef.current >= threshold,
        );

        if (override.lessonCardTitle != null) {
          merged.lessonCard = { ...merged.lessonCard, title: override.lessonCardTitle };
        }
        if (override.lessonCardDescription != null) {
          merged.lessonCard = { ...merged.lessonCard, description: override.lessonCardDescription };
        }
        if (override.goalTitle != null) {
          merged.goal = { ...merged.goal, title: override.goalTitle };
        }
        if (override.goalDescription != null) {
          merged.goal = { ...merged.goal, description: override.goalDescription };
        }
        if (Array.isArray(override.instructionItems)) {
          merged.instruction = { ...merged.instruction, items: override.instructionItems };
        }
        if (override.defaultCode != null) {
          merged.defaultCode = override.defaultCode;
          const draftKey = getDraftKey(levelConfig);
          const savedDraft = readGameDraft(getGameStorage(), draftKey);
          if (!savedDraft) setCode(override.defaultCode);
        }
        if (override.validatorConfig != null) {
          merged.validatorConfig = override.validatorConfig;
          const newValidator = buildValidatorFromConfig(override.validatorConfig);
          if (newValidator) merged.validateCode = newValidator;
        }

        setMergedLevelConfig(merged);
      })
      .catch((error) => {
        if (!cancelled) handleStaleAccessError(error, "protected-content");
      });
    return () => { cancelled = true; };
  }, [classroomId, handleStaleAccessError, levelConfig]);

  useEffect(() => {
    if (!levelConfig?.progressKey) return;
    let cancelled = false;
    let heartbeatTimer = null;
    let transitionPromise = Promise.resolve();
    let sessionStarting = false;
    const syncTimer = (activeSeconds) => {
      const seconds = Math.max(0, Number(activeSeconds) || 0);
      confirmedSecondsRef.current = seconds;
      elapsedSecondsRef.current = seconds;
      activeTimerAnchorRef.current = Date.now();
      setElapsedSeconds(seconds);
    };
    const stopHeartbeat = () => {
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    };
    heartbeatStopRef.current = stopHeartbeat;
    const handleAccessError = (error) => {
      const code = error.response?.data?.code;
      if (code === "DEADLINE_PASSED") {
        outcomeOperationControllerRef.current?.invalidate();
        levelSessionActiveRef.current = false;
        stopHeartbeat();
        cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);
        setEffectiveDueAt(error.response.data.effectiveDueAt ?? null);
        setDeadlineExpired(true);
      } else if (code === "LEVEL_SESSION_REPLACED") {
        outcomeOperationControllerRef.current?.invalidate();
        levelSessionActiveRef.current = false;
        stopHeartbeat();
        setResult({ type: "error", message: error.response.data.message });
      }
    };
    const heartbeat = async () => {
      if (cancelled || !gameplayPermittedRef.current || document.hidden || !levelSessionActiveRef.current) return;
      const syncId = createRequestId();
      try {
        const response = await axios.post(
          buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/heartbeat`, classroomId)),
          { sessionId: levelSessionIdRef.current, syncId },
          { headers: getGameAuthHeaders() },
        );
        if (!cancelled) syncTimer(response.data.activeSeconds);
      } catch (error) {
        if (!cancelled) {
          handleStaleAccessError(error, "session-heartbeat") || handleAccessError(error);
        }
      }
    };
    const scheduleHeartbeat = (seconds = 30) => {
      stopHeartbeat();
      heartbeatTimer = window.setInterval(heartbeat, Math.max(20, seconds) * 1000);
    };
    const startSession = async () => {
      if (cancelled || sessionStarting || levelSessionActiveRef.current
        || !gameplayPermittedRef.current || document.hidden) return;
      sessionStarting = true;
      const sessionId = createRequestId();
      levelSessionIdRef.current = sessionId;
      try {
        const response = await axios.post(
          buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/start`, classroomId)),
          { sessionId },
          { headers: getGameAuthHeaders() },
        );
        if (cancelled) return;
        syncTimer(response.data.activeSeconds);
        setEffectiveDueAt(response.data.effectiveDueAt ?? null);
        setHasDeadlineExtension(Boolean(response.data.hasExtension));
        const dbAttempts = response.data.attemptCount ?? 0;
        failedAttemptsRef.current = dbAttempts;
        setFailedAttempts(dbAttempts);
        syncHintState(response.data);
        levelSessionActiveRef.current = !response.data.ephemeral;
        if (!response.data.ephemeral) scheduleHeartbeat(response.data.heartbeatIntervalSeconds);
      } catch (error) {
        if (!cancelled) {
          handleStaleAccessError(error, "session-start") || handleAccessError(error);
        }
      } finally {
        sessionStarting = false;
      }
    };
    const endSession = async (keepalive = false) => {
      stopHeartbeat();
      levelSessionActiveRef.current = false;
      const sessionId = levelSessionIdRef.current;
      if (!sessionId) return;
      levelSessionIdRef.current = null;
      const url = buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/end`, classroomId));
      const payload = {
        sessionId,
        syncId: createRequestId(),
      };
      if (keepalive) {
        void fetch(url, {
          method: "POST",
          headers: { ...getGameAuthHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        });
        return;
      }
      try {
        const response = await axios.post(url, payload, { headers: getGameAuthHeaders() });
        if (!cancelled && response.data.ended) syncTimer(response.data.activeSeconds);
      } catch (error) {
        if (!cancelled) handleStaleAccessError(error, "session-end");
        // Heartbeat staleness still prevents indefinite accumulation for ordinary failures.
      }
    };
    const syncPermission = (permitted) => {
      transitionPromise = transitionPromise.then(() => (
        permitted && !document.hidden ? startSession() : endSession(true)
      ));
    };
    const handlePageHide = () => void endSession(true);

    sessionPermissionSyncRef.current = syncPermission;
    syncPermission(gameplayPermittedRef.current);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      cancelled = true;
      stopHeartbeat();
      if (heartbeatStopRef.current === stopHeartbeat) heartbeatStopRef.current = null;
      window.removeEventListener("pagehide", handlePageHide);
      if (sessionPermissionSyncRef.current === syncPermission) sessionPermissionSyncRef.current = null;
      void endSession(true);
    };
  }, [classroomId, gameAccountId, handleStaleAccessError, levelConfig, syncHintState]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!gameplayPermittedRef.current || !levelSessionActiveRef.current
        || document.hidden || activeTimerAnchorRef.current == null) return;
      const seconds = confirmedSecondsRef.current
        + Math.max(0, Math.floor((Date.now() - activeTimerAnchorRef.current) / 1000));
      elapsedSecondsRef.current = seconds;
      setElapsedSeconds(seconds);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const showTriggeredDialogue = useCallback((payload = {}) => {
    const { dialogueId = null, dialogueSteps = null } = payload;
    const nextDialogueScript =
      Array.isArray(dialogueSteps) && dialogueSteps.length > 0
        ? dialogueSteps
        : getDefaultDialogueScript(levelConfig);

    if (!nextDialogueScript.length) {
      setIsCodeLocked(false);
      return;
    }

    setDialogueScript(nextDialogueScript);
    setActiveDialogueId(dialogueId);
    setDialogueStep(0);
    setTypedCharacters(0);
    setIsCodeLocked(true);
    setShowStoryIntro(true);
  }, [levelConfig]);

  useEffect(() => {
    if (!levelConfig) return undefined;
    const handleDialogueTriggered = (payload = {}) => {
      if (payload.levelNumber !== levelConfig.levelNumber) return;
      if (tutorialRequestedRef.current) {
        pendingDialogueRef.current = payload;
        return;
      }
      showTriggeredDialogue(payload);
    };
    gameEvents.on(GAME_LEVEL_DIALOGUE_TRIGGERED, handleDialogueTriggered);
    return () => gameEvents.off(GAME_LEVEL_DIALOGUE_TRIGGERED, handleDialogueTriggered);
  }, [levelConfig, showTriggeredDialogue]);

  useEffect(() => {
    if (!levelConfig) {
      return undefined;
    }

    const reportPermission = (active) => {
      if (gameActivityActiveRef.current === active) return;
      gameActivityActiveRef.current = active;
      reportGameActivity(active);
    };
    reportPermission(gameplayPermittedRef.current && !document.hidden);
    const heartbeatTimer = window.setInterval(() => {
      if (gameplayPermittedRef.current && !document.hidden) reportGameActivity(true);
    }, 30_000);

    return () => {
      window.clearInterval(heartbeatTimer);
      reportPermission(false);
    };
  }, [gameAccountId, levelConfig, reportGameActivity]);

  useEffect(() => {
    if (gameActivityActiveRef.current === fullscreenState.gameplayPermitted) return;
    gameActivityActiveRef.current = fullscreenState.gameplayPermitted;
    reportGameActivity(fullscreenState.gameplayPermitted);
  }, [fullscreenState.gameplayPermitted, reportGameActivity]);

  completionTransportRef.current = ({
    activityId,
    sourceCode,
    interruptionEvents,
    signal,
  }) => {
    if (!levelConfig?.progressKey) return Promise.resolve(null);
    const request = getOrStartGameCompletionRequest(completionRequestRef, () => axios
      .put(
        buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}`, classroomId)),
        {
          progressPercent: 100,
          isCompleted: true,
          sourceCode,
          activityId,
          interruptionEvents,
        },
        { headers: getGameAuthHeaders(), signal },
      )
      .then((response) => response.data));
    void request.finally(() => {
      clearGameCompletionRequest(completionRequestRef, request);
    }).catch(() => {});
    return request;
  };

  const presentSavedCompletion = useCallback(async (progressPayload, operation) => {
    const completedLevel = getCompletedLevelResult(progressPayload, levelConfig.progressKey);
    const savedScore = Number(completedLevel?.finalScore);
    if (!completedLevel || !Number.isFinite(savedScore)) {
      operation.apply(() => setResult({
        type: "error",
        message: "Level cleared, but the saved grade could not be loaded. Refresh the page to confirm progress.",
      }));
      return false;
    }

    operation.apply(() => {
      levelSessionActiveRef.current = false;
      setLevelCompleted(true);
      const draftKey = getDraftKey(levelConfig);
      removeGameDraft(getGameStorage(), draftKey);
      setCurrentXp(progressPayload.xpAward?.totalXp ?? progressPayload.summary?.xp ?? currentXp);
    });

    const verifiedClassroomId = Number(classroomId);
    let authoritativeProgress = progressPayload;
    if (Number.isSafeInteger(verifiedClassroomId) && verifiedClassroomId > 0) {
      try {
        const progress = await operation.wait(getProgress({ classroomId: verifiedClassroomId }));
        if (!progress.current) return false;
        authoritativeProgress = progress.value;
      } catch {
        if (!operation.isCurrent()) return false;
        authoritativeProgress = null;
      }
    }
    if (!operation.isCurrent()) return false;
    const lessonAction = createGameCompletionAction({ progress: authoritativeProgress, levelConfig });
    operation.apply(() => setGradeModal({
      score: savedScore,
      grade: completedLevel?.grade ?? "B",
      attempts: completedLevel?.attemptCount ?? failedAttemptsRef.current,
      timeSeconds: completedLevel?.timeSpentSeconds ?? elapsedSecondsRef.current,
      isFinalLevel: levelConfig.levelNumber === 30,
      nextLevelKey: progressPayload.summary?.currentLevelKey === levelConfig.progressKey
        ? null
        : progressPayload.summary?.currentLevelKey ?? null,
      xpAward: progressPayload.xpAward,
      totalXp: progressPayload.xpAward?.totalXp ?? progressPayload.summary?.xp ?? 0,
      completionDeductions: progressPayload.completionDeductions ?? null,
      lessonAction,
      classroomId: authoritativeProgress?.classroomId
        ?? (Number.isSafeInteger(verifiedClassroomId) && verifiedClassroomId > 0 ? verifiedClassroomId : null),
    }));
    completionRetryRef.current = null;
    return true;
  }, [classroomId, currentXp, levelConfig]);

  useEffect(() => {
    if (!levelConfig) {
      return undefined;
    }

    const handleOutcome = (payload) => {
      const { levelNumber: outcomeLevelNumber, status, message, shouldProceed } = payload;
      if (!shouldAcceptEvaluationOutcome({
        outcomeLevelNumber,
        currentLevelNumber: levelConfig.levelNumber,
        evaluationRunning: evaluationInFlightRef.current,
      })) {
        return;
      }
      if (!gameplayPermittedRef.current) {
        pendingEvaluationOutcomeRef.current = payload;
        return;
      }
      const operation = outcomeOperationControllerRef.current?.begin();
      if (!operation) return;
      const activityId = evaluationActivityIdRef.current ?? createRequestId();
      cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);

      if (status === "success") {
        if (levelConfig.levelNumber === 30) void bgmManager.fadeOut();
        setResult({
          type: "success",
          message: message ?? levelConfig.successResultMessage,
        });

        if (shouldProceed) {
          const runCompletionSave = async (saveOperation, retry = false) => {
            completionErrorRef.current = null;
            const saved = await saveOperation.wait(
              retry
                ? completionFlowRef.current.retry()
                : completionFlowRef.current.begin({
                  activityId,
                  sourceCode: code ?? "",
                  reportingRequired,
                }),
            );
            if (!saved.current) return false;
            if (saved.value) {
              const progressPayload = completionResponseRef.current;
              return presentSavedCompletion(progressPayload, saveOperation);
            }

            const error = completionErrorRef.current;
            if (error && handleStaleAccessError(error, "completion-save")) return false;
            if (error?.response?.data?.code === "DEADLINE_PASSED") {
              saveOperation.apply(() => {
                levelSessionActiveRef.current = false;
                setEffectiveDueAt(error.response.data.effectiveDueAt ?? null);
                setDeadlineExpired(true);
              });
              outcomeOperationControllerRef.current?.invalidate();
              return false;
            }
            const saveState = completionFlowRef.current.getState();
            saveOperation.apply(() => setResult({
              type: "error",
              message: saveState.status === "draining"
                ? "Level cleared. Finish saving pending interruption reports, then retry completion without running the code again."
                : saveState.error?.message
                  ?? "Level cleared, but progress could not be saved. Retry this completion without running the code again.",
            }));
            completionRetryRef.current = () => {
              const retryOperation = outcomeOperationControllerRef.current?.begin();
              return retryOperation ? runCompletionSave(retryOperation, true) : Promise.resolve(false);
            };
            return false;
          };

          // The completion boundary closes reporting intake and fullscreen
          // synchronously. Later browser signals cannot fall outside the batch.
          gameplayPermittedRef.current = false;
          fullscreenControllerRef.current?.beginCompletionBoundary();
          void runCompletionSave(operation);
        }

        return;
      }

      if (levelConfig?.progressKey) {
        void (async () => {
          try {
            const attempt = await operation.wait(axios.post(
              buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/attempt`, classroomId)),
              { sourceCode: code ?? "", activityId },
              { headers: getGameAuthHeaders() },
            ));
            if (!attempt.current) return;
            operation.apply(() => {
              failedAttemptsRef.current = attempt.value.data.attemptCount;
              setFailedAttempts(attempt.value.data.attemptCount);
              syncHintState(attempt.value.data);
            });
          } catch (error) {
            operation.apply(() => {
              handleStaleAccessError(error, "failed-attempt");
            });
          }
        })();
      }

      setResult({
        type: "error",
        message: message ?? levelConfig.errorResultMessage,
      });
    };

    outcomeHandlerRef.current = handleOutcome;
    gameEvents.on(GAME_LEVEL_OUTCOME, handleOutcome);

    return () => {
      gameEvents.off(GAME_LEVEL_OUTCOME, handleOutcome);
      if (outcomeHandlerRef.current === handleOutcome) outcomeHandlerRef.current = null;
      pendingEvaluationOutcomeRef.current = null;
      clearNextLevelTimer();
    };
  }, [classroomId, clearNextLevelTimer, code, gameAccountId, handleStaleAccessError, levelConfig, mergedLevelConfig, presentSavedCompletion, reportingRequired, syncHintState]);

  const resultClassName = useMemo(() => {
    if (result.type === "success") {
      return `${styles.resultBanner} ${styles.resultSuccess}`;
    }

    if (result.type === "error") {
      return `${styles.resultBanner} ${styles.resultError}`;
    }

    return styles.resultBanner;
  }, [result.type]);

  const runLevelCheck = () => {
    if (!gameplayPermittedRef.current) return;
    if (tutorialRequestedRef.current) return;
    if (evaluationInFlightRef.current) return;
    if (isCodeLocked) {
      setResult({
        type: "error",
        message: "Reach the NPC and finish the dialogue first.",
      });
      return;
    }

    if (!mergedLevelConfig?.validateCode) {
      setResult({
        type: "error",
        message: "Level validator is not configured.",
      });
      return;
    }

    clearNextLevelTimer();

    const sourceCode = code ?? "";
    const validation = mergedLevelConfig.validateCode(sourceCode);
    evaluationActivityIdRef.current = createRequestId();

    try {
      dispatchEvaluation(evaluationLifecycleRef.current, () => {
        gameEvents.emit(GAME_LEVEL_CODE_EVALUATED, {
          levelNumber: mergedLevelConfig.levelNumber,
          isCorrect: validation.isCorrect,
          message: validation.message,
          sourceCode,
          configuredVariableName:
            mergedLevelConfig.validatorConfig?.variableName ??
            mergedLevelConfig.validatorConfig?.goals?.[0]?.name ??
            null,
          ...(validation.payload ?? {}),
        });
      });
    } catch (error) {
      cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);
      throw error;
    }

    setResult({
      type: validation.isCorrect ? "success" : "error",
      message: validation.message,
    });
  };
  runLevelCheckRef.current = runLevelCheck;

  const handleEditorMount = useCallback((editor, monaco) => {
    editor.addAction({
      id: "sharprunner-run-code",
      label: "Run level code",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => runLevelCheckRef.current?.(),
    });
  }, []);

  const exitButton = () => {
    commitIntentionalGameExit({
      fullscreenController: fullscreenControllerRef.current,
      navigate,
    });
  };

  const openBasicHint = async () => {
    if (!gameplayPermittedRef.current) return;
    if (tutorialRequestedRef.current) return;
    if (!basicHint || !hintUnlocked || !hintsEnabledRef.current) return;
    const opener = document.activeElement;
    try {
      const response = await axios.post(
        buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/hint-use`, classroomId)),
        {},
        { headers: getGameAuthHeaders() },
      );
      syncHintState(response.data);
      if (response.data?.basicHint) {
        hintOpenerRef.current = opener;
        setActiveHint({ title: "Basic Hint · Free", text: response.data.basicHint });
      }
    } catch (error) {
      if (handleStaleAccessError(error, "basic-hint")) return;
      setResult({
        type: "error",
        message: error.response?.data?.message ?? "The hint could not be opened.",
      });
    }
  };

  const openDetailedHint = () => {
    if (!gameplayPermittedRef.current) return;
    if (tutorialRequestedRef.current) return;
    if (detailedHintUnlocked && detailedHint) {
      hintOpenerRef.current = document.activeElement;
      setActiveHint({
        title: hintStage === "stronger" ? "Stronger Guidance · Unlocked" : "Personalized Hint · Unlocked",
        text: detailedHint,
        personalized: true,
      });
      return;
    }
    if (currentXp < detailedHintXpCost) {
      setResult({
        type: "error",
        message: `You need ${detailedHintXpCost} XP to unlock the personalized hint. Current XP: ${currentXp ?? 0}.`,
      });
      return;
    }
    hintOpenerRef.current = document.activeElement;
    setShowHintPurchase(true);
  };

  const purchaseDetailedHintNow = async () => {
    if (!gameplayPermittedRef.current) return;
    if (tutorialRequestedRef.current) return;
    if (isPurchasingHint) return;
    setIsPurchasingHint(true);
    try {
      const response = await axios.post(
        buildApiUrl(
          buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/detailed-hint-purchase`, classroomId),
        ),
        {},
        { headers: getGameAuthHeaders() },
      );
      syncHintState(response.data);
      setShowHintPurchase(false);
      if (response.data?.personalizedHint ?? response.data?.detailedHint) {
        setActiveHint({
          title: "Personalized Hint · Unlocked",
          text: response.data.personalizedHint ?? response.data.detailedHint,
          personalized: true,
        });
      }
      toast.success(
        response.data?.purchased
          ? `Personalized hint unlocked for ${response.data.detailedHintXpCost} XP.`
          : "Personalized hint was already unlocked. No XP was charged.",
      );
    } catch (error) {
      if (handleStaleAccessError(error, "detailed-hint")) return;
      const message =
        error.response?.data?.message ?? "The personalized hint could not be unlocked.";
      if (error.response?.data?.currentXp != null) {
        setCurrentXp(Number(error.response.data.currentXp));
      }
      setShowHintPurchase(false);
      setResult({ type: "error", message });
      toast.error(message);
    } finally {
      setIsPurchasingHint(false);
    }
  };

  const submitHintFeedback = async (helpful) => {
    if (!gameplayPermittedRef.current) return;
    if (!activeHint?.personalized || hintFeedback != null) return;
    try {
      await axios.post(
        buildApiUrl(buildExactClassroomProgressUrl(`/api/progress/level/${levelConfig.progressKey}/hint-feedback`, classroomId)),
        { helpful },
        { headers: getGameAuthHeaders() },
      );
      setHintFeedback(helpful);
    } catch (error) {
      if (handleStaleAccessError(error, "hint-feedback")) return;
      setResult({
        type: "error",
        message: error.response?.data?.message ?? "Your hint feedback could not be saved.",
      });
    }
  };

  const resetCode = () => {
    if (!gameplayPermittedRef.current) return;
    const defaultCode = mergedLevelConfig?.defaultCode ?? levelConfig?.defaultCode ?? "";
    if (
      levelConfig?.levelNumber === 30 &&
      code !== defaultCode &&
      !window.confirm("Reset the final compile? Your current draft will be replaced.")
    ) {
      return;
    }
    const draftKey = getDraftKey(levelConfig);
    invalidateGameOutcomeForReset(
      outcomeOperationControllerRef.current,
      completionRequestRef,
    );
    completionFlowRef.current?.reset();
    fullscreenControllerRef.current?.resetCompletionBoundary();
    completionRetryRef.current = null;
    completionResponseRef.current = null;
    completionErrorRef.current = null;
    cancelEvaluation(evaluationLifecycleRef.current, evaluationActivityIdRef);
    removeGameDraft(getGameStorage(), draftKey);
    setCode(defaultCode);
    setDraftRestored(false);
    setResult(getIdleResult(mergedLevelConfig));
    gameEvents.emit(GAME_LEVEL_RESET, { levelNumber: levelConfig?.levelNumber });
  };

  const updateCode = (nextValue) => {
    if (!gameplayPermittedRef.current) return;
    const nextCode = nextValue ?? "";
    setCode(nextCode);
    const draftKey = getDraftKey(levelConfig);
    if (!draftKey) return;
    try {
      localStorage.setItem(draftKey, nextCode);
    } catch {
      // Draft recovery is optional when storage is unavailable.
    }
  };

  const activeDialogue = dialogueScript[dialogueStep];
  const isLastDialogue = dialogueScript.length > 0
    ? dialogueStep === dialogueScript.length - 1
    : true;

  const totalStepCharacters = useMemo(() => {
    if (!activeDialogue) {
      return 0;
    }

    return activeDialogue.lines.reduce((sum, line) => sum + line.text.length, 0);
  }, [activeDialogue]);

  const activeDialogueText = useMemo(
    () => activeDialogue?.lines.map((line) => line.text).join("") ?? "",
    [activeDialogue],
  );

  const isTyping = Boolean(activeDialogue) && typedCharacters < totalStepCharacters;

  const displayedLines = useMemo(() => {
    if (!activeDialogue) {
      return [];
    }

    let remaining = typedCharacters;

    return activeDialogue.lines.map((line) => {
      if (remaining <= 0) {
        return { ...line, visibleText: "" };
      }

      const visibleText = line.text.slice(0, remaining);
      remaining -= line.text.length;
      return { ...line, visibleText };
    });
  }, [activeDialogue, typedCharacters]);

  useEffect(() => {
    dialogueSfxManager.stop();
    previousTypedCharactersRef.current = 0;
    setTypedCharacters(0);
  }, [dialogueStep, levelConfig?.levelNumber, activeDialogueId]);

  useEffect(() => {
    const previous = previousTypedCharactersRef.current;
    previousTypedCharactersRef.current = typedCharacters;

    if (!fullscreenState.gameplayPermitted || !showStoryIntro || !activeDialogue) return;
    if (shouldPlayDialogueBlipForProgress(activeDialogueText, previous, typedCharacters)) {
      dialogueSfxManager.playBlip();
    }
  }, [activeDialogue, activeDialogueText, fullscreenState.gameplayPermitted, showStoryIntro, typedCharacters]);

  useEffect(() => {
    if (!fullscreenState.gameplayPermitted || !showStoryIntro) dialogueSfxManager.stop();
  }, [fullscreenState.gameplayPermitted, showStoryIntro]);

  useEffect(() => {
    if (
      fullscreenState.gameplayPermitted
      && showStoryIntro
      && activeDialogue
      && totalStepCharacters > 0
      && typedCharacters >= totalStepCharacters
    ) {
      dialogueSfxManager.stop();
    }
  }, [activeDialogue, fullscreenState.gameplayPermitted, showStoryIntro, totalStepCharacters, typedCharacters]);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) dialogueSfxManager.stop();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => document.removeEventListener("visibilitychange", stopWhenHidden);
  }, []);

  useEffect(() => {
    if (!fullscreenState.gameplayPermitted || !hintOpen) return undefined;
    const opener = hintOpenerRef.current;
    focusDialog(hintDialogRef.current, hintButtonRef.current);
    const onKeyDown = (event) => handleDialogKeyDown({
      event,
      dialog: hintDialogRef.current,
      disabled: false,
      onDismiss: () => setActiveHint(null),
    });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (gameplayPermittedRef.current) restoreDialogFocus(opener);
      hintOpenerRef.current = null;
    };
  }, [fullscreenState.gameplayPermitted, hintOpen]);

  useEffect(() => {
    if (!fullscreenState.gameplayPermitted || !showStoryIntro || !activeDialogue) return undefined;
    const focusTimer = window.setTimeout(() => dialogueButtonRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, [fullscreenState.gameplayPermitted, showStoryIntro, activeDialogue, activeDialogueId, dialogueStep]);

  const gradeModalOpen = Boolean(gradeModal);
  useEffect(() => {
    if (!gradeModalOpen) return undefined;
    focusDialog(gradeDialogRef.current, gradeButtonRef.current);
    const onKeyDown = (event) => handleDialogKeyDown({
      event,
      dialog: gradeDialogRef.current,
      disabled: true,
      onDismiss: () => {},
    });
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [gradeModalOpen]);

  useEffect(() => {
    if (!fullscreenState.gameplayPermitted || !showStoryIntro || !activeDialogue) {
      return undefined;
    }

    if (typedCharacters >= totalStepCharacters) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setTypedCharacters((current) => Math.min(current + 1, totalStepCharacters));
    }, DIALOGUE_TYPING_SPEED_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fullscreenState.gameplayPermitted, showStoryIntro, activeDialogue, typedCharacters, totalStepCharacters]);

  const nextDialogue = () => {
    if (!gameplayPermittedRef.current) return;
    if (!activeDialogue) {
      dialogueSfxManager.stop();
      setShowStoryIntro(false);
      return;
    }

    if (isTyping) {
      dialogueSfxManager.stop();
      setTypedCharacters(totalStepCharacters);
      return;
    }

    if (isLastDialogue) {
      dialogueSfxManager.stop();
      setShowStoryIntro(false);
      setIsCodeLocked(false);
      if (levelConfig) {
        gameEvents.emit(GAME_LEVEL_DIALOGUE_CLOSED, {
          levelNumber: levelConfig.levelNumber,
          dialogueId: activeDialogueId,
        });
      }
      setActiveDialogueId(null);
      return;
    }

    dialogueSfxManager.stop();
    setDialogueStep((current) => current + 1);
  };

  const finishTutorial = () => {
    const nextDialogue = finishGameTutorialSession({
      storage: getGameStorage(),
      userId: tutorialUserId,
      pendingDialogue: pendingDialogueRef.current,
      deferredIntro: deferredIntroRef.current,
    });
    tutorialRequestedRef.current = false;
    setTutorialRequested(false);
    pendingDialogueRef.current = null;
    deferredIntroRef.current = false;
    if (nextDialogue.kind === "triggered") {
      showTriggeredDialogue(nextDialogue.payload);
    } else if (nextDialogue.kind === "intro") {
      setShowStoryIntro(true);
    }
  };

  const replayTutorial = () => {
    if (!gameplayPermittedRef.current) return;
    if (showStoryIntro || activeHint || showHintPurchase || gradeModal) return;
    setShowAudioSettings(false);
    setActiveMobileTab("game");
    tutorialRequestedRef.current = true;
    setTutorialRequested(shouldOpenTutorial(getGameStorage(), tutorialUserId, { replay: true }));
  };

  const prepareTutorialStep = useCallback((step) => {
    if (isMobile && step.mobileTab) setActiveMobileTab(step.mobileTab);
  }, [isMobile]);

  const handleMobileTabKeyDown = (event, tab) => {
    const nextTab = getNextGameplayTab(tab, event.key);
    if (!nextTab) return;
    event.preventDefault();
    setActiveMobileTab(nextTab);
    mobileTabRefs.current[nextTab]?.focus();
  };

  const tutorialSteps = getGameTutorialSteps(levelConfig?.levelNumber);
  const parTimeSeconds = levelConfig?.parTimeSeconds ?? 900;
  const isOvertime = elapsedSeconds > parTimeSeconds;
  const timerMinutes = Math.floor(elapsedSeconds / 60).toString().padStart(2, "0");
  const timerSecondsDisplay = (elapsedSeconds % 60).toString().padStart(2, "0");
  const timerLabel = `${timerMinutes}:${timerSecondsDisplay}`;

  if (!levelConfig) {
    return (
      <div className={styles.gameContainer}>
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <h1>Unknown level</h1>
            <span>This level is not configured yet.</span>
          </div>
          <Button
            label="Back to Map"
            variant="outline"
            size="sm"
            onClick={() => navigate("/Map")}
          />
        </header>
      </div>
    );
  }

  if (deadlineExpired) {
    return (
      <div className={styles.gameContainer}>
        <div className={styles.deadlineBlocked} role="alert">
          <FiClock aria-hidden="true" />
          <h1>Deadline Passed</h1>
          {effectiveDueAt ? <p>Due: {formatPhilippineDeadline(effectiveDueAt)} (Philippine Time)</p> : null}
          <p>This level is no longer available. Contact your instructor if you need an extension.</p>
          <Button
            label="Back to Map"
            variant="primary"
            size="md"
            onClick={() => navigate(buildMapHref(classroomId))}
          />
        </div>
      </div>
    );
  }

  const uiAssetBase =
    levelConfig.dialogue?.assetBase ?? `${import.meta.env.BASE_URL}game/assets/ui/dialogue`;
  const portraitImage =
    activeDialogue?.portraitImage ??
    levelConfig.dialogue?.portraitImage ??
    "portrait_player_main.png";
  const portraitAlt =
    activeDialogue?.portraitAlt ??
    levelConfig.dialogue?.portraitAlt ??
    "Character portrait";
  const goalTitle = mergedLevelConfig?.goal?.title ?? "Goal";
  const goalDescription =
    mergedLevelConfig?.goal?.description ?? "Complete this level's coding objective.";
  const instructionTitle = mergedLevelConfig?.instruction?.title ?? "Instruction";
  const instructionItems = mergedLevelConfig?.instruction?.items ?? [];
  const instructionImportant = mergedLevelConfig?.instruction?.important ?? "";
  const instructionSuccess = mergedLevelConfig?.instruction?.success ?? "";
  const lessonCardTitle = mergedLevelConfig?.lessonCard?.title ?? "Lesson";
  const lessonCardDescription = mergedLevelConfig?.lessonCard?.description ?? "";
  const lessonCardSections = mergedLevelConfig?.lessonCard?.sections ?? [];
  const chapterLabel =
    levelConfig.chapterLabel ?? `Chapter ${levelConfig.levelNumber}`;

  if (accessRevoked) {
    return (
      <div className={styles.accessChangedPage}>
        <section
          ref={accessChangedRef}
          className={styles.accessChangedPanel}
          role="alert"
          aria-live="assertive"
          tabIndex={-1}
        >
          <h1>
            {accessRevoked.kind === "recovery"
              ? "Post-Test attempts exhausted"
              : "Level access changed"}
          </h1>
          <p>{accessRevoked.label}</p>
          <Button
            label="Back to Map"
            variant="primary"
            size="md"
            onClick={() => navigate(buildMapHref(classroomId), { replace: true })}
          />
        </section>
      </div>
    );
  }

  return (
    <div className={styles.gameContainer} ref={gamePageRef} tabIndex={-1}>
      {isPortraitGameBlocked && (
        <div className={styles.orientationOverlay} role="presentation">
          <div
            ref={orientationDialogRef}
            className={styles.orientationPrompt}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="orientation-title"
            aria-describedby="orientation-description"
            tabIndex={-1}
          >
            <FiSmartphone className={styles.orientationIcon} aria-hidden="true" />
            <h2 id="orientation-title">Rotate your device</h2>
            <p id="orientation-description">Gameplay is paused in portrait. Rotate to landscape to continue this level.</p>
          </div>
        </div>
      )}
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1>{levelConfig.title}</h1>
          <span>{levelConfig.subtitle}</span>
          {effectiveDueAt ? (
            <small className={styles.dueLabel}>
              {hasDeadlineExtension ? "Extension granted · " : ""}Due {formatPhilippineDeadline(effectiveDueAt)}
            </small>
          ) : null}
        </div>
        <div className={styles.sessionStatus} aria-label="Level session status">
          <div className={isOvertime ? styles.timerOvertime : styles.timer}>
            <span className={styles.timerLabel}>Time spent</span>
            <span className={styles.timerValue}>{timerLabel}</span>
          </div>
          <div className={styles.tabChangeCounter} aria-live="polite">
            <span>Tab changes</span>
            <strong>{fullscreenState.interruptionCount}</strong>
            <small>Includes fullscreen exits and leaving the game tab.</small>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.tutorialReplayButton}
            onClick={replayTutorial}
            disabled={showStoryIntro || Boolean(activeHint) || showHintPurchase || Boolean(gradeModal) || isPortraitGameBlocked}
            aria-label="Replay game tutorial"
            title="Replay game tutorial"
          >
            Tutorial
          </button>
          <Button label="Exit" variant="outline" size="sm" onClick={exitButton} />
        </div>
      </header>

      <nav className={styles.mobileTabs} aria-label="Gameplay panels" role="tablist">
        {GAMEPLAY_TABS.map((tab) => (
          <button
            key={tab}
            id={`gameplay-tab-${tab}`}
            ref={(element) => { mobileTabRefs.current[tab] = element; }}
            type="button"
            className={activeMobileTab === tab ? styles.mobileTabActive : ""}
            onClick={() => setActiveMobileTab(tab)}
            onKeyDown={(event) => handleMobileTabKeyDown(event, tab)}
            aria-selected={activeMobileTab === tab}
            aria-controls={tab === "game" ? "phaser-canvas-root" : `gameplay-panel-${tab}`}
            role="tab"
            tabIndex={activeMobileTab === tab ? 0 : -1}
          >
            {tab === "game" ? "Game" : tab === "code" ? "Code" : "Lesson"}
          </button>
        ))}
      </nav>

      <main className={styles.mainLayout}>
        <div className={styles.upperRow}>
          <div
            id="phaser-canvas-root"
            data-game-tutorial-target="world"
            className={`${styles.phaserCanvasRoot} ${activeMobileTab === "game" ? styles.mobilePanelActive : styles.mobilePanelInactive}`}
            role={isMobile ? "tabpanel" : undefined}
            aria-labelledby={isMobile ? "gameplay-tab-game" : undefined}
            aria-hidden={isMobile ? activeMobileTab !== "game" : undefined}
            inert={isMobile && activeMobileTab !== "game" ? true : undefined}
          >
            <Game
              scene={levelConfig.scene}
              sceneKey={levelConfig.sceneKey ?? `level-${levelConfig.levelNumber}`}
              levelNumber={levelConfig.levelNumber}
              isMuted={sfxMuted}
              sfxVolume={sfxVolume}
              onCameraAvailabilityChange={setCameraAvailable}
              recenterRequest={recenterRequest}
              paused={!fullscreenState.gameplayPermitted || isPortraitGameBlocked}
            />
            {cameraAvailable && (
              <button
                type="button"
                className={styles.recenterCameraButton}
                onClick={() => setRecenterRequest((request) => request + 1)}
                disabled={!fullscreenState.gameplayPermitted}
                aria-label="Recenter Camera"
                title="Recenter Camera"
              >
                <FiCrosshair aria-hidden="true" />
              </button>
            )}
            {fullscreenState.gameplayPermitted && activeHint && (
              <div className={styles.hintOverlay} role="presentation">
                <div ref={hintDialogRef} className={styles.hintBox} role="dialog" aria-modal="true" aria-labelledby="level-hint-title" tabIndex={-1}>
                  <div className={styles.hintHeader}>
                    <span id="level-hint-title" className={styles.hintTitle}>{activeHint.title}</span>
                    <button ref={hintButtonRef} type="button" className={styles.hintClose} onClick={() => setActiveHint(null)} aria-label="Close hint">✕</button>
                  </div>
                  <p className={styles.hintText}>{activeHint.text}</p>
                  {activeHint.personalized && (
                    <div className={styles.hintFeedback}>
                      <span>{hintFeedback == null ? "Was this hint helpful?" : "Thanks for your feedback."}</span>
                      {hintFeedback == null && (
                        <div className={styles.hintFeedbackActions}>
                          <button type="button" onClick={() => submitHintFeedback(true)}>Yes</button>
                          <button type="button" onClick={() => submitHintFeedback(false)}>No</button>
                        </div>
                      )}
                    </div>
                  )}
                  <button type="button" className={styles.hintDismiss} onClick={() => setActiveHint(null)}>Got it</button>
                </div>
              </div>
            )}
            {fullscreenState.gameplayPermitted && showStoryIntro && activeDialogue && (
              <div className={styles.storyOverlay} role="presentation">
                <div className={styles.storyContainer} role="dialog" aria-modal="true" aria-label={`${activeDialogue.speaker} dialogue`}>
                  <div className={styles.storyChapter}>{chapterLabel}</div>

                  <div className={styles.dialogueBox}>
                    <img
                      src={`${uiAssetBase}/dialogue_box.png`}
                      alt=""
                      className={styles.dialogueBoxSkin}
                    />

                    <div className={styles.portraitContainer}>
                      <img
                        src={`${uiAssetBase}/portrait_frame.png`}
                        alt=""
                        className={styles.portraitFrame}
                      />
                      <img
                        src={`${uiAssetBase}/${portraitImage}`}
                        alt={portraitAlt}
                        className={styles.portraitFace}
                      />
                    </div>

                    <div className={styles.nameTag}>
                      <img
                        src={`${uiAssetBase}/name_box.png`}
                        alt=""
                        className={styles.nameTagSkin}
                      />
                      <span>{activeDialogue.speaker}</span>
                    </div>

                    <div className={styles.dialogueTextBlock}>
                      {displayedLines.map((line) => (
                        <p
                          key={line.text}
                          className={`${styles.dialogueLine} ${
                            line.tone === "accent"
                              ? styles.dialogueAccent
                              : line.tone === "goal"
                                ? styles.dialogueGoal
                                : ""
                          }`}
                        >
                          {line.visibleText}
                        </p>
                      ))}
                      {isTyping && <span className={styles.typingCaret}>_</span>}
                    </div>

                    <div className={styles.storyAction}>
                      <img
                        src={`${uiAssetBase}/dialogue_finished_icon.png`}
                        alt=""
                        className={styles.dialogueCursor}
                      />
                    </div>

                    <div className={styles.dialogueButtonWrap}>
                      <Button
                        ref={dialogueButtonRef}
                        label={
                          isTyping
                            ? "Skip"
                            : isLastDialogue
                              ? activeDialogueId
                                ? "Continue"
                                : "Start Level"
                              : "Next"
                        }
                        variant="primary"
                        size="sm"
                        onClick={nextDialogue}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            id="gameplay-panel-code"
            data-game-tutorial-target="editor"
            className={`${styles.editorPanel} ${activeMobileTab === "code" ? styles.mobilePanelActive : styles.mobilePanelInactive}`}
            role={isMobile ? "tabpanel" : undefined}
            aria-labelledby={isMobile ? "gameplay-tab-code" : undefined}
            aria-hidden={isMobile ? activeMobileTab !== "code" : undefined}
            inert={isMobile && activeMobileTab !== "code" ? true : undefined}
            aria-busy={isEvaluationRunning || undefined}
          >
            <div className={styles.editorHeader}>
              <div className={styles.editorTitleGroup}>
                <span className={styles.editorLabel}>Code editor</span>
                <strong className={styles.editorLanguage}>C#</strong>
                {draftRestored && <span className={styles.draftStatus}>Draft restored</span>}
              </div>
              <div className={styles.editorActions}>
                <button type="button" className={styles.iconButton} onClick={resetCode} title="Reset code" aria-label="Reset code">
                  <FiRefreshCw aria-hidden="true" />
                </button>
                <div className={styles.audioSettingsWrap}>
                  <button
                    type="button"
                    className={`${styles.iconButton} ${bgmMuted && sfxMuted ? styles.iconButtonActive : ""}`}
                    onClick={() => setShowAudioSettings((current) => !current)}
                    title="Audio settings"
                    aria-label="Audio settings"
                    aria-expanded={showAudioSettings}
                    aria-controls="game-audio-settings"
                  >
                    {bgmMuted && sfxMuted ? <FiVolumeX aria-hidden="true" /> : <FiVolume2 aria-hidden="true" />}
                  </button>
                  {showAudioSettings && (
                    <div id="game-audio-settings" className={styles.audioPanel} role="group" aria-label="Audio settings">
                      <div className={styles.audioPanelTitle}>Audio</div>
                      <label className={styles.audioToggle}>
                        <span>Music</span>
                        <input
                          type="checkbox"
                          checked={!bgmMuted}
                          onChange={() => setAudioPreferences((current) => ({ ...current, bgmMuted: !current.bgmMuted }))}
                        />
                      </label>
                      <label className={styles.audioSlider}>
                        <span>Music Volume <output>{bgmVolume}%</output></span>
                        <input
                          type="range"
                          min="0"
                          max="40"
                          value={bgmVolume}
                          onChange={(event) => setAudioPreferences((current) => ({ ...current, bgmVolume: Number(event.target.value) }))}
                        />
                      </label>
                      <label className={styles.audioToggle}>
                        <span>Sound Effects</span>
                        <input
                          type="checkbox"
                          checked={!sfxMuted}
                          onChange={() => setAudioPreferences((current) => ({ ...current, sfxMuted: !current.sfxMuted }))}
                        />
                      </label>
                      <label className={styles.audioSlider}>
                        <span>SFX Volume <output>{sfxVolume}%</output></span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={sfxVolume}
                          onChange={(event) => setAudioPreferences((current) => ({ ...current, sfxVolume: Number(event.target.value) }))}
                        />
                      </label>
                    </div>
                  )}
                </div>
                {levelConfig.levelNumber === 30 && (
                  <button
                    type="button"
                    className={`${styles.iconButton} ${reducedMotion ? styles.iconButtonActive : ""}`}
                    onClick={() => setReducedMotion((current) => !current)}
                    title={reducedMotion ? "Use full motion" : "Reduce motion"}
                    aria-label={reducedMotion ? "Use full motion" : "Reduce motion"}
                    aria-pressed={reducedMotion}
                  >
                    {reducedMotion ? <FiZapOff aria-hidden="true" /> : <FiZap aria-hidden="true" />}
                  </button>
                )}
              </div>
            </div>
            <div className={styles.editorBody}>
              <Editor
                height="100%"
                theme="light"
                defaultLanguage="csharp"
                value={code}
                onChange={updateCode}
                onMount={handleEditorMount}
                options={{
                  ariaLabel: `C# solution editor for ${levelConfig.title || `level ${levelConfig.levelNumber}`}`,
                  minimap: { enabled: false },
                  fontSize: isMobile ? 13 : 14,
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  wordWrap: "off",
                  readOnly: isCodeLocked || tutorialRequested || !fullscreenState.gameplayPermitted,
                }}
              />
            </div>
            <div className={styles.editorFooter}>
              <Button
                data-game-tutorial-target="run"
                label={isEvaluationRunning ? "Running…" : "Run Code"}
                variant="primary"
                size="sm"
                onClick={runLevelCheck}
                disabled={isEvaluationRunning || !fullscreenState.gameplayPermitted}
              />
              {hintsEnabledRef.current ? (
                <div className={styles.hintAccess} data-game-tutorial-target="hints" aria-live="polite">
                  {hintUnlocked ? (
                    <div className={styles.hintChoices}>
                      <button
                        type="button"
                        className={styles.hintAccessButton}
                        onClick={openBasicHint}
                        disabled={!basicHint || !fullscreenState.gameplayPermitted}
                      >
                        <span className={styles.hintButtonCopy}>
                          <strong>Basic Hint</strong>
                          <small>{hintUsed ? "Review guidance" : "View guidance"}</small>
                        </span>
                        <span className={styles.hintTierBadge}>Free</span>
                      </button>
                      <button
                        type="button"
                        className={`${styles.hintAccessButton} ${styles.detailedHintButton}`}
                        onClick={openDetailedHint}
                        disabled={
                          isPurchasingHint ||
                          !fullscreenState.gameplayPermitted ||
                          !detailedHintUnlocked && (
                            detailedHintXpCost == null ||
                            currentXp == null ||
                            currentXp < detailedHintXpCost
                          )
                        }
                      >
                        <span className={styles.hintButtonCopy}>
                          <strong>{hintStage === "stronger" ? "Stronger Guidance" : "Personalized Hint"}</strong>
                          <small>{detailedHintUnlocked ? "View guidance · no extra charge" : "Diagnoses your latest attempt"}</small>
                        </span>
                        <span className={styles.hintTierBadge}>
                          {detailedHintUnlocked
                            ? "Unlocked"
                            : `${detailedHintXpCost ?? "—"} XP`}
                        </span>
                      </button>
                      <small className={styles.hintBalance}>
                        {detailedHintUnlocked
                          ? `${currentXp ?? 0} XP available · Hint unlocked for this level · no further charge`
                          : currentXp != null && detailedHintXpCost != null && currentXp < detailedHintXpCost
                            ? `You need ${detailedHintXpCost} XP to unlock the personalized hint. Current XP: ${currentXp}.`
                            : `${currentXp ?? "Loading..."} XP available`}
                      </small>
                    </div>
                  ) : (
                    <span>
                      {failedAttempts === 0
                        ? `Hint available after ${hintUnlockThreshold} failed attempts.`
                        : `${Math.max(0, hintUnlockThreshold - failedAttempts)} attempt${Math.max(0, hintUnlockThreshold - failedAttempts) === 1 ? "" : "s"} remaining before hint unlocks.`}
                    </span>
                  )}
                </div>
              ) : (
                <span className={styles.hintDisabled} data-game-tutorial-target="hints">Hints are disabled for this classroom.</span>
              )}
            </div>
            <div
              className={resultClassName}
              data-game-tutorial-target="feedback"
              role="status"
              aria-label="Run feedback"
              aria-live="polite"
            >
              {result.message}
            </div>
            {["draining", "uncertain", "error"].includes(completionSaveState.status) && (
              <section className={styles.completionSaveRecovery} aria-label="Completion save recovery">
                <p>
                  {completionSaveState.status === "draining"
                    ? `Pending interruption reports must drain before completion (${reportingState.pendingCount} remaining).`
                    : completionSaveState.error?.message ?? "The completion has not been confirmed."}
                </p>
                <p>Your successful code result is preserved. Retrying does not run the level again.</p>
                <div>
                  {reportingState.deliveryError ? (
                    <button
                      type="button"
                      className={styles.fullscreenGateContinue}
                      onClick={() => { void reportingControllerRef.current?.retryEvents(); }}
                    >
                      Retry pending reports
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.fullscreenGateContinue}
                    onClick={() => { void completionRetryRef.current?.(); }}
                  >
                    Retry saving completion
                  </button>
                  <button type="button" className={styles.fullscreenGateLeave} onClick={exitButton}>
                    Leave level
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>

        <div
          id="gameplay-panel-lesson"
          className={`${styles.lowerRow} ${activeMobileTab === "lesson" ? styles.mobilePanelActive : styles.mobilePanelInactive}`}
          role={isMobile ? "tabpanel" : undefined}
          aria-labelledby={isMobile ? "gameplay-tab-lesson" : undefined}
          aria-hidden={isMobile ? activeMobileTab !== "lesson" : undefined}
          inert={isMobile && activeMobileTab !== "lesson" ? true : undefined}
        >
          <section className={`${styles.card} ${styles.taskCard}`} data-game-tutorial-target="task">
            <h3>{goalTitle}</h3>
            <p>{goalDescription}</p>
            <h3>{instructionTitle}</h3>
            <ul>
              {instructionItems.map((item) => (
                <li key={item}>{renderEmphasizedText(item)}</li>
              ))}
            </ul>
            {instructionImportant && (
              <>
                <h3>Important</h3>
                <p>{renderEmphasizedText(instructionImportant)}</p>
              </>
            )}
            {instructionSuccess && (
              <>
                <h3>Success</h3>
                <p>{renderEmphasizedText(instructionSuccess)}</p>
              </>
            )}
          </section>

          <section className={styles.card}>
            <h3>{lessonCardTitle}</h3>
            {lessonCardDescription && <p>{lessonCardDescription}</p>}
            {lessonCardSections.map((section) => (
              <div className={styles.lessonSection} key={section.title}>
                {section.title && <h4>{section.title}</h4>}
                {section.body && <p>{section.body}</p>}
                {section.code && (
                  <pre className={styles.lessonCode}>
                    <code>{section.code}</code>
                  </pre>
                )}
                {Array.isArray(section.items) && section.items.length > 0 && (
                  <ul>
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        </div>
      </main>

      <ConfirmModal
        open={showHintPurchase && fullscreenState.gameplayPermitted}
        title={`Unlock Personalized Hint for ${detailedHintXpCost ?? "—"} XP?`}
        message={`We'll identify the part of your latest solution that may be causing the problem and guide you without revealing the full answer. It stays unlocked for this level, and stronger guidance never costs extra. Current XP: ${currentXp ?? 0}. After purchase: ${currentXp != null && detailedHintXpCost != null ? currentXp - detailedHintXpCost : "—"} XP.`}
        confirmLabel={isPurchasingHint ? "Unlocking..." : "Unlock"}
        cancelLabel="Cancel"
        confirmDisabled={isPurchasingHint}
        onConfirm={purchaseDetailedHintNow}
        onCancel={() => !isPurchasingHint && setShowHintPurchase(false)}
        portalTarget={gamePageRef.current}
        restoreFocusOnClose={fullscreenState.gameplayPermitted}
      />

      {gradeModal && (
        <div className={styles.gradeOverlay} role="presentation">
          <div ref={gradeDialogRef} className={`${styles.gradeCard} ${styles[`gradeCard${gradeModal.grade}`]}`} role="dialog" aria-modal="true" aria-labelledby="completion-title" tabIndex={-1}>
            <div id="completion-title" className={styles.gradeComplete}>
              <span className={styles.gradeCompleteLine} />
              {gradeModal.isFinalLevel ? "JOURNEY COMPLETE" : "LEVEL COMPLETE"}
              <span className={styles.gradeCompleteLine} />
            </div>

            {gradeModal.isFinalLevel && (
              <div className={styles.finalCompletionCopy}>
                <strong>Dawn of the Last Compile</strong>
                <span>You restored the moon and completed SharpRunner's coding journey.</span>
                <div className={styles.finalSkillRecap} aria-label="Skills used in the final compile">
                  {[
                    "Arrays",
                    "Loops",
                    "Methods",
                    "Parameters",
                    "Return values",
                    "2D arrays",
                    "Recursion",
                  ].map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.gradeBadgeWrap}>
              <div className={styles.gradeRays} />
              <div className={`${styles.gradeBadge} ${styles[`grade${gradeModal.grade}`]}`}>
                {gradeModal.grade}
              </div>
              <span className={`${styles.gradeSpark} ${styles.gradeSparkA}`} />
              <span className={`${styles.gradeSpark} ${styles.gradeSparkB}`} />
              <span className={`${styles.gradeSpark} ${styles.gradeSparkC}`} />
              <span className={`${styles.gradeSpark} ${styles.gradeSparkD}`} />
            </div>

            <div className={styles.gradeScoreRow}>
              <div className={styles.gradeScore}>{gradeModal.score}</div>
              <div className={styles.gradeScoreLabel}>/ 100</div>
            </div>

            <GameCompletionRewards
              xpAward={gradeModal.xpAward}
              completionDeductions={gradeModal.completionDeductions}
              totalXp={gradeModal.totalXp}
            />

            <div className={styles.gradeStats}>
              <div className={styles.gradeStat}>
                <span className={styles.gradeStatValue}>
                  {Math.floor(gradeModal.timeSeconds / 60)}m {gradeModal.timeSeconds % 60}s
                </span>
                <span className={styles.gradeStatLabel}>Time</span>
              </div>
              <div className={styles.gradeStatDivider} />
              <div className={styles.gradeStat}>
                <span className={styles.gradeStatValue}>{gradeModal.attempts}</span>
                <span className={styles.gradeStatLabel}>Mistakes</span>
              </div>
            </div>

            <div className={styles.gradeActions}>
              <button
                ref={gradeButtonRef}
                type="button"
                disabled={gradeModal.lessonAction?.disabled === true}
                className={`${styles.gradeContinueBtn} ${styles[`gradeContinueBtn${gradeModal.grade}`]}`}
                onClick={() => {
                  setGradeModal(null);
                  if (gradeModal.lessonAction?.disabled) return;
                  if (gradeModal.lessonAction?.href && !gradeModal.lessonAction.disabled) {
                    navigate(gradeModal.lessonAction.href);
                    return;
                  }
                  const nextConfig = getLevelConfigByProgressKey(gradeModal.nextLevelKey);
                  navigate(
                    withExactClassroom(
                      nextConfig ? getLevelRoute(nextConfig.levelNumber) : "/Map",
                      gradeModal.classroomId,
                    ),
                  );
                }}
              >
                {gradeModal.lessonAction?.label ?? (gradeModal.isFinalLevel ? "Return to Map" : "Continue")}
              </button>
              {gradeModal.lessonAction && <button
                type="button"
                className={styles.gradeExitBtn}
                onClick={() => { setGradeModal(null); navigate(buildMapHref(gradeModal.classroomId)); }}
              >
                Return to Lesson Map
              </button>}
              <button
                type="button"
                className={styles.gradeExitBtn}
                onClick={() => {
                  setGradeModal(null);
                  exitButton();
                }}
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
      {fullscreenState.gameplayPermitted && tutorialRequested && !isPortraitGameBlocked && (
        <GameTutorial
          steps={tutorialSteps}
          rootRef={gamePageRef}
          isMobile={isMobile}
          activeMobileTab={activeMobileTab}
          onBeforeStep={prepareTutorialStep}
          onSkip={finishTutorial}
          onFinish={finishTutorial}
          portalTarget={gamePageRef.current}
          disableRootInert
          restoreFocusOnClose={fullscreenState.gameplayPermitted}
        />
      )}
      {fullscreenGateApplicable && !fullscreenState.gameplayPermitted && (
        <GameFullscreenGate
          ref={fullscreenContinueRef}
          state={fullscreenState}
          reportingState={reportingState}
          reportingRequired={reportingRequired}
          onContinue={continueFullscreenGameplay}
          onLeave={exitButton}
          onRetrySession={() => { void reportingControllerRef.current?.retrySession(); }}
          onRetryEvents={() => { void reportingControllerRef.current?.retryEvents(); }}
        />
      )}
    </div>
  );
}

export default GamePage;
