import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import AboutBox from './components/AboutBox'
import AppCredit from './components/AppCredit'
import Board from './components/Board'
import {
  CREDIT_CYCLE,
  creditMessageAt,
  creditRoundComplete,
  INITIAL_CREDIT_INDEX,
  nextCreditIndex,
} from './creditMessages'
import DebugDicePicker from './components/DebugDicePicker'
import DialogWindow from './components/DialogWindow'
import FinishFireworks from './components/FinishFireworks'
import FullscreenToggle from './components/FullscreenToggle'
import KeyboardAssistHints from './components/KeyboardAssistHints'
import PlayerDice from './components/PlayerDice'
import RulesInfo from './components/RulesInfo'
import SettingsBox from './components/SettingsBox'
import SetupScreen from './components/SetupScreen'
import StatsPanel from './components/StatsPanel'
import ToolbarMenu from './components/ToolbarMenu'
import WinScreen from './components/WinScreen'
import {
  clearYourTurnAnnouncement,
  firstPlayablePiece,
  markYourTurnAnnounced,
  playablePieceSet,
  soleUniqueLegalMove,
  uniqueMovesForPiece,
  wasYourTurnAnnounced,
  yourTurnFingerprint,
} from './game/appPlayHelpers'
import { autoPlayStep, autoPlayToEnd } from './game/autoPlay'
import {
  DEFAULT_BOARD_SETTINGS,
  type BoardSettings,
} from './game/boardSettings'
import type { PlayerColor } from './game/constants'
import {
  captureCycleSnap,
  resolveMercyRoll,
  withStreakAfterTurnEnd,
  withStreakAfterUnplayable,
  type EasyEntropyCycleSnap,
} from './game/easyEntropy'
import {
  seatColorsForCombo,
  type HomeSeat,
} from './game/homeSeats'
import {
  emptyMatchStats,
  recordCapture,
  recordFinish,
  recordNestReturn,
  recordProgress,
  recordRoll,
} from './game/matchStats'
import { seatsForPlayerCount } from './game/pieceLayout'
import { selectionAfterMove } from './game/playableOrder'
import {
  applyDoublesPenalty,
  CAPTURE_BONUS,
  FINISH_BONUS,
  forcedBlockadeBreakMove,
  forcedNestExitMove,
  getRules,
  isDoublesPenaltyPending,
} from './game/rules'
import {
  loadSession,
  saveSession,
  SESSION_VERSION,
  type PersistedSession,
} from './game/sessionPersist'
import { playSound, setSoundEnabled } from './game/sounds'
import type { GameState, LegalMove } from './game/types'
import { useKeyboardAssist } from './game/useKeyboardAssist'
import { getTheme, themeCssVars } from './game/themes'
import {
  applyPlayerColors,
  diceColors,
  playerColorNames,
} from './game/playerStyles'
import { BoardPaletteContext } from './components/themeContext'

const ClusterStateDebugMenu = lazy(
  () => import('./components/ClusterStateDebugMenu'),
)

const rules = getRules('regular')
const ROLL_ANIM_MS = 300
/** Pause after an unplayable roll so the faces are readable before the next seat. */
const UNPLAYABLE_ROLL_PAUSE_MS = 500
/** Match `.cluster-badge--flash` / piece-playable-flash duration. */
const DOUBLES_BADGE_FLASH_MS = 400
/** Nest-return glide after 3rd-doubles penalty is applied. */
const DOUBLES_PENALTY_NEST_MS = 550
/** Match `broken-blockade.wav` length; auto blockade break moves after the cue. */
const BROKEN_BLOCKADE_MS = 1260
/** Dev watch mode: pause between engine steps once pieces have settled. */
const AUTO_WATCH_STEP_MS = 60
/** Dev watch mode: piece glide speed (beyond the settings slider max). */
const AUTO_WATCH_ANIM_SPEED = 25

const CORNER_SEATS: HomeSeat[] = ['nw', 'ne', 'sw', 'se']

/** Load session once so lazy useState initializers share the same snapshot. */
let bootSession: PersistedSession | null | undefined
function getBootSession(): PersistedSession | null {
  if (bootSession === undefined) {
    bootSession = loadSession()
  }
  return bootSession
}

