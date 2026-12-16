import { HealingSimSettings, HealingSimSettings_Assignment as HealingAssignment } from '@generated/proto/ui';
import type { Player } from '@sim/player/player';
import { newUnitReference } from '@sim/proto/utils';
import type { Sim } from '@sim/sim';
import { subscribeAll, subscribePlayerChange, subscribeRaidField } from '@sim/state/subscriptions';

// The raid index of the first target dummy. A healing setup's boss hits this dummy when the raid has no tank.
const HEALING_TANK_DUMMY_INDEX = 1;

export const healingGroupSize = ({ groupSize }: HealingSimSettings): number => (groupSize === 5 || groupSize === 20 ? groupSize : 10);

export const healingTargetDummies = (settings: HealingSimSettings): number => {
	const groupSize = healingGroupSize(settings);
	if (groupSize === 5) return 4;
	if (settings.assignment === HealingAssignment.TankHealing) return groupSize === 20 ? 2 : 1;
	return groupSize - 1;
};

/** Healing assignments determine the count. Other specs can use dummies only while their talent or item allows them. */
export const applyTargetDummies = (player: Player<any>, sim: Sim): void => {
	if (player.getPlayerSpec().isHealingSpec) {
		sim.raid.setTargetDummies(healingTargetDummies(sim.raid.getHealingSettings()));
		// The boss hits a tank, so a healing setup with no tank set makes the first dummy the tank. Without one, the
		// healer has no incoming damage to heal.
		if (sim.raid.getTanks().length === 0) sim.raid.setTanks([newUnitReference(HEALING_TANK_DUMMY_INDEX)]);
	} else if (!(player.canEnableTargetDummies() && player.shouldEnableTargetDummies()) && sim.raid.getTargetDummies() !== 0) sim.raid.setTargetDummies(0);
};

export const watchTargetDummies = (player: Player<any>, sim: Sim): void => {
	if (!player.canEnableTargetDummies()) return;

	const apply = () => applyTargetDummies(player, sim);

	// The load runs the rule itself on each load of the External settings (`SimHostObject.fromProto`). The watcher
	// covers the later player and healing settings changes.
	apply();
	subscribeAll([subscribePlayerChange(player), subscribeRaidField(sim.raid, 'healingSettings')])(apply);
};
