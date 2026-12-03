package sims

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/myahse/babi-life/backend/internal/features"
	"github.com/myahse/babi-life/backend/internal/game"
)

// premiersDB: a test database with the updates the new player meets open (born then grown up, the studies,
// the exams before work), « premiers-pas-clairs » open or not.
func premiersDB(t *testing.T, open bool) *pgxpool.Pool {
	t.Helper()
	pool := naitreDB(t)
	ctx := context.Background()
	for _, k := range []string{game.PapersKey, game.EtudesKey, game.ExamensKey} {
		if err := features.Default.Set(ctx, k, true, nil); err != nil {
			t.Fatal(err)
		}
	}
	if err := features.Default.Set(ctx, game.PremiersPasKey, open, nil); err != nil {
		t.Fatal(err)
	}
	return pool
}

// souvenirsWith: a new Sim answering its souvenirs with this school, then 18 (in a transaction committed).
func souvenirsWith(t *testing.T, pool *pgxpool.Pool, name, school string) *Sim {
	t.Helper()
	ctx := context.Background()
	id := replySim(t, pool, name)
	if _, err := pool.Exec(ctx, `UPDATE sims SET born_at = game_minutes - 5, family = 'poignon', souvenirs = 'due' WHERE id = $1`, id); err != nil {
		t.Fatal(err)
	}
	s, _ := naitreLoad(t, pool, id, func(s *Sim, tx pgx.Tx) {
		if _, err := s.applySouvenirs(ctx, tx, souvenirsRequest{Grew: game.GrewCour, School: school, Friend: -1}); err != nil {
			t.Fatal(err)
		}
	})
	return s
}

// Against a database (TEST_DATABASE_URL): « Le bac en poche » in the souvenirs gives the BEPC and the bac that
// work asks for: any career is taken at once, no retake; the BEPC alone, the small trades; the CM2, nothing
// (the refusal says the BEPC). The update shut, the souvenirs' diplomas don't count for work, as before.
func TestPremiersSouvenirsDiplomas(t *testing.T) {
	pool := premiersDB(t, true)
	bac := souvenirsWith(t, pool, "Bachelier", game.SchoolBac)
	e := bac.Life.Etudes
	if e == nil || e.ReBEPC == nil || e.ReBAC == nil {
		t.Fatalf("the bac of the souvenirs doesn't count for work: %+v", e)
	}
	for _, c := range []string{"maquis", "banque"} {
		if err := bac.workBlock(c); err != nil {
			t.Errorf("%s refused with the bac in hand: %v", c, err)
		}
	}
	if !slices.Contains(bac.funnel, "bepc_ok") {
		t.Errorf("the funnel's step: %v", bac.funnel)
	}
	bepc := souvenirsWith(t, pool, "Brevete", game.SchoolBEPC)
	if err := bepc.workBlock("maquis"); err != nil {
		t.Errorf("a small trade refused with the BEPC: %v", err)
	}
	if err := bepc.workBlock("banque"); !errors.Is(err, game.ErrExamsBac) {
		t.Errorf("an office job with the BEPC alone: %v", err)
	}
	cm2 := souvenirsWith(t, pool, "Debrouillard", game.SchoolCM2)
	if err := cm2.workBlock("maquis"); !errors.Is(err, game.ErrExamsBEPC) {
		t.Errorf("no BEPC: %v", err)
	}

	// The update shut: as before, the old diplomas don't count for work.
	if err := features.Default.Set(context.Background(), game.PremiersPasKey, false, nil); err != nil {
		t.Fatal(err)
	}
	shut := souvenirsWith(t, pool, "Ancien", game.SchoolBac)
	if e := shut.Life.Etudes; e == nil || e.BAC == nil || e.ReBEPC != nil || e.ReBAC != nil {
		t.Fatalf("shut, the souvenirs gave the retaken exams: %+v", e)
	}
	if err := shut.workBlock("maquis"); !errors.Is(err, game.ErrExamsBEPC) {
		t.Errorf("shut, a hire without the retake: %v", err)
	}
}