function App() {
  const [settings, setSettings] = useState<BoardSettings>(
    () => getBootSession()?.settings ?? DEFAULT_BOARD_SETTINGS,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const theme = getTheme(settings.theme)
  const { playerStyles } = settings
  // Theme palette with each player's color override on top.
  const boardPalette = useMemo(
    () => applyPlayerColors(theme.board, playerStyles),
    [theme, playerStyles],
  )

  // Theme chrome lives in CSS vars on <html> so portals/dialogs follow too.
  useLayoutEffect(() => {
    const root = document.documentElement
    const vars = themeCssVars({ ...theme, board: boardPalette })
    for (const [name, value] of Object.entries(vars)) {
      root.style.setProperty(name, value)
    }
    root.dataset.theme = theme.id
  }, [theme, boardPalette])
  const [rulesOpen, setRulesOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false)
  const [debugDiceOpen, setDebugDiceOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    () => getBootSession()?.playerCount ?? 4,
  )
  const [playUntilOneLeft, setPlayUntilOneLeft] = useState(
    () => getBootSession()?.playUntilOneLeft ?? true,
  )
  const [game, setGame] = useState<GameState | null>(
    () => getBootSession()?.game ?? null,
  )
  const [playerLastRolls, setPlayerLastRolls] = useState<
    ([number, number] | null)[]
  >(() => getBootSession()?.playerLastRolls ?? [])
  const [matchStats, setMatchStats] = useState(() => {
    const boot = getBootSession()
    if (boot?.matchStats) return boot.matchStats
    const seatCount = boot?.game?.seats.length ?? 0
    return emptyMatchStats(seatCount)
  })
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number | null>(
    () => {
      const g = getBootSession()?.game ?? null
      return g?.phase === 'moving' ? firstPlayablePiece(g) : null
    },
  )
  const [diePickerOpen, setDiePickerOpen] = useState(false)
  const [isRollingAnim, setIsRollingAnim] = useState(false)
  const [isPieceAnim, setIsPieceAnim] = useState(false)
  const [playableFlashId, setPlayableFlashId] = useState(0)
  const [doublesBadgeFlashId, setDoublesBadgeFlashId] = useState(0)
  const [rollingPlayerIndex, setRollingPlayerIndex] = useState<number | null>(
    null,
  )
  /** Locks input after an unplayable roll while we still show that seat's faces. */
  const [rollHandoffLock, setRollHandoffLock] = useState(false)
  const [finishBurst, setFinishBurst] = useState<{
    id: number
    color: PlayerColor
    shotCount: 1 | 3
  } | null>(null)
  /** Hide win popup until finish fireworks (incl. pre-burst handoff) complete. */
  const [holdWinScreen, setHoldWinScreen] = useState(false)
  const rollTimerRef = useRef<number | null>(null)
  const pendingFinishRef = useRef<{
    color: PlayerColor
    shotCount: 1 | 3
  } | null>(null)
  const finishBurstIdRef = useRef(0)
  /** Bumped when a roll is taken (or game reset); your-turn plays once per id. */
  const rollOpportunityRef = useRef(0)
  const playedRollOpportunityRef = useRef<number | null>(null)
  const resolvingDoublesPenaltyRef = useRef(false)
  const resolvingBreakTelegraphRef = useRef(false)
  /** Snap at roll time for Easy entropy fruitless-turn detection. */
  const easyEntropyCycleSnapRef = useRef<EasyEntropyCycleSnap | null>(null)
  /** Piece highlighted during auto blockade-break cue (input locked). */
  const [breakTelegraphPiece, setBreakTelegraphPiece] = useState<number | null>(
    null,
  )
  const [creditIndex, setCreditIndex] = useState(INITIAL_CREDIT_INDEX)
  /** Bumped by dev auto-finish so Board remounts and snaps (no glide). */
  const [boardKey, setBoardKey] = useState(0)
  /** Dev (debug mode): engine plays itself, one step per tick, no effects. */
  const [autoWatch, setAutoWatch] = useState(false)
  const lastCreditPlayerRef = useRef<number | null>(null)
  const creditHandoffsRef = useRef(0)

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) {
        window.clearTimeout(rollTimerRef.current)
      }
    }
  }, [])

  // Rotate background credit after a full round (all seats handed off once).
  useEffect(() => {
    if (game === null) {
      lastCreditPlayerRef.current = null
      creditHandoffsRef.current = 0
      return
    }
    const prev = lastCreditPlayerRef.current
    if (prev === null) {
      lastCreditPlayerRef.current = game.currentPlayer
      return
    }
    if (prev !== game.currentPlayer) {
      lastCreditPlayerRef.current = game.currentPlayer
      creditHandoffsRef.current += 1
      if (creditRoundComplete(creditHandoffsRef.current, game.seats.length)) {
        creditHandoffsRef.current = 0
        setCreditIndex((i) => nextCreditIndex(i, CREDIT_CYCLE.length))
      }
    }
  }, [game, game?.currentPlayer])

  useEffect(() => {
    setSoundEnabled(settings.soundEnabled)
  }, [settings.soundEnabled])

  useEffect(() => {
    saveSession({
      version: SESSION_VERSION,
      settings,
      playerCount,
      playUntilOneLeft,
      game,
      playerLastRolls,
      matchStats,
    })
  }, [settings, playerCount, playUntilOneLeft, game, playerLastRolls, matchStats])

  // Only when the player must roll (green arrow), after anim/UI settles - once per roll.
  const needsDiceRoll =
    game !== null &&
    game.phase === 'rolling' &&
    !isRollingAnim &&
    !isPieceAnim &&
    !rollHandoffLock &&
    !debugDiceOpen &&
    !autoWatch

  const yourTurnCueKey =
    needsDiceRoll && game !== null ? yourTurnFingerprint(game) : null

  useEffect(() => {
    if (!needsDiceRoll || yourTurnCueKey === null) return
    const opportunity = rollOpportunityRef.current
    const fingerprint = yourTurnCueKey
    const t = window.setTimeout(() => {
      if (playedRollOpportunityRef.current === opportunity) return
      if (wasYourTurnAnnounced(fingerprint)) {
        playedRollOpportunityRef.current = opportunity
        return
      }
      playedRollOpportunityRef.current = opportunity
      markYourTurnAnnounced(fingerprint)
      // Skip cue while backgrounded; mark above so tab reopen does not crack.
      if (document.visibilityState !== 'visible') return
      playSound('yourTurn')
    }, 120)
    return () => window.clearTimeout(t)
  }, [needsDiceRoll, yourTurnCueKey])

  const {
    keyboardAssist,
    rollFocusToken,
    pieceFocusToken,
    menuFocusToken,
    resetKeyboardAssist,
  } = useKeyboardAssist({
    game,
    needsDiceRoll,
    modals: {
      settingsOpen,
      rulesOpen,
      aboutOpen,
      quitConfirmOpen,
      debugDiceOpen,
      statsOpen,
    },
    diePickerOpen,
    setDiePickerOpen,
    onFocusMovingPiece: (pieceIndex) => {
      if (pieceIndex !== null) setSelectedPieceIndex(pieceIndex)
    },
    firstPlayablePiece,
  })

  const seatColors = seatColorsForCombo(settings.homeColorCombo)

  // Progress history for the end-of-game recap chart: one sample whenever any
  // seat's progress changes (events recorded during moves point at the next one).
  const gamePieces = game?.pieces
  const gameSeats = game?.seats
  useEffect(() => {
    if (!gamePieces || !gameSeats) return
    setMatchStats((prev) => recordProgress(prev, gameSeats, gamePieces))
  }, [gamePieces, gameSeats])
  const colorNames = useMemo(
    () => playerColorNames(playerStyles),
    [playerStyles],
  )
  const pieceIcons = useMemo(
    () => ({
      red: playerStyles.red.icon,
      blue: playerStyles.blue.icon,
      yellow: playerStyles.yellow.icon,
      green: playerStyles.green.icon,
    }),
    [playerStyles],
  )
  const inputLocked =
    isRollingAnim ||
    isPieceAnim ||
    rollHandoffLock ||
    debugDiceOpen ||
    breakTelegraphPiece !== null ||
    autoWatch
  const legal =
    game && game.phase === 'moving' && !inputLocked
      ? rules.listLegalMoves(game)
      : []
  const playablePieceIndexes = new Set(legal.map((m) => m.pieceIndex))
  const playableDieValues = new Map<number, number[]>()
  for (const move of legal) {
    const existing = playableDieValues.get(move.pieceIndex)
    if (existing) {
      if (!existing.includes(move.value)) existing.push(move.value)
    } else {
      playableDieValues.set(move.pieceIndex, [move.value])
    }
  }
  for (const values of playableDieValues.values()) {
    values.sort((a, b) => a - b)
  }
  const pickerMoves =
    selectedPieceIndex === null || game === null
      ? []
      : uniqueMovesForPiece(game, selectedPieceIndex)

  const showPlayable =
    game !== null && game.phase === 'moving' && !inputLocked
  const playableForUi =
    breakTelegraphPiece !== null
      ? new Set([breakTelegraphPiece])
      : showPlayable
        ? playablePieceIndexes
        : new Set<number>()
  const dieValuesForUi = showPlayable
    ? playableDieValues
    : new Map<number, number[]>()
  const selectedForUi =
    breakTelegraphPiece !== null
      ? breakTelegraphPiece
      : showPlayable
        ? selectedPieceIndex
        : null
  const pickerForUi =
    showPlayable && diePickerOpen && pickerMoves.length > 1
      ? pickerMoves
      : []
  const easyRollActive =
    settings.easyRoll &&
    game !== null &&
    game.phase === 'rolling' &&
    !inputLocked

  const winnerColor =
    game !== null && game.winner !== null
      ? seatColors[game.seats[game.winner]]
      : null
  const standings =
    game !== null && game.phase === 'won'
      ? game.finishOrder.map((i) => seatColors[game.seats[i]])
      : []

  function clearRollTimer() {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
      rollTimerRef.current = null
    }
    setRollHandoffLock(false)
    setBreakTelegraphPiece(null)
    resolvingDoublesPenaltyRef.current = false
    resolvingBreakTelegraphRef.current = false
  }

  function triggerFinishFireworks(color: PlayerColor, shotCount: 1 | 3) {
    finishBurstIdRef.current += 1
    setFinishBurst({ id: finishBurstIdRef.current, color, shotCount })
  }

  function handlePieceAnimChange(animating: boolean) {
    setIsPieceAnim(animating)
    if (!animating && pendingFinishRef.current) {
      const pending = pendingFinishRef.current
      pendingFinishRef.current = null
      triggerFinishFireworks(pending.color, pending.shotCount)
    }
  }

  /** Apply one move; keep the same piece selected when it still has a spend. */
  function applyPlayerMove(state: GameState, move: LegalMove) {
    let next = rules.applyMove(state, move)
    if (
      settings.easyEntropy &&
      (next.phase === 'rolling' || next.phase === 'won') &&
      easyEntropyCycleSnapRef.current
    ) {
      next = withStreakAfterTurnEnd(next, easyEntropyCycleSnapRef.current)
      easyEntropyCycleSnapRef.current = null
    }
    // Lock before setGame so chained auto-moves (break → nest exit) wait for anim.
    setIsPieceAnim(true)
    setGame(next)
    if (move.captures) {
      setMatchStats((prev) =>
        recordCapture(prev, move.playerIndex, move.captures!.playerIndex),
      )
    }
    setDiePickerOpen(false)
    setSelectedPieceIndex(
      next.phase === 'moving'
        ? selectionAfterMove(next, playablePieceSet(next), move.pieceIndex)
        : null,
    )
    if (move.value === CAPTURE_BONUS) {
      playSound('hallelujah')
    }
    if (move.value === FINISH_BONUS) {
      playSound('plus10Bonus')
    }
    if (move.to.kind === 'finished') {
      setMatchStats((prev) => recordFinish(prev, move.playerIndex))
      const colorFinished = next.finishOrder.length > state.finishOrder.length
      pendingFinishRef.current = {
        color: seatColors[state.seats[move.playerIndex]],
        shotCount: colorFinished ? 3 : 1,
      }
      if (next.phase === 'won') setHoldWinScreen(true)
    }
  }

  /**
   * Forced doubles blockade break (single blockade): highlight + broken-blockade cue,
   * then move when the sound ends.
   */
  function beginForcedBlockadeBreak(state: GameState): boolean {
    const forced = forcedBlockadeBreakMove(state)
    if (!forced) return false
    if (resolvingBreakTelegraphRef.current) return true
    resolvingBreakTelegraphRef.current = true
    setBreakTelegraphPiece(forced.pieceIndex)
    setSelectedPieceIndex(forced.pieceIndex)
    setDiePickerOpen(false)
    setPlayableFlashId((n) => n + 1)
    playSound('brokenBlockade')
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
    }
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null
      setBreakTelegraphPiece(null)
      resolvingBreakTelegraphRef.current = false
      applyPlayerMove(state, forced)
    }, BROKEN_BLOCKADE_MS)
    return true
  }

  /** Forced nest exit (single 5 or sum-to-5) is auto-played (no piece click). */
  function applyForcedNestExit(state: GameState): boolean {
    const forced = forcedNestExitMove(state)
    if (!forced) return false
    applyPlayerMove(state, forced)
    return true
  }

  // After roll (or session restore): auto-break / auto-enter when forced;
  // Speedfast also auto-applies a sole unique legal move (same idle gates).
  useEffect(() => {
    if (autoWatch) return
    if (!game || game.phase !== 'moving' || isRollingAnim || isPieceAnim) return
    if (isDoublesPenaltyPending(game)) return
    if (resolvingBreakTelegraphRef.current || breakTelegraphPiece !== null)
      return
    if (beginForcedBlockadeBreak(game)) return
    if (applyForcedNestExit(game)) return
    if (!settings.speedfast) return
    const sole = soleUniqueLegalMove(game)
    if (sole) applyPlayerMove(game, sole)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when game/anim flags change
  }, [game, isRollingAnim, isPieceAnim, breakTelegraphPiece, settings.speedfast, autoWatch])

  // Session restore: resolve pending 3rd-doubles if idle.
  useEffect(() => {
    if (autoWatch) return
    if (!game || isRollingAnim || isPieceAnim || rollHandoffLock) return
    if (!isDoublesPenaltyPending(game)) return
    beginDoublesPenaltySequence(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- idle pending only
  }, [game, isRollingAnim, isPieceAnim, rollHandoffLock, autoWatch])

  // If a finish move never started a piece animation, still burst shortly after.
  useEffect(() => {
    if (!pendingFinishRef.current) return
    const t = window.setTimeout(() => {
      if (!pendingFinishRef.current || isPieceAnim) return
      const pending = pendingFinishRef.current
      pendingFinishRef.current = null
      triggerFinishFireworks(pending.color, pending.shotCount)
    }, 100)
    return () => window.clearTimeout(t)
  }, [game, isPieceAnim])

  function beginDoublesPenaltySequence(pending: GameState) {
    if (resolvingDoublesPenaltyRef.current) return
    if (!isDoublesPenaltyPending(pending)) return
    resolvingDoublesPenaltyRef.current = true
    setRollHandoffLock(true)
    setDoublesBadgeFlashId((n) => n + 1)
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
      rollTimerRef.current = null
    }
    rollTimerRef.current = window.setTimeout(() => {
      const playerIndex = pending.currentPlayer
      const nestBefore = pending.pieces[playerIndex]!.filter(
        (p) => p.kind === 'nest',
      ).length
      const penalizedRaw = applyDoublesPenalty(pending)
      let penalized = penalizedRaw
      if (settings.easyEntropy && easyEntropyCycleSnapRef.current) {
        penalized = withStreakAfterTurnEnd(
          penalizedRaw,
          easyEntropyCycleSnapRef.current,
        )
        easyEntropyCycleSnapRef.current = null
      }
      const nestAfter = penalized.pieces[playerIndex]!.filter(
        (p) => p.kind === 'nest',
      ).length
      if (nestAfter > nestBefore) {
        setMatchStats((prev) => recordNestReturn(prev, playerIndex))
      }
      setGame(penalized)
      resolvingDoublesPenaltyRef.current = false
      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null
        setRollHandoffLock(false)
      }, DOUBLES_PENALTY_NEST_MS)
    }, DOUBLES_BADGE_FLASH_MS)
  }

  function startGame() {
    clearRollTimer()
    setAutoWatch(false)
    const seats = seatsForPlayerCount(playerCount)
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    resetKeyboardAssist()
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls(seats.map(() => null))
    setMatchStats(emptyMatchStats(seats.length))
    setStatsOpen(false)
    pendingFinishRef.current = null
    setFinishBurst(null)
    setHoldWinScreen(false)
    clearYourTurnAnnouncement()
    rollOpportunityRef.current += 1
    playedRollOpportunityRef.current = null
    easyEntropyCycleSnapRef.current = null
    setGame(
      rules.createInitialState(
        seats,
        playUntilOneLeft ? 'untilOneLeft' : 'firstWins',
      ),
    )
  }

  function restartGame() {
    setQuitConfirmOpen(false)
    startGame()
  }

  function newGame() {
    clearRollTimer()
    setAutoWatch(false)
    setQuitConfirmOpen(false)
    setDebugDiceOpen(false)
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    resetKeyboardAssist()
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls([])
    setMatchStats(emptyMatchStats(0))
    setStatsOpen(false)
    pendingFinishRef.current = null
    setFinishBurst(null)
    setHoldWinScreen(false)
    clearYourTurnAnnouncement()
    rollOpportunityRef.current += 1
    playedRollOpportunityRef.current = null
    easyEntropyCycleSnapRef.current = null
    setGame(null)
  }

  /** Drop pending timers / effects before the dev auto-play takes over. */
  function resetForAutoPlay() {
    clearRollTimer()
    setDebugDiceOpen(false)
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    pendingFinishRef.current = null
    setFinishBurst(null)
    setHoldWinScreen(false)
    easyEntropyCycleSnapRef.current = null
  }

  /** Dev (debug mode): play the rest of the match instantly, no effects. */
  function handleAutoFinish() {
    if (!game || game.phase === 'won') return
    resetForAutoPlay()
    setAutoWatch(false)
    const result = autoPlayToEnd(game, matchStats, playerLastRolls)
    if (!result.finished) {
      console.warn(`Auto-finish stopped after ${result.steps} steps`)
    }
    setBoardKey((k) => k + 1)
    setGame(result.game)
    setMatchStats(result.matchStats)
    setPlayerLastRolls(result.playerLastRolls)
  }

  /** Dev (debug mode): toggle watching the engine play itself, accelerated. */
  function handleToggleAutoWatch() {
    if (autoWatch) {
      setAutoWatch(false)
      return
    }
    if (!game || game.phase === 'won') return
    resetForAutoPlay()
    setAutoWatch(true)
  }

  // Watch mode: one engine step per tick, waiting for each glide to settle.
  useEffect(() => {
    if (!autoWatch || !game || isPieceAnim) return
    if (game.phase === 'won') {
      setAutoWatch(false)
      return
    }
    const t = window.setTimeout(() => {
      const next = autoPlayStep({ game, matchStats, playerLastRolls })
      if (!next) {
        setAutoWatch(false)
        return
      }
      setGame(next.game)
      setMatchStats(next.matchStats)
      setPlayerLastRolls(next.playerLastRolls)
    }, AUTO_WATCH_STEP_MS)
    return () => window.clearTimeout(t)
  }, [autoWatch, game, isPieceAnim, matchStats, playerLastRolls])

  function applyRoll(roll?: [number, number]) {
    if (!game || game.phase !== 'rolling') return
    if (isRollingAnim || isPieceAnim || rollHandoffLock) return

    const playerIndex = game.currentPlayer
    const snap = captureCycleSnap(game, playerIndex)
    const forced = resolveMercyRoll(game, settings.easyEntropy, roll)
    const mercyApplied = forced !== undefined
    let next = rules.rollDice(game, forced ?? roll)
    const penaltyPending = isDoublesPenaltyPending(next)
    const canPlay = next.phase === 'moving' && !penaltyPending

    if (settings.easyEntropy) {
      if (mercyApplied) {
        next = withStreakAfterUnplayable(next, playerIndex, {
          mercyApplied: true,
        })
      } else if (!canPlay && !penaltyPending) {
        next = withStreakAfterUnplayable(next, playerIndex, {
          mercyApplied: false,
        })
      }
      easyEntropyCycleSnapRef.current =
        canPlay || penaltyPending ? snap : null
    }

    if (next.lastRoll) {
      setMatchStats((prev) => recordRoll(prev, playerIndex, next.lastRoll!))
    }
    rollOpportunityRef.current += 1
    // Play during the click gesture (not after roll/badge timers) so autoplay allows it.
    playSound('rollingDice')
    if (penaltyPending) playSound('hoHoHo')
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    setRollingPlayerIndex(playerIndex)
    setIsRollingAnim(true)
    // Show faces during tumble (including pending 3rd-doubles penalty).
    if (canPlay || penaltyPending) setGame(next)
    setPlayerLastRolls((prev) => {
      const copy = [...prev]
      copy[playerIndex] = next.lastRoll
      return copy
    })
    clearRollTimer()
    rollTimerRef.current = window.setTimeout(() => {
      setIsRollingAnim(false)
      if (penaltyPending) {
        setRollingPlayerIndex(null)
        beginDoublesPenaltySequence(next)
        return
      }
      if (canPlay) {
        setRollingPlayerIndex(null)
        rollTimerRef.current = null
        if (!forcedBlockadeBreakMove(next) && !forcedNestExitMove(next)) {
          setSelectedPieceIndex(firstPlayablePiece(next))
          setDiePickerOpen(false)
          setPlayableFlashId((n) => n + 1)
        }
        return
      }
      // Keep rollingPlayerIndex so faces stay visible (not wiped to "?") during pause.
      setRollHandoffLock(true)
      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null
        setRollingPlayerIndex(null)
        setRollHandoffLock(false)
        setGame(next)
      }, UNPLAYABLE_ROLL_PAUSE_MS)
    }, ROLL_ANIM_MS)
  }

  function handleRoll() {
    if (!game || game.phase !== 'rolling' || inputLocked) return
    if (settings.debugMode) {
      setDebugDiceOpen(true)
      return
    }
    applyRoll()
  }

  function handleDebugRollConfirm(roll: [number, number]) {
    setDebugDiceOpen(false)
    applyRoll(roll)
  }

  function handlePieceSelect(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    if (pieceIndex !== selectedPieceIndex) playSound('buttonClick')
    setSelectedPieceIndex(pieceIndex)
    setDiePickerOpen(false)
  }

  function handlePieceClick(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    const unique = uniqueMovesForPiece(game, pieceIndex)
    if (unique.length === 1) {
      handlePickMove(unique[0]!)
      return
    }
    playSound('buttonClick')
    setSelectedPieceIndex(pieceIndex)
    setDiePickerOpen(true)
  }

  function handleBoardEscape() {
    if (diePickerOpen) {
      setDiePickerOpen(false)
      return
    }
    setSelectedPieceIndex(null)
  }

  function handleClearSelection() {
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
  }

  function handlePickMove(move: LegalMove) {
    if (!game || inputLocked) return
    playSound('buttonClick')
    applyPlayerMove(game, move)
  }

  function displayRoll(playerIndex: number): [number, number] | null {
    if (!game) return null
    return playerLastRolls[playerIndex] ?? null
  }

  function renderSeatDice(seat: HomeSeat) {
    if (!game || game.phase === 'won') return null
    const playerIndex = game.seats.indexOf(seat)
    if (playerIndex === -1) return null

    const finished = rules.hasWon(game, playerIndex)
    const isActive = !finished && playerIndex === game.currentPlayer
    const color = seatColors[seat]
    const lastRoll = displayRoll(playerIndex)
    // Keep the roller undimmed through tumble and the unplayable-roll pause.
    const showingThisRoll = rollingPlayerIndex === playerIndex
    const isThisRolling = isRollingAnim && showingThisRoll
    // Grey out a prior turn's faces until this seat is mid-tumble or moving.
    const dimPrevious =
      lastRoll !== null &&
      !showingThisRoll &&
      !(isActive && game.phase === 'moving')

    return (
      <PlayerDice
        key={seat}
        seat={seat}
        color={color}
        playerNumber={playerIndex + 1}
        isActive={isActive}
        finished={finished}
        phase={game.phase}
        lastRoll={lastRoll}
        remainingDice={game.remainingDice}
        showSpent={isActive && game.phase === 'moving' && !isThisRolling}
        dimPrevious={dimPrevious}
        consecutiveDoubles={isActive ? game.consecutiveDoubles : 0}
        doublesBadgeFlashId={isActive ? doublesBadgeFlashId : 0}
        isRolling={isThisRolling}
        holdLastRoll={rollHandoffLock && showingThisRoll}
        allowRoll={!inputLocked}
        rollFocusToken={isActive ? rollFocusToken : 0}
        icon={playerStyles[color].icon}
        diceColors={diceColors(playerStyles[color].dice, boardPalette[color])}
        styleEdit={{
          style: playerStyles[color],
          themeColor: theme.board[color],
          colorName: colorNames[color],
          otherColors: game.seats
            .map((s) => seatColors[s])
            .filter((c) => c !== color)
            .map((c) => boardPalette[c]),
          // Functional update: several players may edit at the same time.
          onChange: (next) =>
            setSettings((prev) => ({
              ...prev,
              playerStyles: { ...prev.playerStyles, [color]: next },
            })),
        }}
        onRoll={handleRoll}
      />
    )
  }

  const playing = game !== null
  const appClass = [
    'app',
    playing ? 'app--playing' : '',
    keyboardAssist ? 'app--keyboard-assist' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <BoardPaletteContext.Provider value={boardPalette}>
    <div className={appClass}>
      <div className="app-toolbar">
        <FullscreenToggle />
        <ToolbarMenu
          canLeave={playing}
          canStats={playing}
          statsOpen={statsOpen}
          focusToken={menuFocusToken}
          onRules={() => setRulesOpen(true)}
          onSettings={() => setSettingsOpen(true)}
          onToggleStats={() => setStatsOpen((open) => !open)}
          onAbout={() => setAboutOpen(true)}
          onLeave={() => setQuitConfirmOpen(true)}
        />
      </div>

      <AppCredit messageId={creditMessageAt(creditIndex)} />

      <h1>Parchisi</h1>

      {game === null ? (
        <SetupScreen
          playerCount={playerCount}
          onPlayerCountChange={setPlayerCount}
          playUntilOneLeft={playUntilOneLeft}
          onPlayUntilOneLeftChange={setPlayUntilOneLeft}
          onStart={startGame}
        />
      ) : (
        <div className="play-area">
          <div className="board-middle">
            <div className="board-frame">
              <Board
                key={boardKey}
                pieceIcons={pieceIcons}
                colorNames={colorNames}
                caseNumbers={settings.caseNumbers}
                caseNumberShift={settings.caseNumberShift}
                homeColorCombo={settings.homeColorCombo}
                middleShrink={settings.middleShrink}
                animationSpeed={
                  autoWatch ? AUTO_WATCH_ANIM_SPEED : settings.animationSpeed
                }
                game={game}
                playablePieceIndexes={playableForUi}
                playableDieValues={dieValuesForUi}
                playableFlashId={playableFlashId}
                selectedPieceIndex={selectedForUi}
                pickerMoves={pickerForUi}
                onPieceClick={handlePieceClick}
                onPieceSelect={handlePieceSelect}
                onPickMove={handlePickMove}
                onEscape={handleBoardEscape}
                onClearSelection={handleClearSelection}
                onPieceAnimChange={handlePieceAnimChange}
                onCaptureBurst={() => {
                  if (!autoWatch) playSound('capture')
                }}
                easyRollActive={easyRollActive}
                onEasyRoll={handleRoll}
                easyPieceHit={settings.easyRoll}
                focusToken={pieceFocusToken}
                keyboardAssist={keyboardAssist}
              />
              <div className="board-dice" aria-label="Player dice">
                {CORNER_SEATS.map((seat) => renderSeatDice(seat))}
              </div>
              {keyboardAssist ? <KeyboardAssistHints /> : null}
              {finishBurst ? (
                <FinishFireworks
                  key={finishBurst.id}
                  color={finishBurst.color}
                  shotCount={finishBurst.shotCount}
                  onDone={() => {
                    setFinishBurst(null)
                    setHoldWinScreen(false)
                  }}
                />
              ) : null}
              {game.phase === 'won' &&
              winnerColor &&
              !finishBurst &&
              !holdWinScreen ? (
                <WinScreen
                  standings={standings}
                  colorNames={colorNames}
                  matchStats={matchStats}
                  playerColors={game.seats.map((seat) => seatColors[seat])}
                  onNewGame={newGame}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {rulesOpen ? (
        <RulesInfo variantId={rules.id} onClose={() => setRulesOpen(false)} />
      ) : null}

      {settingsOpen ? (
        <SettingsBox
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {aboutOpen ? (
        <AboutBox onClose={() => setAboutOpen(false)} />
      ) : null}

      {statsOpen && game !== null ? (
        <StatsPanel
          game={game}
          matchStats={matchStats}
          seatColors={seatColors}
          colorNames={colorNames}
          onClose={() => setStatsOpen(false)}
        />
      ) : null}

      {settings.debugMode ? (
        <Suspense fallback={null}>
          <ClusterStateDebugMenu />
        </Suspense>
      ) : null}

      {settings.debugMode && game !== null && game.phase !== 'won' ? (
        <div className="auto-play-dev">
          <button
            type="button"
            className="settings-btn"
            aria-pressed={autoWatch}
            onClick={handleToggleAutoWatch}
            title="Dev: watch the engine play itself, accelerated"
          >
            {autoWatch ? 'Stop auto-play' : 'Watch auto-play'}
          </button>
          <button
            type="button"
            className="settings-btn"
            onClick={handleAutoFinish}
            title="Dev: play the rest of the match instantly"
          >
            Auto-finish
          </button>
        </div>
      ) : null}

      {debugDiceOpen ? (
        <DebugDicePicker
          onConfirm={handleDebugRollConfirm}
          onCancel={() => setDebugDiceOpen(false)}
        />
      ) : null}

      {quitConfirmOpen ? (
        <DialogWindow
          title="Quit to setup?"
          titleId="quit-confirm-title"
          onClose={() => setQuitConfirmOpen(false)}
          closeLabel="Cancel quit"
        >
          <p className="confirm-message">
            The current game will be lost if you continue.
          </p>
          <div className="confirm-actions">
            <button
              type="button"
              className="settings-btn"
              onClick={() => setQuitConfirmOpen(false)}
            >
              Cancel
            </button>
            <button type="button" className="play-btn" onClick={restartGame}>
              Restart game
            </button>
            <button type="button" className="play-btn" onClick={newGame}>
              Quit
            </button>
          </div>
        </DialogWindow>
      ) : null}
    </div>
    </BoardPaletteContext.Provider>
  )
}

export default App
