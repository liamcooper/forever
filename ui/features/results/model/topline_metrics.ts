// The topline metric list, as data. Both layouts that draw it, the sidebar's column and the detailed
// results' wrapping row, live in `components/ResultMetricList`.
import { Spec } from '@generated/proto/common';
import i18n from '@i18n/config';
import { Rogue } from '@sim/player/classes/rogue';
import { Warrior } from '@sim/player/classes/warrior';
import { PlayerSpecs } from '@sim/player/specs/index';
import { ActionMetrics, type SimResult, type SimResultFilter } from '@sim/proto/sim_result';
import { percentOf, sum } from '@sim/utils/math';
import { DANGER_TEXT } from '@ui-kit/utils/colors';

import { resultMetricCategories, type ResultMetrics } from './sim_results';

export type ResultMetricUnit = 'percentage' | 'number' | 'seconds' | undefined;

export type ResultMetric = {
	metric: keyof ResultMetrics;
	name: string;
	average: number;
	stdev?: number;
	extraClass?: string;
	unit?: ResultMetricUnit;
};

export type ToplineDisplayMetrics = { damage: boolean; threat: boolean; healing: boolean };

export type ToplineMetricsOptions = {
	showOutOfMana?: boolean;
	displayMetrics?: ToplineDisplayMetrics;
};

const NO_MANA_CLASSES = [Rogue, Warrior];

// The two specs whose topline drops Time-to-OOM and HPS. The list is narrower than the set of
// tank specs.
const TANK_SPECS = [Spec.SpecFeralBearDruid, Spec.SpecProtectionPaladin];

const column = (
	metric: keyof ResultMetrics,
	average: number,
	options: { stdev?: number; unit?: ResultMetricUnit; extraClass?: string } = {},
): ResultMetric => ({
	metric,
	name: i18n.t(`sidebar.results.metrics.${metric}.label`),
	average,
	stdev: options.stdev,
	extraClass: options.extraClass,
	unit: options.unit,
});

type RaidPlayer = ReturnType<SimResult['getRaidIndexedPlayers']>[number];

const usesMana = (player: RaidPlayer): boolean => !!player.spec && !NO_MANA_CLASSES.some(klass => PlayerSpecs.getPlayerClass(player.spec!) === klass);

// A raid's out-of-mana column follows its healers, since a healer is the one whose mana decides the healing.
const isManaHealer = (player: RaidPlayer): boolean => !!player.spec?.isHealingSpec && usesMana(player);

/**
 * The out-of-mana column is a call the detailed-results rows make for one mana-using player, and the sidebar makes for a raid
 * only when it holds a mana-using healer.
 */
export const showsOutOfMana = (simResult: SimResult, filter?: SimResultFilter): boolean => {
	const players = simResult.getRaidIndexedPlayers(filter);

	return players.length === 1 ? usesMana(players[0]) : players.some(isManaHealer);
};

