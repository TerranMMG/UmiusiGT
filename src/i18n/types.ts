export type Lang = 'zh' | 'en';

export type SpeakerId =
  | 'umiusi'
  | 'pigeon'
  | 'jellyfish'
  | 'pufferfish'
  | 'mantis'
  | 'heron'
  | 'octopus'
  | 'slug-boss'
  | 'tlb-chairman'
  | 'p2-slug';

export type CrewId = 'pigeon' | 'jellyfish' | 'pufferfish' | 'mantis' | 'heron' | 'octopus';

export type DialogueKey =
  | 's1_start'
  | 's1_enemy'
  | 's1_boss'
  | 's1_clear'
  | 'midboss_1'
  | 'recruit_pigeon'
  | 'recruit_jellyfish'
  | 'recruit_pufferfish'
  | 'recruit_mantis'
  | 'recruit_heron'
  | 'recruit_octopus'
  | 's2_start'
  | 's2_fryer'
  | 's2_boss'
  | 's2_clear'
  | 'midboss_2'
  | 's3_start'
  | 's3_heatwave'
  | 's3_boss'
  | 's3_boss_p3'
  | 'midboss_3'
  | 's4_start'
  | 's4_boss'
  | 's4_boss_p3'
  | 'midboss_4'
  | 'loop2_enter'
  | 'tlb_warn'
  | 'tlb_p4'
  | 'victory_true'
  | 'coop_join'
  | 'coop_tag_ipo'
  | 'coop_rescue'
  | 'ipo_cast'
  | 'graze_high'
  | 'pickup_arch'
  | 'hurt_ice'
  | 'victory_normal'
  | 'victory_s'
  | 'endless_start';

export type RankGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'SSS';

export interface DialogueLine {
  speaker: SpeakerId;
  text: string;
}

export interface ControlBinding {
  key: string;
  desc: string;
}

export interface CrewProfile {
  name: string;
  weapon: string;
  tag: string;
}

export interface FieldGuideEntry {
  name: string;
  tag: string;
  spec: string;
  fact: string;
}

export interface StageCopy {
  code: string;
  name: string;
  lyRange: string;
  blurb: string;
  bossName: string;
  bossTitle: string;
}

