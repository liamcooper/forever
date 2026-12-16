package holy

import (
	"testing"

	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
	"github.com/wowsims/forever/sim/core/simsignals"
	"github.com/wowsims/forever/sim/paladin"
)

// Overhealing is the part of a heal past the health the paladin is missing: at full health a heal is all overhealing,
// and at 1 health none of it is.
func TestPaladinHealOverhealingIsTheHealPastMissingHealth(t *testing.T) {
	player := core.WithSpec(&proto.Player{
		Class:         proto.Class_ClassPaladin,
		Race:          proto.Race_RaceHuman,
		Equipment:     core.GetGearSet("../../../ui/specs/paladin/holy/gear_sets", "default").GearSet,
		TalentsString: StandardTalents,
		Rotation:      &proto.APLRotation{Type: proto.APLRotation_TypeAPL},
	}, PlayerOptions)
	sim := core.NewSim(&proto.RaidSimRequest{
		Raid:       core.SinglePlayerRaidProto(player, &proto.PartyBuffs{}, &proto.RaidBuffs{}, &proto.Debuffs{}),
		Encounter:  core.MakeSingleTargetEncounter(0),
		SimOptions: &proto.SimOptions{RandomSeed: 1},
	}, simsignals.CreateSignals())
	sim.Reset()
	pally := sim.Raid.Parties[0].Players[0].GetCharacter()

	heal := pally.GetSpell(core.ActionID{SpellID: paladin.HolyLightRankMap.Highest().ID})
	if heal == nil {
		t.Fatal("Holy Light is not registered")
	}

	// A heal's healing and overhealing, read from the metrics of this one cast.
	cast := func() (healing float64, overheal float64) {
		metrics := heal.SpellMetrics[pally.UnitIndex]
		healingBefore, overhealBefore := metrics.TotalHealing, metrics.TotalOverhealing
		heal.SkipCastAndApplyEffects(sim, &pally.Unit)
		metrics = heal.SpellMetrics[pally.UnitIndex]
		return metrics.TotalHealing - healingBefore, metrics.TotalOverhealing - overhealBefore
	}

	// Full health: the whole heal is overhealing.
	pally.Unit.GainHealth(sim, pally.MaxHealth(), heal.HealthMetrics(&pally.Unit))
	healing, overheal := cast()
	if healing <= 0 {
		t.Fatalf("Holy Light at full health healed %v", healing)
	}
	if !core.WithinToleranceFloat64(healing, overheal, 1e-6) {
		t.Errorf("Holy Light at full health healed %v and overhealed %v, want all of it overheal", healing, overheal)
	}

	// Down to 1 health: the whole heal lands and none of it is overhealing.
	pally.RemoveHealth(sim, pally.CurrentHealth()-1)
	healing, overheal = cast()
	if healing <= 0 {
		t.Fatalf("Holy Light at 1 health healed %v", healing)
	}
	if overheal > 1e-6 {
		t.Errorf("Holy Light at 1 health healed %v and overhealed %v, want none overheal", healing, overheal)
	}
}