// A Sim that picked « Le bac en poche » before the update gets its diplomas for work on its next load, once
// (said once); one sat at a lycée, or none in the souvenirs, isn't touched; shut, nothing.
func TestPremiersTurnOnLoad(t *testing.T) {
	ctx := context.Background()
	old := func() *Sim {
		s := newSim()
		s.Souvenirs = "done"
		s.Life.Etudes = &game.Etudes{BEPC: &game.Exam{Note: game.PassNote, On: 10}, BAC: &game.Exam{Note: game.PassNote, On: 10}}
		return &s
	}
	pool := premiersDB(t, false)
	_ = pool
	s := old()
	if ev := premiersTurn(ctx, s); len(ev) != 0 || s.Life.Etudes.ReBEPC != nil {
		t.Fatal("shut, the diplomas were given")
	}
	if err := features.Default.Set(ctx, game.PremiersPasKey, true, nil); err != nil {
		t.Fatal(err)
	}
	ev := premiersTurn(ctx, s)
	if len(ev) != 1 || s.Life.Etudes.ReBEPC == nil || s.Life.Etudes.ReBAC == nil || s.workBlock("banque") != nil {
		t.Fatalf("on load: %v %+v", ev, s.Life.Etudes)
	}
	if ev := premiersTurn(ctx, s); len(ev) != 0 {
		t.Fatalf("said twice: %v", ev)
	}
	// Sat at the lycée (and failed the retake since): not the souvenirs'.
	sat := old()
	sat.Life.Etudes.BEPC.School, sat.Life.Etudes.BAC = "Lycée classique d'Abidjan", nil
	if ev := premiersTurn(ctx, sat); len(ev) != 0 || sat.Life.Etudes.ReBEPC != nil {
		t.Fatal("a BEPC sat at the lycée was given again")
	}
	// No souvenirs (grown up another way): nothing.
	other := old()
	other.Souvenirs = ""
	if ev := premiersTurn(ctx, other); len(ev) != 0 {
		t.Fatal("a Sim without souvenirs was given diplomas")
	}
}

// shiftNow: the Sim's career shift begun now, as interactAt starts it (counted as the day's shift), its game
// waited for (the update « gestes-maison »: held a day).
func shiftNow(t *testing.T, s *Sim, career string) {
	t.Helper()
	c, ok := game.FindCareer(career)
	if !ok {
		t.Fatal(career)
	}
	s.Career = career
	if err := s.start(c.Shift(0), "maquis-test", "maquis", "Maquis du test", nil, career); err != nil {
		t.Fatal(err)
	}
	s.wallet().Use(s.today(), game.FromWork)
	s.Activity.End = s.Activity.Start + playedHold
}

// The défi of a shift closed (« Laisser tomber »): the shift goes on by itself (autoNow's autoPlay) and is
// paid at its end, the first pay noted for the funnel.
func TestPremiersShiftDefiClosedPaid(t *testing.T) {
	s := newSim()
	shiftNow(t, &s, "maquis")
	money := s.Money
	autoPlay(s.Activity, true)
	if s.Activity.Auto == nil {
		t.Fatal("the shift wasn't left to play by itself")
	}
	ev := s.advanceTo(s.Activity.End, noLuck())
	if s.Activity != nil || s.Money <= money {
		t.Fatalf("the shift ended unpaid: %d → %d %v", money, s.Money, ev)
	}
	if !slices.Contains(s.funnel, "premier_salaire") {
		t.Errorf("funnel %v", s.funnel)
	}
}

// A garba paid then its défi closed: the meal goes on by itself, eaten at its end, paid once.
func TestPremiersMealDefiClosed(t *testing.T) {
	s := newSim()
	s.Needs.Hunger = 20
	it := game.Interaction{ID: "eat-garba", Label: "Manger un garba", Minutes: 2, Cost: 500, Effect: game.Needs{Hunger: 50}}
	if err := s.start(it, "maquis-test", "maquis", "Maquis du test", nil, ""); err != nil {
		t.Fatal(err)
	}
	s.Money -= it.Cost
	s.Activity.End = s.Activity.Start + playedHold
	money := s.Money
	autoPlay(s.Activity, true)
	if s.Activity.Auto == nil {
		t.Fatal("the meal wasn't left to play by itself")
	}
	s.advanceTo(s.Activity.End, noLuck())
	if s.Activity != nil || s.Needs.Hunger < 40 {
		t.Fatalf("not eaten: hunger %v", s.Needs.Hunger)
	}
	if s.Money != money {
		t.Errorf("paid again: %d → %d", money, s.Money)
	}
}

// A shift stopped before its end, the update open: unpaid, and not the day's shift (another can start);
// shut, as before: paid for what was done, and the day's shift done.
func TestPremiersShiftStoppedEarly(t *testing.T) {
	_ = premiersDB(t, true)
	s := newSim()
	shiftNow(t, &s, "maquis")
	s.GameMinutes += 30
	money := s.Money
	ev, err := s.stop()
	if err != nil {
		t.Fatal(err)
	}
	if s.Money != money || ev.Money != 0 || !strings.Contains(ev.Text, "service du jour reste à faire") {
		t.Fatalf("stopped early: money %d → %d, %q", money, s.Money, ev.Text)
	}
	if !s.wallet().Can(s.today(), game.FromWork) {
		t.Fatal("a shift stopped early counted as the day's shift")
	}

	if err := features.Default.Set(context.Background(), game.PremiersPasKey, false, nil); err != nil {
		t.Fatal(err)
	}
	old := newSim()
	shiftNow(t, &old, "maquis")
	old.GameMinutes += 30
	old.Activity.Applied = 0.2
	if _, err := old.stop(); err != nil {
		t.Fatal(err)
	}
	if old.wallet().Can(old.today(), game.FromWork) {
		t.Fatal("shut: the day's shift must stay done")
	}
}
