import * as PresetUtils from '@app/preset_utils';
import * as Consumables from '@features/settings/model/consumables_auto_gen';
import { ConsumesSpec, Encounter as EncounterProto, Faction, Profession, Race, Spec } from '@generated/proto/common';
import { HolyPaladin_Options as HolyPaladinOptions } from '@generated/proto/paladin';
import { SavedTalents } from '@generated/proto/ui';

import HolyTestingBuildJson from './builds/holy_testing.build.json';
import BisPreRaidHordeGear from './gear_sets/bis_preraid_horde.gear.json';
import BisPreRaidR14HordeGear from './gear_sets/bis_preraid_r14_horde.gear.json';
import BisRunnerUpHordeGear from './gear_sets/bis_runner_up_horde.gear.json';
import BisRunnerUpPlateHordeGear from './gear_sets/bis_runner_up_plate_horde.gear.json';
import BisUltimateHordeGear from './gear_sets/bis_ultimate_horde.gear.json';
import BisUltimatePlateHordeGear from './gear_sets/bis_ultimate_plate_horde.gear.json';
import DefaultGear from './gear_sets/default.gear.json';

// Level 60 blues from dungeons, quests, reputations and crafting: a placeholder until Phase 1
// gear is known.
export const GEAR_DEFAULT = PresetUtils.makePresetGear('Default', DefaultGear, {
	devOnly: true,
	tooltip: 'Level 60 blues from dungeons, quests, reputations and crafting. A placeholder until the Phase 1 gear is known.',
});

// The Phase 1 Horde lists. Each one is a whole set found by sim search on the 3:00 raid encounter, over every Phase 1
// item a Horde paladin can wear. PvP rank gear is capped at Rank 9, except in the Rank 14 list.
export const GEAR_BIS_ULTIMATE = PresetUtils.makePresetGear('Ultimate BiS', BisUltimateHordeGear, {
	faction: Faction.Horde,
	tooltip: 'Phase 1 best in slot from every source, raid drops included. Found by sim search on the 3:00 raid encounter.',
});

export const GEAR_BIS_ULTIMATE_PLATE = PresetUtils.makePresetGear('Ultimate BiS (Plate)', BisUltimatePlateHordeGear, {
	faction: Faction.Horde,
	tooltip: 'Phase 1 best in slot restricted to plate armor in all armor slots, raid drops included. Found by sim search on the 3:00 raid encounter.',
});

// The best set without any Ultimate item or the Warden's Signet of Resolve. It keeps Mindtap Talisman and Second Wind,
// dungeon trinkets that are each worth over 20 HPS more than the next one.
export const GEAR_BIS_RUNNER_UP = PresetUtils.makePresetGear('Runner-up BiS', BisRunnerUpHordeGear, {
	faction: Faction.Horde,
	tooltip: 'The next best Phase 1 set, sharing only its two dungeon trinkets with Ultimate BiS. Found by sim search on the 3:00 raid encounter.',
});

export const GEAR_BIS_RUNNER_UP_PLATE = PresetUtils.makePresetGear('Runner-up BiS (Plate)', BisRunnerUpPlateHordeGear, {
	faction: Faction.Horde,
	tooltip:
		'The next best plate-only Phase 1 set, sharing only its two dungeon trinkets with Ultimate BiS (Plate). Found by sim search on the 3:00 raid encounter.',
});

// No bind on pickup raid loot and no Warden's Signet of Resolve. Bind on equip raid drops and items crafted from raid
// recipes count as pre-raid, since they can be bought.
export const GEAR_BIS_PRERAID = PresetUtils.makePresetGear('Pre-raid BiS', BisPreRaidHordeGear, {
	faction: Faction.Horde,
	tooltip:
		'Phase 1 best in slot without bind on pickup raid loot or the reputation ring. Includes bind on equip raid drops and items crafted from raid recipes.',
});

// The Pre-raid rules with the Rank 9 cap lifted.
export const GEAR_BIS_PRERAID_R14 = PresetUtils.makePresetGear('Pre-raid BiS (Rank 14)', BisPreRaidR14HordeGear, {
	faction: Faction.Horde,
	tooltip: 'The Pre-raid BiS rules with PvP rank gear up to Rank 14 allowed. Found by sim search on the 3:00 raid encounter.',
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
