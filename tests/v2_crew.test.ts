import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ArtRegistry, type ArtId } from '../src/game/render/artRegistry.ts';
import { getFallbackArtDataUri } from '../src/game/render/comicFallbackArt.ts';
import {
  FIELD_GUIDE_BOSS_ORDER,
  FIELD_GUIDE_ENEMY_ORDER,
  FIELD_GUIDE_PICKUP_ORDER,
  getFieldGuideSpriteUrl,
  isBossPortraitId,
} from '../src/game/render/fieldGuideSprites.ts';
import {
  ALL_CREW_V2,
  COMPANION_POOL,
  CREW_PRESETS,
  DEFAULT_CREW_LOADOUT,
  HERON_BULLET_CANCEL_CAP,
  HERON_PARRY_FIZZ,
  HERON_PARRY_RADIUS,
  HERON_PARRY_SCORE,
  OCTOPUS_COOLDOWN,
  OCTOPUS_VENOM_DURATION,
  buildActiveCrewOrder,
  computeHeronCooldown,
  computeHeronHeatMult,
  computeVenomDamage,
  detectCrewPreset,
  sanitizeCrewLoadout,
  type CrewPresetId,
} from '../src/game/systems/crew.ts';
import {
  ARMOR_CONVOY_SHIELD_MULT,
  buildDailyWaves,
  computeShieldDamageMult,
  getDailyConfig,
  getDailyStarterCrew,
} from '../src/game/systems/daily.ts';
import {
  ALL_CREW,
  BOSS_RUSH_ENCOUNTERS,
  sanitizePracticeConfig,
} from '../src/game/systems/modes.ts';
import { EN_DICT } from '../src/i18n/en.ts';
import { ZH_DICT } from '../src/i18n/zh.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALL_ART_IDS: readonly ArtId[] = [
  'title-keyart',
  'portrait-umiusi',
  'portrait-pigeon',
  'portrait-jellyfish',
  'portrait-pufferfish',
  'portrait-mantis',
  'portrait-slug-boss',
  'portrait-heron',
  'portrait-octopus',
  'portrait-p2-slug',
  'portrait-tlb-chairman',
  'cutin-ipo',
  'cutin-tag-ipo',
  'card-stage1',
  'card-stage2',
  'card-stage3',
  'card-stage4',
  'ending-victory',
  'ending-true-return',
] as const;

const FORBIDDEN_TERMS: readonly string[] = [
  '丰川',
  '祥子',
  'Sakiko',
  'Togawa',
  'Ave Mujica',
  'Oblivionis',
  'BanG Dream',
  'MyGO',
];

const SENSITIVE_WORKPLACE_TERMS: readonly string[] = [
  '欠薪',
  '讨薪',
  '工资',
  '薪水',
  '劳资',
  'payroll',
  'salary',
  'wages',
];

