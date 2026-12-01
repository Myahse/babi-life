package sims

import (
	"github.com/myahse/babi-life/backend/internal/game"
	"github.com/myahse/babi-life/backend/internal/world"
)

// rescueHidden: a Sim left in a city or commune whose update was closed again (the world sent to the
// phone no longer has it) is brought back home, or to Abidjan when its home is hidden too, so the game
// never opens on a place that isn't there. What it was doing there (an activity, a trip, a stay, a voyage
// up there) is dropped; nothing is charged or refunded. It reports whether the Sim was moved.
func (s *Sim) rescueHidden(hidden map[string]bool) bool {
	if visibleAt(s.City, s.Commune, hidden) && (s.Activity == nil || s.Activity.Trip == nil || tripVisible(s.Activity.Trip, hidden)) {
		return false
	}
	city, commune := s.HomeCity, s.HomeCommune
	if !visibleAt(city, commune, hidden) || world.IsSpace(city) {
		city, commune = "", ""
		for _, c := range world.Cities {
			if c.Country != "" {
				continue
			}
			for _, cm := range c.Communes {
				if !hidden[cm.ID] {
					city, commune = c.ID, cm.ID
					break
				}
			}
			if city != "" {
				break
			}
		}
	}
	if city == "" {
		return false
	}
	s.City, s.Commune = city, commune
	s.Activity = nil
	s.Stay = nil
	if s.Life.Espace != nil {
		s.Life.Espace.Voyage = nil
	}
	return true
}

// visibleAt: the city exists (on Earth or up there) and the commune is in it and not hidden.
func visibleAt(cityID, communeID string, hidden map[string]bool) bool {
	if cityID == "" || hidden[communeID] {
		return false
	}
	c, ok := world.FindCity(cityID)
	if !ok {
		return false
	}
	_, ok = c.Commune(communeID)
	return ok
}

// tripVisible: a trip under way goes to a place that's still there.
func tripVisible(t *game.Trip, hidden map[string]bool) bool {
	return visibleAt(t.City, t.Commune, hidden)
}
