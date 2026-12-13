import { Encounter as EncounterProto } from '@generated/proto/common';
import { describe, expect, it } from 'vitest';

import HolyTestingBuildJson from './builds/holy_testing.build.json';
import { ScenarioEncounters } from './presets';

const base = EncounterProto.fromJson(HolyTestingBuildJson.encounter, { ignoreUnknownFields: true });

const scenario = (name: string) => {
	const preset = ScenarioEncounters.find(entry => entry.name === name);
	if (!preset?.encounter) throw new Error(`no scenario named ${name}`);
	return preset.encounter;
};

describe('Holy Paladin scenario encounters', () => {
	it('lists each scenario once, with a name the bulk tab shows', () => {
		const names = ScenarioEncounters.map(entry => entry.name);

		expect(names).toEqual(['Heavy incoming damage', 'Five targets', 'Long fight (5:00)', 'Short fight (1:30)']);
		expect(new Set(names).size).toBe(names.length);
	});

	it('starts from the build encounter, so the default boss damage carries into each scenario', () => {
		expect(base.targets[0].minBaseDamage).toBe(390);

		expect(scenario('Five targets').targets.every(target => target.minBaseDamage === base.targets[0].minBaseDamage / 5)).toBe(true);
		expect(scenario('Five targets').duration).toBe(base.duration);
		expect(scenario('Long fight (5:00)').targets[0].minBaseDamage).toBe(base.targets[0].minBaseDamage);
		expect(scenario('Short fight (1:30)').targets[0].minBaseDamage).toBe(base.targets[0].minBaseDamage);
	});

	it('changes only what its name says', () => {
		expect(scenario('Heavy incoming damage').targets[0].minBaseDamage).toBe(base.targets[0].minBaseDamage * 1.5);
		expect(scenario('Heavy incoming damage').duration).toBe(base.duration);

		expect(scenario('Five targets').targets).toHaveLength(5);

		expect(scenario('Long fight (5:00)').duration).toBe(300);
		expect(scenario('Long fight (5:00)').targets).toHaveLength(1);

		expect(scenario('Short fight (1:30)').duration).toBe(90);
		expect(scenario('Short fight (1:30)').targets).toHaveLength(1);
	});

	it('leaves none equal to the default encounter, which the bulk tab would call a duplicate of the current one', () => {
		for (const entry of ScenarioEncounters) {
			const same =
				entry.encounter!.duration === base.duration &&
				entry.encounter!.targets.length === base.targets.length &&
				entry.encounter!.targets[0].minBaseDamage === base.targets[0].minBaseDamage;
			expect(same, entry.name).toBe(false);
		}
	});
});
