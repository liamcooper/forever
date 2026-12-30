package holy

import (
	"math"
	"testing"

	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
)

// The rare Horde PvP set grants its 44 healing at 2 pieces and the epic one at 6. The healing the last piece adds
// to the others, past what it adds on its own, is the set's.
func TestPvpHealingSetBonuses(t *testing.T) {
	healing := func(pieces map[proto.ItemSlot]int32) float64 {
		items := make([]*proto.ItemSpec, proto.ItemSlot_ItemSlotRanged+1)
		for i := range items {
			items[i] = &proto.ItemSpec{}
		}
		for slot, id := range pieces {
			items[slot].Id = id
		}
		request := raidHealingRequest("holy_testing", StandardTalents)
		request.Raid.Parties[0].Players[0].Equipment = &proto.EquipmentSpec{Items: items}
		result := core.ComputeStats(&proto.ComputeStatsRequest{Raid: request.Raid})
		if result.ErrorResult != "" {
			t.Fatal(result.ErrorResult)
		}
		return result.RaidStats.Parties[0].Players[0].FinalStats.Stats[proto.Stat_StatHealingPower]
	}
	const head = proto.ItemSlot_ItemSlotHead
	for _, tc := range []struct {
		name string
		head int32
		rest map[proto.ItemSlot]int32
		want float64
	}{
		{"Champion's Aegis, 2 pieces", 274246, map[proto.ItemSlot]int32{proto.ItemSlot_ItemSlotShoulder: 274247}, 44},
		{"Warlord's Aegis, 2 pieces", 274253, map[proto.ItemSlot]int32{proto.ItemSlot_ItemSlotShoulder: 274255}, 0},
		{"Warlord's Aegis, 6 pieces", 274253, map[proto.ItemSlot]int32{
			proto.ItemSlot_ItemSlotShoulder: 274255, proto.ItemSlot_ItemSlotChest: 274252, proto.ItemSlot_ItemSlotHands: 274250,
			proto.ItemSlot_ItemSlotLegs: 274254, proto.ItemSlot_ItemSlotFeet: 274251,
		}, 44},
	} {
		without := healing(tc.rest)
		alone := healing(map[proto.ItemSlot]int32{head: tc.head}) - healing(nil)
		tc.rest[head] = tc.head
		if got := healing(tc.rest) - without - alone; math.Abs(got-tc.want) > 0.01 {
			t.Errorf("%s: the set adds %.2f healing, want %.0f", tc.name, got, tc.want)
		}
	}
}
