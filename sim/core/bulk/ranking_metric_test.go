package bulk

import (
	"testing"

	"github.com/wowsims/forever/sim/core/proto"
)

func TestBulkSimRanksHealingBySpec(t *testing.T) {
	cases := []struct {
		name   string
		raid   *proto.Raid
		wantHp bool
	}{
		{"holy paladin", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_HolyPaladin{HolyPaladin: &proto.HolyPaladin{}}}}}}}, true},
		{"healer priest", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_HealerPriest{HealerPriest: &proto.HealerPriest{}}}}}}}, true},
		{"restoration druid", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_RestorationDruid{RestorationDruid: &proto.RestorationDruid{}}}}}}}, true},
		{"restoration shaman", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_RestorationShaman{RestorationShaman: &proto.RestorationShaman{}}}}}}}, true},
		{"dps warrior", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_DpsWarrior{DpsWarrior: &proto.DpsWarrior{}}}}}}}, false},
		{"protection paladin", &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{{Spec: &proto.Player_ProtectionPaladin{ProtectionPaladin: &proto.ProtectionPaladin{}}}}}}}, false},
		{"no players", &proto.Raid{Parties: []*proto.Party{{}}}, false},
		{"no parties", &proto.Raid{}, false},
		{"nil raid", nil, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := bulkSimRanksHealing(tc.raid); got != tc.wantHp {
				t.Errorf("bulkSimRanksHealing = %v, want %v", got, tc.wantHp)
			}
		})
	}
}

// The browser's Batch runs through a session rather than runBulkRanking, so a healing batch must rank on HPS there too.
func TestBulkRankingSessionReadsHpsForHealingSpec(t *testing.T) {
	request := bulkSimTestRequest(10, 2)
	request.BaseRequest.Raid.Parties[0].Players[0].Spec = &proto.Player_HolyPaladin{HolyPaladin: &proto.HolyPaladin{}}
	if !newBulkRankingFor(request, 2, 2).healing {
		t.Fatal("a holy paladin batch should rank on HPS")
	}

	const id = "healing session metric"
	opened := BulkRankingOpen(&proto.BulkRankingOpenRequest{Session: id, Request: request, Workers: 1})
	if opened.Error != nil {
		t.Fatalf("open: %s", opened.Error.Message)
	}
	defer func() {
		bulkRankingSessions.Lock()
		delete(bulkRankingSessions.byID, id)
		bulkRankingSessions.Unlock()
	}()
	bulkRankingSessions.Lock()
	session := bulkRankingSessions.byID[id]
	bulkRankingSessions.Unlock()
	if session == nil || !session.ranking.healing {
		t.Fatal("the browser's session for a holy paladin batch should rank on HPS")
	}
	if !opened.Healing {
		t.Fatal("the open result should tell the browser its blocks carry HPS")
	}
}

func TestBulkRankingExtractReadsTheSpecsMetric(t *testing.T) {
	result := &proto.RaidSimResult{RaidMetrics: &proto.RaidMetrics{
		Dps: &proto.DistributionMetrics{AllValues: []float64{100, 110}},
		Hps: &proto.DistributionMetrics{AllValues: []float64{5000, 5200}},
	}}

	dps := newBulkRanking(2, 2, nil)
	if got := dps.Extract(0, result); len(got) != 2 || got[0] != 100 || got[1] != 110 {
		t.Errorf("DPS batch extracted %v, want the raid DPS values", got)
	}

	healing := newBulkRanking(2, 2, nil)
	healing.healing = true
	if got := healing.Extract(0, result); len(got) != 2 || got[0] != 5000 || got[1] != 5200 {
		t.Errorf("healing batch extracted %v, want the raid HPS values", got)
	}
}
