package bulk

import (
	"slices"
	"testing"

	"github.com/wowsims/forever/sim/core/proto"
	"github.com/wowsims/forever/sim/core/rounds"
)

// A block of one value per iteration.
func flatBlock(value float64) []float64 {
	block := make([]float64, rounds.BlockIterations)
	for i := range block {
		block[i] = value
	}
	return block
}

// The survival gate's cases at the first look: lane 1 has the highest HPS but its seconds OOM rise past the limit, lane 2 has
// high HPS but a chance of death above the baseline's, and lane 3 trails in HPS but stays within the gate.
func decideSurvivalCase(healing bool) (*bulkRanking, []int32, rounds.Decision) {
	ranking := newBulkRanking(3, 1, nil)
	ranking.healing = healing
	ranking.tankIndex = 1
	live := []int32{0, 1, 2, 3}
	blocks := [][]float64{flatBlock(1000), flatBlock(1100), flatBlock(1100), flatBlock(1050)}
	for lane, survival := range []struct{ oom, death float64 }{{5, 0}, {16, 0}, {5, 0.01}, {5, 0}} {
		ranking.recordSurvival(int32(lane), rounds.BlockIterations, survival.oom, survival.death)
	}
	return ranking, live, ranking.Decide(0, live, blocks)
}

func TestBulkRankingSurvivalGateDropsCandidatesThatRaiseOomOrDeath(t *testing.T) {
	ranking, _, decision := decideSurvivalCase(true)
	if want := []int32{1, 2}; !slices.Equal(decision.Leave, want) {
		t.Fatalf("leave = %v, want the gated candidates %v", decision.Leave, want)
	}
	for _, lane := range []int32{1, 2} {
		if ranking.lanes[lane].state != rankingLaneDropped {
			t.Errorf("lane %d state = %v, want dropped by the gate", lane, ranking.lanes[lane].state)
		}
	}
	if ranking.survivalDrops != 2 {
		t.Errorf("survival drops = %d, want 2", ranking.survivalDrops)
	}
	if want := []int32{3}; !slices.Equal(ranking.topLanes, want) {
		t.Errorf("shown rows = %v, want only the gate-passing candidate %v", ranking.topLanes, want)
	}
}

// A DPS batch has no healer to keep alive, so the gate does not read its survival.
func TestBulkRankingSurvivalGateIsOnlyForHealingBatches(t *testing.T) {
	ranking, _, decision := decideSurvivalCase(false)
	if slices.Contains(decision.Leave, int32(1)) || slices.Contains(decision.Leave, int32(2)) {
		t.Fatalf("a DPS batch dropped %v on survival", decision.Leave)
	}
	if ranking.survivalDrops != 0 {
		t.Errorf("survival drops = %d, want 0", ranking.survivalDrops)
	}
}

// The gate reads the means over the iterations a lane has run, weighted by each block's iterations.
func TestBulkRankingSurvivalMeansWeightByIterations(t *testing.T) {
	ranking := newBulkRanking(1, 1, nil)
	ranking.recordSurvival(1, 100, 4, 0)
	ranking.recordSurvival(1, 300, 8, 0.02)
	oom, deaths := ranking.survivalMeans(1)
	if oom != 7 || deaths != 0.015 {
		t.Errorf("survival means = %v s OOM and %v death, want 7 and 0.015", oom, deaths)
	}
}

func TestBulkRankingExtractReadsTheHealerAndTankSurvival(t *testing.T) {
	result := &proto.RaidSimResult{RaidMetrics: &proto.RaidMetrics{
		Dps: &proto.DistributionMetrics{AllValues: flatBlock(100)},
		Hps: &proto.DistributionMetrics{AllValues: flatBlock(5000)},
		Parties: []*proto.PartyMetrics{{Players: []*proto.UnitMetrics{
			{SecondsOomAvg: 4},
			{ChanceOfDeath: 0.25},
		}}},
	}}

	healing := newBulkRanking(2, 2, nil)
	healing.healing = true
	healing.tankIndex = 1
	if got := healing.Extract(2, result); len(got) != rounds.BlockIterations {
		t.Fatalf("healing batch extracted %d values, want a block", len(got))
	}
	oom, deaths := healing.survivalMeans(2)
	if oom != 4 || deaths != 0.25 {
		t.Errorf("extracted survival %v s OOM and %v death, want 4 and 0.25", oom, deaths)
	}

	dps := newBulkRanking(2, 2, nil)
	dps.Extract(2, result)
	if dps.lanes[2].survivalIterations != 0 {
		t.Errorf("a DPS batch recorded %d iterations of survival", dps.lanes[2].survivalIterations)
	}
}

func TestBulkSimTankIndexIsTheFirstPlayerTank(t *testing.T) {
	raid := &proto.Raid{Tanks: []*proto.UnitReference{
		{Type: proto.UnitReference_Pet, Index: 9},
		{Type: proto.UnitReference_Player, Index: 6},
		{Type: proto.UnitReference_Player, Index: 11},
	}}
	if got := bulkSimTankIndex(raid); got != 6 {
		t.Errorf("tank index = %d, want the first player tank 6", got)
	}
	if got := bulkSimTankIndex(&proto.Raid{}); got != -1 {
		t.Errorf("tank index with no tanks = %d, want -1", got)
	}
}
