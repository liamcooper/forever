import i18n from '@i18n/config';

import { useBulkMode } from '../../hooks/useBulkMode';
import { useBulkResults } from '../../hooks/useBulkResults';
import { useBulkState } from '../../hooks/useBulkState';
import { bulkModeStarted } from '../../model/mode';
import { BulkResultRow } from './BulkResultRow';
import { BulkResultTieGroup } from './BulkResultTieGroup';

export interface BulkResultsProps {
	onActivateTab: (id: string) => void;
	/** Index of the finished encounter whose ranking to show. */
	selected: number;
}

export const BulkResults = ({ onActivateTab, selected }: BulkResultsProps) => {
	const { builds } = useBulkMode();
	const results = useBulkResults();
	const started = useBulkState(slice => bulkModeStarted(builds, slice));

	if (!results) {
		// Starting a run empties the pane, so the invitation to run one does not come back.
		return started ? null : <div className="flex items-center justify-center p-6">{i18n.t('bulk_tab.results.run_simulation')}</div>;
	}

	const shown = results[selected].results;
	return (
		<div>
			{(shown.survivalDrops ?? 0) > 0 && (
				<div className="mb-2 rounded-sm border border-amber-500/40 bg-amber-500/10 px-2 py-2 text-xs text-amber-200">
					{shown.survivalDrops} {shown.survivalDrops === 1 ? 'gear set' : 'gear sets'} excluded by the survival gate (OOM &gt; +10s or tank death &gt;
					baseline).
				</div>
			)}
			{shown.chains.map((chain, chainIdx) =>
				chain.length > 1 ? (
					<BulkResultTieGroup key={chainIdx}>
						{chain.map((result, idx) => (
							<BulkResultRow key={idx} result={result} results={shown} onActivateTab={onActivateTab} />
						))}
					</BulkResultTieGroup>
				) : (
					<BulkResultRow
						key={chainIdx}
						result={chain[0]}
						results={shown}
						beforeGroup={(shown.chains[chainIdx + 1]?.length ?? 0) > 1}
						onActivateTab={onActivateTab}
					/>
				),
			)}
		</div>
	);
};