export const toplineResultMetrics = (simResult: SimResult, filter?: SimResultFilter, options: ToplineMetricsOptions = {}): ResultMetric[] => {
	const { showOutOfMana = false, displayMetrics } = options;

	const players = simResult.getRaidIndexedPlayers(filter);

	const resultColumns: ResultMetric[] = [];

	const playerMetrics = players[0];
	const spec = playerMetrics.spec?.specID;
	const isTank = TANK_SPECS.includes(spec);
	const isHealer = playerMetrics.spec?.isHealingSpec ?? false;

	const targetIndex = playerMetrics.getTargetIndex(filter);
	const filteredActions = targetIndex === null ? [] : simResult.getRaidIndexedActionMetrics(filter);
	const filteredMetric = filteredActions.length ? ActionMetrics.merge(filteredActions) : null;

	const hpsColumn = isTank
		? null
		: targetIndex === null
			? column('hps', playerMetrics.hps.avg, { stdev: playerMetrics.hps.stdev })
			: column('hps', filteredMetric?.hps ?? 0);
	if (isHealer && hpsColumn) {
		resultColumns.push(hpsColumn);
		// Healing per second over the encounter's length, overhealing included, as the HPS is.
		resultColumns.push(column('totalHealing', hpsColumn.average * simResult.encounterMetrics.durationSeconds));

		// The share of the healing above that restored nothing, over the whole encounter or the selected target.
		const healingActions = targetIndex === null ? playerMetrics.getHealingActions() : filteredActions;
		const healing = sum(healingActions.map(action => action.healing));
		if (healing > 0) {
			const overhealing = sum(healingActions.map(action => action.overhealing));
			resultColumns.push(column('overheal', percentOf(overhealing, healing), { unit: 'percentage' }));
		}
	}

	if (targetIndex === null) {
		const { chanceOfDeath, dps: dpsMetrics, tps: tpsMetrics, dtps: dtpsMetrics, tmi: tmiMetrics } = playerMetrics;

		resultColumns.push(column('dps', dpsMetrics.avg, { stdev: dpsMetrics.stdev }));
		// A healer's threat is not what it is judged on, so its topline leaves TPS out.
		if (!isHealer) resultColumns.push(column('tps', tpsMetrics.avg, { stdev: tpsMetrics.stdev }));
		resultColumns.push(column('apm', playerMetrics.actionsPerMinute(filter)));
		resultColumns.push(column('dtps', dtpsMetrics.avg, { stdev: dtpsMetrics.stdev }));

		resultColumns.push(column('tmi', tmiMetrics.avg, { stdev: tmiMetrics.stdev, unit: 'percentage' }));

		// A protection paladin's chance of death is the one number the sheet suppresses.
		if (spec !== Spec.SpecProtectionPaladin) {
			resultColumns.push(column('cod', chanceOfDeath.avg, { stdev: chanceOfDeath.stdev, unit: 'percentage' }));
		}
	} else {
		if (filteredMetric) {
			const { dps, tps } = filteredMetric;
			resultColumns.push(column('dps', dps));
			if (!isHealer) resultColumns.push(column('tps', tps));
			resultColumns.push(column('apm', playerMetrics.actionsPerMinute(filter)));
		}

		const targetActions = simResult
			.getTargets(filter)
			.map(target => target.actions)
			.flat()
			.map(action => action.forTarget({ player: playerMetrics.unitIndex }));
		if (!!targetActions.length) {
			const { dps: dtps } = ActionMetrics.merge(targetActions);
			resultColumns.push(column('dtps', dtps));
		}
	}

	if (!isTank) {
		if (!isHealer) {
			resultColumns.push(column('tto', playerMetrics.tto.avg, { stdev: playerMetrics.tto.stdev, unit: 'seconds' }));
		}
		if (!isHealer && hpsColumn) resultColumns.push(hpsColumn);
	}

	// A raid shows its worst mana-using healer, the one who runs out first.
	const oomPlayers = players.length === 1 ? players : players.filter(isManaHealer);
	if (showOutOfMana && oomPlayers.length) {
		const secondsOOM = Math.max(...oomPlayers.map(player => player.secondsOomAvg));
		const percentOOM = secondsOOM / simResult.encounterMetrics.durationSeconds;
		const dangerLevel = percentOOM < 0.01 ? 'safe' : percentOOM < 0.05 ? 'warning' : 'danger';

		resultColumns.push(column('oom', secondsOOM, { unit: 'seconds', extraClass: DANGER_TEXT[dangerLevel] }));
	}

	return displayMetrics
		? resultColumns.filter(({ metric }) => {
				// Threat per second and actions per minute are the metrics every spec shows. The rest follow the setting.
				if (metric === 'tps' || metric === 'apm') return true;
				const category = resultMetricCategories[metric];
				return category !== 'damage' && category !== 'threat' && category !== 'healing' ? true : displayMetrics[category];
			})
		: resultColumns;
};
