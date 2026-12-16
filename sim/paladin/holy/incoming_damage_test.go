package holy

import (
	"testing"

	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
)

// The raid-healing setup's tank dummy takes the boss's hits, so more incoming damage must mean more healing from the
// Holy Paladin. Before the dummies had health and the rotation reacted to it, the healing stayed the same at any damage.
func TestIncomingDamageRaisesTheHealersHealing(t *testing.T) {
	healingAt := func(damageMultiplier float64) float64 {
		request := raidHealingRequest("holy_testing", StandardTalents)
		request.SimOptions = &proto.SimOptions{Iterations: 20, RandomSeed: 1}
		for _, target := range request.Encounter.Targets {
			target.MinBaseDamage *= damageMultiplier
		}
		result := core.RunRaidSim(request)
		if result.Error != nil {
			t.Fatal(result.Error.Message)
		}
		healing := 0.0
		for _, action := range result.RaidMetrics.Parties[0].Players[0].Actions {
			for _, target := range action.Targets {
				healing += target.Healing
			}
		}
		return healing
	}

	base := healingAt(1)
	heavy := healingAt(2)
	if heavy < base*1.04 {
		t.Errorf("healing at double the boss damage is %.0f, want more than 4%% above the default's %.0f", heavy, base)
	}
}

// The raid-healing setup's tank dummy is the boss's target, so the raid has a tank to heal. Without one, the boss hits
// nobody and the healer's tank heals never fire.
func TestRaidHealingSetupHasATankToHeal(t *testing.T) {
	request := raidHealingRequest("holy_testing", StandardTalents)
	if len(request.Raid.Tanks) != 1 || request.Raid.Tanks[0].Index != 1 {
		t.Fatalf("raid tanks are %v, want the first target dummy (raid index 1)", request.Raid.Tanks)
	}
}
