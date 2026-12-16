package holy

import (
	"math"
	"testing"

	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
)

// A batch of a healing spec ranks on raid HPS, so the raid HPS of a sim must save one value per iteration whose mean
// is its average. The healing preset's raid DPS is a different number: the gear ranking must not read it.
func TestHealingRaidSimSavesRaidHpsValues(t *testing.T) {
	const iterations = 40
	request := raidHealingRequest("holy_testing", StandardTalents)
	request.SimOptions = &proto.SimOptions{Iterations: iterations, RandomSeed: 1, SaveAllValues: true}
	result := core.RunRaidSim(request)
	if result.Error != nil {
		t.Fatal(result.Error.Message)
	}

	hps := result.RaidMetrics.Hps
	if got := len(hps.AllValues); got != iterations {
		t.Fatalf("raid HPS saved %d values, want %d", got, iterations)
	}
	sum := 0.0
	for _, v := range hps.AllValues {
		sum += v
	}
	if mean := sum / iterations; math.Abs(mean-hps.Avg) > 1e-6*math.Max(1, hps.Avg) {
		t.Errorf("mean of the saved raid HPS values is %v, want the average %v", mean, hps.Avg)
	}
	if hps.Avg <= 0 {
		t.Errorf("the healing preset's raid HPS is %v, want healing", hps.Avg)
	}
}