function collectStrings(value: unknown, prefix = '', out: Array<[string, string]> = []): Array<[string, string]> {
  if (typeof value === 'string') {
    out.push([prefix, value]);
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectStrings(item, `${prefix}[${idx}]`, out));
    return out;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectStrings(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

function assertAllStringsNonEmpty(label: string, value: unknown): void {
  assert.ok(value !== null && value !== undefined, `${label} should be defined`);
  const entries = collectStrings(value, label);
  assert.ok(entries.length > 0, `${label} should contain at least one string`);
  for (const [keyPath, text] of entries) {
    assert.ok(text.trim().length > 0, `${keyPath} should be a non-empty string`);
  }
}

test('crew rosters and sanitizeCrewLoadout support free 6-choose-4 selection and legacy migration', () => {
  assert.equal(ALL_CREW_V2.length, 6);
  assert.equal(ALL_CREW_V2[0], 'pigeon');
  assert.equal(COMPANION_POOL.length, 5);
  assert.equal((COMPANION_POOL as readonly string[]).includes('pigeon'), false);
  assert.deepEqual(DEFAULT_CREW_LOADOUT, ['pigeon', 'jellyfish', 'pufferfish', 'mantis']);
  assert.equal(DEFAULT_CREW_LOADOUT.length, 4);

  // Free 4-slot selection allows squads WITHOUT 'pigeon'
  assert.deepEqual(
    sanitizeCrewLoadout(['heron', 'octopus', 'mantis', 'pufferfish']),
    ['heron', 'octopus', 'mantis', 'pufferfish'],
  );

  // Legacy 3-companion arrays (unique non-'pigeon') migrate with 'pigeon' in slot 0
  assert.deepEqual(
    sanitizeCrewLoadout(['heron', 'octopus', 'mantis']),
    ['pigeon', 'heron', 'octopus', 'mantis'],
  );

  // Deduplicates, strips invalid values, preserves valid order, and pads to 4 unique CrewIds
  assert.deepEqual(
    sanitizeCrewLoadout(['pigeon', 'heron', 'invalid', 'heron', 'octopus', 42, null]),
    ['pigeon', 'heron', 'octopus', 'jellyfish'],
  );

  // Non-array inputs fall back to default loadout
  assert.deepEqual(sanitizeCrewLoadout(null), DEFAULT_CREW_LOADOUT);
  assert.deepEqual(sanitizeCrewLoadout(undefined), DEFAULT_CREW_LOADOUT);
  assert.deepEqual(sanitizeCrewLoadout('heron'), DEFAULT_CREW_LOADOUT);
  assert.deepEqual(sanitizeCrewLoadout({}), DEFAULT_CREW_LOADOUT);

  // Empty array or short list pads uniquely to 4 valid CrewIds from ALL_CREW_V2
  const padded = sanitizeCrewLoadout(['mantis']);
  assert.equal(padded.length, 4);
  assert.equal(padded[0], 'mantis');
  assert.equal(new Set(padded).size, 4);
  for (const id of padded) {
    assert.ok(ALL_CREW_V2.includes(id));
  }

  const paddedEmpty = sanitizeCrewLoadout([]);
  assert.deepEqual(paddedEmpty, DEFAULT_CREW_LOADOUT);

  // Over-long list truncates to 4 unique valid CrewIds
  assert.deepEqual(
    sanitizeCrewLoadout(['octopus', 'heron', 'mantis', 'jellyfish', 'pufferfish']),
    ['octopus', 'heron', 'mantis', 'jellyfish'],
  );

  // buildActiveCrewOrder returns [...sanitizeCrewLoadout(loadout)] with slot 0 as starter (NO forced pigeon)
  const noPigeonOrder = buildActiveCrewOrder(['heron', 'octopus', 'mantis', 'pufferfish']);
  assert.equal(noPigeonOrder.length, 4);
  assert.deepEqual(noPigeonOrder, ['heron', 'octopus', 'mantis', 'pufferfish']);
  assert.equal(noPigeonOrder.includes('pigeon'), false);

  const legacyOrder = buildActiveCrewOrder(['heron', 'octopus', 'mantis']);
  assert.equal(legacyOrder.length, 4);
  assert.deepEqual(legacyOrder, ['pigeon', 'heron', 'octopus', 'mantis']);

  const orderFromDirty = buildActiveCrewOrder([
    'bogus' as 'heron',
    'heron',
    'heron',
  ]);
  assert.equal(orderFromDirty.length, 4);
  assert.equal(orderFromDirty[0], 'heron');
  assert.equal(new Set(orderFromDirty).size, 4);
  assert.deepEqual(orderFromDirty, ['heron', 'pigeon', 'jellyfish', 'pufferfish']);
});

test('CREW_PRESETS are length 4 and detectCrewPreset ignores order', () => {
  const presetIds: readonly CrewPresetId[] = ['classic', 'night_watch', 'score_attack'];
  assert.equal(CREW_PRESETS.night_watch.includes('pigeon'), false);

  for (const id of presetIds) {
    const preset = CREW_PRESETS[id];
    assert.equal(preset.length, 4);
    assert.equal(new Set(preset).size, 4);
    assert.deepEqual(sanitizeCrewLoadout(preset), [...preset]);
    assert.equal(detectCrewPreset(preset), id);

    // Reversed & rotated orderings still detect the same preset
    assert.equal(detectCrewPreset([preset[3], preset[2], preset[1], preset[0]]), id);
    assert.equal(detectCrewPreset([preset[1], preset[3], preset[0], preset[2]]), id);
  }

  // Non-preset valid 4-combo returns null
  assert.equal(detectCrewPreset(['jellyfish', 'heron', 'mantis', 'pufferfish']), null);
});

test('Night Heron pure constants and cooldown / heat helpers', () => {
  assert.equal(computeHeronCooldown(false, 'wide'), 1.65);
  assert.equal(computeHeronCooldown(true, 'wide'), 1.35);
  assert.equal(computeHeronCooldown(false, 'focus'), 1.35);

  assert.equal(HERON_BULLET_CANCEL_CAP, 2);
  assert.equal(HERON_PARRY_RADIUS, 34);
  assert.equal(HERON_PARRY_SCORE, 250);
  assert.equal(HERON_PARRY_FIZZ, 2);

  assert.equal(computeHeronHeatMult(['pigeon', 'heron']), 0.85);
  assert.equal(computeHeronHeatMult(['pigeon', 'mantis']), 1.0);
});

test('Blue-Ringed Octopus pure constants and venom damage helper', () => {
  assert.equal(computeVenomDamage(100, 2.0), 120);
  assert.equal(computeVenomDamage(100, 0), 100);
  assert.equal(computeVenomDamage(100, -1), 100);

  assert.equal(OCTOPUS_COOLDOWN, 1.15);
  assert.equal(OCTOPUS_VENOM_DURATION, 3.5);
});

test('Practice mode supports 6-crew pool with max-4 cap and Boss Rush stays at 6 encounters', () => {
  assert.equal(ALL_CREW.length, 6);
  assert.ok(ALL_CREW.includes('heron'));
  assert.ok(ALL_CREW.includes('octopus'));

  const capped = sanitizePracticeConfig({
    crew: ['pigeon', 'jellyfish', 'pufferfish', 'mantis', 'heron', 'octopus'],
  });
  assert.equal(capped.crew.length, 4);

  const preserved = sanitizePracticeConfig({
    crew: ['heron', 'octopus'],
  });
  assert.deepEqual(preserved.crew, ['heron', 'octopus']);

  assert.equal(BOSS_RUSH_ENCOUNTERS.length, 6);
});

test('ArtRegistry and comicFallbackArt cover all 19 ArtIds with zero <text> tags', () => {
  const registry = new ArtRegistry();
  assert.equal(registry.getTotalCount(), 19);
  assert.equal(ALL_ART_IDS.length, 19);
  assert.equal(new Set(ALL_ART_IDS).size, 19);

  for (const id of ALL_ART_IDS) {
    const uri = getFallbackArtDataUri(id);
    assert.ok(
      uri.startsWith('data:image/svg+xml;charset=utf-8,'),
      `${id} should return a UTF-8 SVG data URI`,
    );
    const payload = uri.slice('data:image/svg+xml;charset=utf-8,'.length);
    assert.ok(payload.length > 0, `${id} data URI payload should be non-empty`);
    const svg = decodeURIComponent(payload);
    assert.ok(svg.includes('<svg'), `${id} should decode to an <svg> document`);
    assert.ok(svg.includes('</svg>'), `${id} should close its </svg> tag`);
    assert.equal(
      /<text[\s>]/i.test(svg),
      false,
      `${id} fallback SVG must not contain <text> tags`,
    );
  }
});

test('public/assets/art/manifest.json matches 19 ready assets and exact byte counts on disk', () => {
  interface ManifestEntry {
    id: string;
    path: string;
    status: string;
    bytes: number;
  }
  interface ArtManifest {
    readyCount: number;
    totalPlanned: number;
    totalBytes: number;
    assets: ManifestEntry[];
  }

  const manifestPath = path.join(REPO_ROOT, 'public', 'assets', 'art', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as ArtManifest;

  assert.equal(manifest.readyCount, 19);
  assert.equal(manifest.totalPlanned, 19);
  assert.equal(manifest.assets.length, 19);

  const manifestIds = manifest.assets.map((a) => a.id);
  assert.equal(new Set(manifestIds).size, 19);
  assert.deepEqual([...manifestIds].sort(), [...ALL_ART_IDS].sort());

  let computedTotalBytes = 0;
  for (const asset of manifest.assets) {
    assert.equal(asset.status, 'ready', `${asset.id} should have status 'ready'`);
    const filePath = path.join(REPO_ROOT, 'public', asset.path);
    assert.ok(fs.existsSync(filePath), `Asset file missing on disk: ${filePath}`);
    const actualBytes = fs.statSync(filePath).size;
    assert.equal(
      actualBytes,
      asset.bytes,
      `${asset.id} byte count mismatch (disk=${actualBytes}, manifest=${asset.bytes})`,
    );
    computedTotalBytes += actualBytes;
  }

  assert.equal(computedTotalBytes, manifest.totalBytes);
});

test('ZH and EN localization include non-empty v2.0 crew / dialogue entries and pass naming guardrails', () => {
  for (const [lang, dict] of [
    ['ZH', ZH_DICT],
    ['EN', EN_DICT],
  ] as const) {
    assertAllStringsNonEmpty(`${lang}.crew.heron`, dict.crew.heron);
    assertAllStringsNonEmpty(`${lang}.crew.octopus`, dict.crew.octopus);
    assertAllStringsNonEmpty(`${lang}.v20`, dict.v20);
    assertAllStringsNonEmpty(`${lang}.v15.bioCards.heron`, dict.v15.bioCards.heron);
    assertAllStringsNonEmpty(`${lang}.v15.bioCards.octopus`, dict.v15.bioCards.octopus);
    assertAllStringsNonEmpty(`${lang}.dialogues.recruit_pigeon`, dict.dialogues.recruit_pigeon);
    assertAllStringsNonEmpty(`${lang}.dialogues.recruit_heron`, dict.dialogues.recruit_heron);
    assertAllStringsNonEmpty(`${lang}.dialogues.recruit_octopus`, dict.dialogues.recruit_octopus);

    // Explicitly verify the 5 new v20 Gallery/Replay keys
    for (const key of [
      'backToArtBtn',
      'artPrevLabel',
      'artNextLabel',
      'copyLastReplayBtn',
      'clearInputBtn',
    ] as const) {
      assert.equal(typeof dict.v20[key], 'string', `${lang}.v20.${key} should be a string`);
      assert.ok(dict.v20[key].trim().length > 0, `${lang}.v20.${key} should be non-empty`);
    }

    // Verify all 8 allied v15.bioCards (including p2-slug, slug-boss moved to bosses) and all dialogues entries are non-empty strings
    assert.equal(Object.keys(dict.v15.bioCards).length, 8, `${lang}.v15.bioCards should have 8 entries`);
    assert.equal('p2-slug' in dict.v15.bioCards, true, `${lang}.v15.bioCards should include p2-slug`);
    assert.equal('slug-boss' in dict.v15.bioCards, false, `${lang}.v15.bioCards should not include slug-boss`);
    assertAllStringsNonEmpty(`${lang}.v15.bioCards`, dict.v15.bioCards);
    assertAllStringsNonEmpty(`${lang}.dialogues`, dict.dialogues);

    assert.equal(Object.keys(dict.v20.artTitles).length, 19);
    for (const artId of ALL_ART_IDS) {
      assertAllStringsNonEmpty(`${lang}.v20.artTitles.${artId}`, dict.v20.artTitles[artId]);
    }

    const serialized = JSON.stringify(dict).toLowerCase();
    for (const term of FORBIDDEN_TERMS) {
      assert.equal(
        serialized.includes(term.toLowerCase()),
        false,
        `${lang}_DICT must not mention forbidden term "${term}"`,
      );
    }
  }
});

test('Gallery Field Guide orders, headless sprite helper, ZH/EN completeness, and content guardrails', () => {
  assert.equal(FIELD_GUIDE_ENEMY_ORDER.length, 11);
  assert.equal(new Set(FIELD_GUIDE_ENEMY_ORDER).size, 11);
  assert.equal(FIELD_GUIDE_BOSS_ORDER.length, 7);
  assert.equal(new Set(FIELD_GUIDE_BOSS_ORDER).size, 7);
  assert.equal(FIELD_GUIDE_BOSS_ORDER[0], 'slug-boss');
  assert.equal(FIELD_GUIDE_BOSS_ORDER.includes('tlb-chairman'), true);
  assert.equal(isBossPortraitId('slug-boss'), true);
  assert.equal(isBossPortraitId('tlb-chairman'), true);
  assert.equal(isBossPortraitId('tlb-fortress'), false);
  assert.equal(FIELD_GUIDE_PICKUP_ORDER.length, 6);
  assert.equal(new Set(FIELD_GUIDE_PICKUP_ORDER).size, 6);

  assert.equal(getFieldGuideSpriteUrl('snail'), '');

  const requiredTabs = ['crew', 'enemies', 'bosses', 'pickups'] as const;
  const requiredFields = ['name', 'tag', 'spec', 'fact'] as const;

  for (const [lang, dict] of [
    ['ZH', ZH_DICT],
    ['EN', EN_DICT],
  ] as const) {
    const fg = dict.v20.fieldGuide;
    assert.ok(fg, `${lang}.v20.fieldGuide should be defined`);

    for (const tab of requiredTabs) {
      assert.equal(typeof fg.tabs[tab], 'string', `${lang}.v20.fieldGuide.tabs.${tab} should be a string`);
      assert.ok(fg.tabs[tab].trim().length > 0, `${lang}.v20.fieldGuide.tabs.${tab} should be non-empty`);
    }

    assert.equal(Object.keys(fg.enemies).length, 11, `${lang}.v20.fieldGuide.enemies should have 11 entries`);
    for (const id of FIELD_GUIDE_ENEMY_ORDER) {
      const entry = fg.enemies[id];
      assert.ok(entry, `${lang}.v20.fieldGuide.enemies.${id} should exist`);
      for (const field of requiredFields) {
        assert.equal(typeof entry[field], 'string', `${lang}.v20.fieldGuide.enemies.${id}.${field} should be a string`);
        assert.ok(entry[field].trim().length > 0, `${lang}.v20.fieldGuide.enemies.${id}.${field} should be non-empty`);
      }
    }

    assert.equal(Object.keys(fg.bosses).length, 7, `${lang}.v20.fieldGuide.bosses should have 7 entries`);
    for (const id of FIELD_GUIDE_BOSS_ORDER) {
      const entry = fg.bosses[id];
      assert.ok(entry, `${lang}.v20.fieldGuide.bosses.${id} should exist`);
      for (const field of requiredFields) {
        assert.equal(typeof entry[field], 'string', `${lang}.v20.fieldGuide.bosses.${id}.${field} should be a string`);
        assert.ok(entry[field].trim().length > 0, `${lang}.v20.fieldGuide.bosses.${id}.${field} should be non-empty`);
      }
    }

    assert.equal(Object.keys(fg.pickups).length, 6, `${lang}.v20.fieldGuide.pickups should have 6 entries`);
    for (const id of FIELD_GUIDE_PICKUP_ORDER) {
      const entry = fg.pickups[id];
      assert.ok(entry, `${lang}.v20.fieldGuide.pickups.${id} should exist`);
      for (const field of requiredFields) {
        assert.equal(typeof entry[field], 'string', `${lang}.v20.fieldGuide.pickups.${id}.${field} should be a string`);
        assert.ok(entry[field].trim().length > 0, `${lang}.v20.fieldGuide.pickups.${id}.${field} should be non-empty`);
      }
    }

    const serialized = JSON.stringify(fg).toLowerCase();
    for (const term of SENSITIVE_WORKPLACE_TERMS) {
      assert.equal(
        serialized.includes(term.toLowerCase()),
        false,
        `${lang}.v20.fieldGuide must not contain sensitive workplace/wage term "${term}"`,
      );
    }
    for (const term of FORBIDDEN_TERMS) {
      assert.equal(
        serialized.includes(term.toLowerCase()),
        false,
        `${lang}.v20.fieldGuide must not contain forbidden term "${term}"`,
      );
    }
  }
});

test('daily armor_convoy deploys 2 chosen crewmates, boosts shield damage, and guarantees 2 crates', () => {
  assert.deepEqual(
    getDailyStarterCrew(['heron', 'octopus', 'jellyfish', 'pufferfish'], ['armor_convoy', 'solar_flare']),
    ['heron', 'octopus'],
  );
  assert.deepEqual(
    getDailyStarterCrew(['mantis', 'heron', 'octopus', 'pufferfish'], ['armor_convoy', 'double_fries']),
    ['mantis', 'heron'],
  );
  assert.deepEqual(
    getDailyStarterCrew(['heron', 'octopus', 'jellyfish', 'pufferfish'], ['solar_flare', 'turbo_fizz']),
    ['heron'],
  );

  assert.equal(computeShieldDamageMult(false, false), 1);
  assert.equal(computeShieldDamageMult(false, true), ARMOR_CONVOY_SHIELD_MULT);
  assert.equal(computeShieldDamageMult(true, false), 2.6);
  assert.equal(computeShieldDamageMult(true, true), 2.6 * ARMOR_CONVOY_SHIELD_MULT);

  for (let day = 1; day <= 30; day++) {
    const dateKey = `2026-12-${String(day).padStart(2, '0')}`;
    const cfg = getDailyConfig(dateKey);
    const waves = buildDailyWaves(cfg);
    const crateDrops = waves
      .flatMap((w) => w.spawn({ endlessLoop: 0 }))
      .filter((spec) => spec.dropsCrate).length;
    assert.ok(crateDrops >= 2, `Expected >= 2 crate drops on ${dateKey}, got ${crateDrops}`);
  }
});
