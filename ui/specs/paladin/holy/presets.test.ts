import { Encounter } from '@sim/raid/encounter';
import { describe, expect, it } from 'vitest';

import { ScenarioEncounters } from './presets';

const scenario = (name: string) => {
	const preset = ScenarioEncounters.find(entry => entry.name === name);
	if (!preset?.encounter) throw new Error(`no scenario named ${name}`);
	return preset.encounter;
};

describe('Holy Paladin scenario encounters', () => {
	it('lists each scenario once, with a name the bulk tab shows', () => {
		const names = ScenarioEncounters.map(entry => entry.name);

		expect(names).toEqual(['Five targets', 'Long fight (5:00)', 'Short fight (1:30)']);
		expect(new Set(names).size).toBe(names.length);
	});

	it('changes the targets or the length of the default encounter, and nothing else', () => {
		const base = Encounter.defaultEncounterProto();

		expect(scenario('Five targets').targets).toHaveLength(5);
		expect(scenario('Five targets').duration).toBe(base.duration);

		expect(scenario('Long fight (5:00)').duration).toBe(300);
		expect(scenario('Long fight (5:00)').targets).toHaveLength(1);

		expect(scenario('Short fight (1:30)').duration).toBe(90);
		expect(scenario('Short fight (1:30)').targets).toHaveLength(1);
	});

	it('leaves none equal to the default encounter, which the bulk tab would call a duplicate of the current one', () => {
		const base = Encounter.defaultEncounterProto();
		for (const entry of ScenarioEncounters) {
			const same = entry.encounter!.duration === base.duration && entry.encounter!.targets.length === base.targets.length;
			const sameDamage = entry.encounter!.targets[0].minBaseDamage === base.targets[0].minBaseDamage;
			expect(same && sameDamage, entry.name).toBe(false);
		}
	});
});