export interface I18nDict {
  brand: {
    title: string;
    zhSub: string;
    enSub: string;
    tagline: string;
  };
  nav: {
    langToggle: string;
    kbMode: string;
    mouseMode: string;
    crt: string;
    mute: string;
    unmute: string;
    pause: string;
    resume: string;
    volume: string;
    options: string;
    padReady: string;
  };
  title: {
    startCampaign: string;
    startEndless: string;
    leaderboard: string;
    controlsHint: string;
    modesBtn: string;
    modesTitle: string;
    chassisHeading: string;
    dailyHeading: string;
    specialModesHeading: string;
    playGo: string;
  };
  hud: {
    score: string;
    hiScore: string;
    combo: string;
    multiplier: string;
    ly: string;
    stage: string;
    ice: string;
    heat: string;
    coolOk: string;
    heatWarn: string;
    fizz: string;
    fizzReady: string;
    arches: string;
    weaponLv: string;
    continues: string;
    formation: string;
    wide: string;
    focus: string;
    crewDeck: string;
    locked: string;
    boss: string;
    ipoChart: string;
    comms: string;
    pressDash: string;
    pressIpo: string;
    controlsTitle: string;
    fryMedal: string;
    skillWide: string;
    skillFocus: string;
    skillDashSub: string;
    skillSuperBanner: string;
    skillRecruitSuffix: string;
    skillLevelUp: string;
  };
  controls: ControlBinding[];
  crew: Record<CrewId | 'umiusi', CrewProfile>;
  stages: [StageCopy, StageCopy, StageCopy, StageCopy];
  endless: {
    code: string;
    name: string;
    blurb: string;
  };
  overlays: {
    pausedTitle: string;
    resumeBtn: string;
    restartBtn: string;
    titleBtn: string;
    launchBtn: string;
    skipHint: string;
    stageClearStamp: string;
    continueTitle: string;
    continuePrompt: string;
    continueBtn: string;
    giveUpBtn: string;
    victoryTitle: string;
    victorySub: string;
    gameOverTitle: string;
    gameOverSub: string;
    rankLabel: string;
    oneCCBadge: string;
    finalScore: string;
    archesClaimed: string;
    saveScoreLabel: string;
    initialsPlaceholder: string;
    saveBtn: string;
    savedMsg: string;
    leaderboardTitle: string;
    campaignTab: string;
    endlessTab: string;
    closeBtn: string;
    emptyBoard: string;
    noName: string;
    pressStartHint: string;
  };
  ranks: Record<RankGrade, string>;
  popups: {
    fizz: string;
    bonk: string;
    pow: string;
    listed: string;
    listedForced: string;
    delisted: string;
    arch: string;
    ice: string;
    cool: string;
    shieldBreak: string;
    graze: string;
    turretDown: string;
    heronParry: string;
    venomMark: string;
  };
  arcade: {
    insertCoin: string;
    credit: string;
    pushStart: string;
    demoPlay: string;
    warningTitle: string;
    warningSub: string;
    armorLabel: string;
    extendBanner: string;
    formationWipe: string;
    secretCrown: string;
    medalMax: string;
    chainLabel: string;
    pointBlank: string;
    midBossAlert: string;
    tallyStage: string;
    tallyArch: string;
    tallyIce: string;
    tallyNoMiss: string;
    tallyTotal: string;
    nameEntryTitle: string;
    nameEntryHint: string;
    confirmBtn: string;
  };
  options: {
    title: string;
    accessibilityHeading: string;
    highContrastBullets: string;
    reducedFlash: string;
    gamepadVibration: string;
    keybindsHeading: string;
    presetWasd: string;
    presetArcade: string;
    pressKeyPrompt: string;
    keyActions: Record<'up' | 'down' | 'left' | 'right' | 'focus' | 'formation' | 'dash' | 'super' | 'pause', string>;
    touchFocus: string;
    touchForm: string;
    touchDash: string;
    touchSuper: string;
    receiptBtn: string;
    receiptSaved: string;
    receiptModalTitle: string;
    receiptDownloadBtn: string;
    receiptBackBtn: string;
  };
  v12: {
    modeBossRush: string;
    modeCaravan: string;
    modePractice: string;
    soundTestBtn: string;
    serviceBtn: string;
    bossRushTab: string;
    caravanTab: string;
    timeCol: string;
    oscCombo: string;
    oscAudio: string;
    serviceTitle: string;
    diffLabel: string;
    diffNovice: string;
    diffArcade: string;
    diffManiac: string;
    startIceLabel: string;
    autoDashLabel: string;
    alwaysHitboxLabel: string;
    dynamicRankLabel: string;
    filterLabel: string;
    filterClean: string;
    filterCrt: string;
    filterGameboy: string;
    filterHalftone: string;
    resetDipBtn: string;
    jukeboxTitle: string;
    bgmHeading: string;
    sfxHeading: string;
    stopBgmBtn: string;
    practiceTitle: string;
    practiceStage: string;
    practiceEntry: string;
    practiceFull: string;
    practiceBoss: string;
    practiceShot: string;
    practiceCrew: string;
    practiceLaunch: string;
    practiceNoRankHint: string;
    trackNames: Record<
      | 'title'
      | 'stage1'
      | 'stage2'
      | 'stage3'
      | 'stage4'
      | 'boss'
      | 'return_cruise'
      | 'tlb'
      | 'caravan'
      | 'victory'
      | 'true_victory',
      string
    >;
  };
  v15: {
    chassisNames: Record<'classic' | 'zero' | 'lemon', string>;
    chassisPerks: Record<'classic' | 'zero' | 'lemon', string>;
    overfizzBanner: string;
    overfizzBarLabel: string;
    fizzVented: string;
    modeDaily: string;
    modeDailyFull: string;
    dailyTab: string;
    todayBadge: string;
    galleryBtn: string;
    galleryTitle: string;
    tabStamps: string;
    tabPostcards: string;
    tabEncyclopedia: string;
    tabReplays: string;
    themeLabel: string;
    themeNames: Record<
      'candy' | 'miami84' | 'proxima_gold' | 'deep_abyss' | 'drive_thru_neon' | 'solar_return_gold',
      string
    >;
    themeLockPrefix: string;
    stampUnlockedPrefix: string;
    trophies: Record<
      | 'first_launch'
      | 'proxima_clear'
      | 'one_cc'
      | 'rank_sss'
      | 'ipo_35'
      | 'fry_max'
      | 'overfizz_peak'
      | 'secret_hunter'
      | 'no_miss_stage'
      | 'zero_soda_clear'
      | 'lemon_cool'
      | 'boss_rush_clear'
      | 'caravan_100k'
      | 'daily_runner'
      | 'maniac_survivor'
      | 'full_crew'
      | 'return_tour_entry'
      | 'two_all_clear'
      | 'tlb_slayer'
      | 'drive_thru_dash'
      | 'heron_parry_20'
      | 'octopus_mark_15'
      | 'coop_tag_ipo'
      | 'coop_ice_rescue',
      { name: string; desc: string }
    >;
    dailyModifiers: Record<
      'solar_flare' | 'double_fries' | 'turbo_fizz' | 'armor_convoy' | 'glass_cannon' | 'point_blank',
      string
    >;
    bioCards: Record<
      'umiusi' | 'p2-slug' | 'pigeon' | 'jellyfish' | 'pufferfish' | 'mantis' | 'heron' | 'octopus',
      { species: string; fact: string }
    >;
    copyReplayBtn: string;
    copiedReplayMsg: string;
    setDemoBtn: string;
    demoSavedMsg: string;
    watchSavedDemoBtn: string;
    noSavedDemoMsg: string;
    replayPlaceholder: string;
    watchReplayBtn: string;
    invalidReplayMsg: string;
    replayHudTag: string;
  };
  v20: {
    squadHeading: string;
    squadLockedPigeon: string;
    presetLabel: string;
    presets: Record<'classic' | 'night_watch' | 'score_attack', string>;
    practiceMaxCrewHint: string;
    slotCounterSuffix: string;
    loop2Label: string;
    loop2PolicyLabel: string;
    loop2Auto: string;
    loop2Always: string;
    loop2Off: string;
    returnBadge: string;
    returnStages: [StageCopy, StageCopy, StageCopy, StageCopy];
    laneExpress: string;
    laneConvoy: string;
    gateDashPopup: string;
    revengeSealed: string;
    trueWarningTitle: string;
    trueVictoryTitle: string;
    trueVictorySub: string;
    allClear1: string;
    allClear2: string;
    allClearTrue: string;
    modeBossRushEx: string;
    bossRushStdTab: string;
    bossRushExTab: string;
    practiceTlbLabel: string;
    start2pBtn: string;
    coopTab: string;
    p1Tab: string;
    p2Tab: string;
    p2ChassisHeading: string;
    coopJoinedBanner: string;
    tagSuperBanner: string;
    tagSuperReady: string;
    iceSharePopup: string;
    rescueHint: string;
    tetherLabel: string;
    playersHeading: string;
    players1p: string;
    players2p: string;
    titleStartCoop: string;
    pushStartCoop: string;
    soloOnlyBadge: string;
    p1ChassisHeading: string;
    coopActiveBtn: string;
    revive1pBtn: string;
    revive2pBtn: string;
    statusDown: string;
    presetP2Arrows: string;
    presetP2Ijkl: string;
    keyConflictHint: string;
    coopControlsTip: string;
    coopDropInTip: string;
    ctrlLocked2pHint: string;
    coinDeckBtn: string;
    coopTipRescue: string;
    coopTipTagSuper: string;
    continuePromptCoop: string;
    nameEntryCoopTitle: string;
    dashRescuePopup: string;
    towRescuePopup: string;
    quickRescuePopup: string;
    stageRevivePopup: string;
    rescueChargingLabel: string;
    coopQuickHint: string;
    start1pBtn: string;
    squadStarterHint: string;
    squadReadyBadge: string;
    squadFullHint: string;
    squadIncompleteHint: string;
    onLabel: string;
    offLabel: string;
    serviceRankLabel: string;
    boardColId: string;
    boardColScore: string;
    boardColArch: string;
    boardColRank: string;
    backToHangarBtn: string;
    backToArtBtn: string;
    artPrevLabel: string;
    artNextLabel: string;
    copyLastReplayBtn: string;
    clearInputBtn: string;
    unlimitedContinuesTag: string;
    continuesUsedTag: string;
    artTitles: Record<string, string>;
    fieldGuide: {
      tabs: {
        crew: string;
        enemies: string;
        bosses: string;
        pickups: string;
      };
      enemies: Record<
        | 'snail'
        | 'ketchup'
        | 'hauler'
        | 'cone'
        | 'fryer'
        | 'cheese-guard'
        | 'elite-slug'
        | 'flare-mirror'
        | 'order-drone'
        | 'delivery-van'
        | 'toll-barrier',
        FieldGuideEntry
      >;
      bosses: Record<
        | 'slug-boss'
        | 'hauler-boss'
        | 'burger-boss'
        | 'emperor-boss'
        | 'drive-thru-boss'
        | 'tlb-chairman'
        | 'tlb-fortress',
        FieldGuideEntry
      >;
      pickups: Record<'fries' | 'arch' | 'ice' | 'soda' | 'power' | 'crate', FieldGuideEntry>;
    };
  };
  dialogues: Record<DialogueKey, DialogueLine>;
}
