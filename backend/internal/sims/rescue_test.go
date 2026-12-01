package sims

import (
	"testing"

	"github.com/myahse/babi-life/backend/internal/game"
	"github.com/myahse/babi-life/backend/internal/world"
)

// A Sim in a city whose update was closed again comes back home; one at home stays put.
func TestRescueHidden(t *testing.T) {
	var abroad, home world.City
	for _, c := range world.Cities {
		if c.Country != "" && abroad.ID == "" {
			abroad = c
		}
		if c.Country == "" && home.ID == "" {
			home = c
		}
	}
	hidden := map[string]bool{}
	for _, cm := range abroad.Communes {
		hidden[cm.ID] = true
	}
	s := Sim{HomeCity: home.ID, HomeCommune: home.Communes[0].ID, City: abroad.ID, Commune: abroad.Communes[0].ID,
		Activity: &game.Activity{Trip: &game.Trip{City: abroad.ID, Commune: abroad.Communes[0].ID}}}
	if !s.rescueHidden(hidden) || s.City != home.ID || s.Commune != home.Communes[0].ID || s.Activity != nil {
		t.Fatalf("not brought home: %s/%s", s.City, s.Commune)
	}
	if s.rescueHidden(hidden) {
		t.Fatal("moved again from home")
	}
	// Heading to a hidden place: the trip is dropped, the Sim stays where it is.
	s.Activity = &game.Activity{Trip: &game.Trip{City: abroad.ID, Commune: abroad.Communes[0].ID}}
	if !s.rescueHidden(hidden) || s.Activity != nil {
		t.Fatal("trip to a hidden place kept")
	}
	// Up there with the space updates closed.
	s.City, s.Commune = "unknown-city", "nowhere"
	if !s.rescueHidden(hidden) || s.City != home.ID {
		t.Fatal("unknown city not rescued")
	}
}
