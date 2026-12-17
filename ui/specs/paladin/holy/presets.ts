import * as PresetUtils from '@app/preset_utils';
import * as Consumables from '@features/settings/model/consumables_auto_gen';
import { ConsumesSpec, Encounter as EncounterProto, Faction, Profession, Race, Spec } from '@generated/proto/common';
import { HolyPaladin_Options as HolyPaladinOptions } from '@generated/proto/paladin';
import { SavedTalents } from '@generated/proto/ui';

import HolyTestingBuildJson from './builds/holy_testing.build.json';
import BisDungeonAllianceGear from './gear_sets/bis_dungeon_alliance.gear.json';
import BisDungeonHordeGear from './gear_sets/bis_dungeon_horde.gear.json';
import BisPreRaidHordeGear from './gear_sets/bis_preraid_horde.gear.json';
import BisRaidAllianceGear from './gear_sets/bis_raid_alliance.gear.json';
import BisRaidHordeGear from './gear_sets/bis_raid_horde.gear.json';
import BisRaidHordeRunnerUpGear from './gear_sets/bis_raid_horde_runner_up.gear.json';
import DefaultGear from './gear_sets/default.gear.json';

// Level 60 blues from dungeons, quests, reputations and crafting: a placeholder until Phase 1
// gear is known.
export const GEAR_DEFAULT = PresetUtils.makePresetGear('Default', DefaultGear, {
	devOnly: true,
	tooltip: 'Level 60 blues from dungeons, quests, reputations and crafting. A placeholder until the Phase 1 gear is known.',
});

// Phase 1 best in slot for a raid, found by sim search (with PvP items the character can access at rank 9 or below).
// This set holds Sanctified Orb and the Luminous PvP pieces, which only the Alliance can get.
export const GEAR_BIS_RAID_ALLIANCE = PresetUtils.makePresetGear('BiS Raid (Alliance)', BisRaidAllianceGear, {
	faction: Faction.Alliance,
	tooltip: 'Phase 1 best in slot for raiding, found by sim search on the raid encounter.',
});

// Phase 1 best in slot for raiding for the Horde, found by coordinate-descent sim search on the 3:00 raid encounter
// (PvP capped at Rank 9).
export const GEAR_BIS_RAID_HORDE = PresetUtils.makePresetGear('BiS Raid (Horde)', BisRaidHordeGear, {
	faction: Faction.Horde,
	tooltip: 'Phase 1 best in slot for raiding for the Horde, found by sim search on the 3:00 raid encounter.',
});

// Runner-up Phase 1 raid set for the Horde (second-best item per slot from the raid BiS search).
export const GEAR_BIS_RAID_HORDE_RUNNER_UP = PresetUtils.makePresetGear('BiS Raid Runner-up (Horde)', BisRaidHordeRunnerUpGear, {
	faction: Faction.Horde,
	tooltip: 'Runner-up Phase 1 raid set for the Horde (second-best item per slot from the 3:00 raid BiS search).',
});

// Phase 1 pre-raid best in slot for the Horde (zero raid drops: dungeons, crafted BoEs, rep, quests, PvP <= Rank 9).
export const GEAR_BIS_PRERAID_HORDE = PresetUtils.makePresetGear('BiS Pre-Raid (Horde)', BisPreRaidHordeGear, {
	faction: Faction.Horde,
	tooltip: 'Phase 1 pre-raid best in slot for the Horde with zero raid drops (dungeons, crafted BoEs, rep, quests, PvP <= Rank 9).',
});

// Phase 1 best in slot for dungeons, found by sim search on a 5-man, 120 second encounter.
export const GEAR_BIS_DUNGEON_ALLIANCE = PresetUtils.makePresetGear('BiS Dungeon (Alliance)', BisDungeonAllianceGear, {
	faction: Faction.Alliance,
	tooltip: 'Phase 1 best in slot for dungeons, found by sim search on a 5-man, 120 second encounter.',
});

// The dungeon set for the Horde, with the same swaps as the raid set.
export const GEAR_BIS_DUNGEON_HORDE = PresetUtils.makePresetGear('BiS Dungeon (Horde)', BisDungeonHordeGear, {
	faction: Faction.Horde,
	tooltip: 'Phase 1 best in slot for dungeons for the Horde. The Alliance set with its Alliance-only items swapped for their Horde equivalents.',
});

export const DefaultOptions = HolyPaladinOptions.create({
	classOptions: {},
});

export const DefaultConsumables = ConsumesSpec.create({
	foodId: Consumables.SoaringPamplona.id,
	resourcePotId: Consumables.MajorManaPotion.id,
});

export const OtherDefaults = {
	race: Race.RaceUndead,
	distanceFromTarget: 20,
	profession1: Profession.Enchanting,
};

export const ROTATION_HOLY_DEFAULT = PresetUtils.makePresetAPLRotation('Holy Testing', HolyTestingBuildJson.player.rotation);

export const HolyTestingBuild = PresetUtils.makePresetBuildFromJSON('Holy Testing', Spec.SpecHolyPaladin, HolyTestingBuildJson);

export const HolyTalents = PresetUtils.makePresetTalents('Holy', SavedTalents.create({ talentsString: '55320015022101251-503020005001' }));

// Scenario encounters for the bulk tab: each one is checked alongside the current encounter, and the batch ranks the
// gear for each. They change the encounter only (its duration, targets and boss damage), which is all a bulk run
// carries, so the raid stays the page's own: its tank dummy takes the boss's hits in every scenario. Each scenario starts
// from this build's encounter, so the default boss damage carries into it. A scenario equal to the default encounter
// is left out as a duplicate of the current encounter.
const buildEncounter = (): EncounterProto => EncounterProto.fromJson(HolyTestingBuildJson.encounter, { ignoreUnknownFields: true });

const scenarioEncounter = (name: string, configure: (encounter: EncounterProto) => void) => {
	const encounter = buildEncounter();
	configure(encounter);
	return PresetUtils.makePresetEncounter(name, encounter);
};

export const ScenarioEncounters = [
	scenarioEncounter('Heavy incoming damage', encounter => {
		for (const target of encounter.targets) target.minBaseDamage *= 1.5;
	}),
	scenarioEncounter('Five targets', encounter => {
		const [first] = encounter.targets;
		// Split the baseline tank swing across the five targets so total incoming tank DTPS stays 1x rather than 5x.
		encounter.targets = Array.from({ length: 5 }, () => ({ ...first, minBaseDamage: first.minBaseDamage / 5 }));
	}),
	scenarioEncounter('Long fight (5:00)', encounter => {
		encounter.duration = 300;
	}),
	scenarioEncounter('Short fight (1:30)', encounter => {
		encounter.duration = 90;
	}),
];
