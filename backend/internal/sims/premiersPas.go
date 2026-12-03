package sims

import (
	"context"

	"github.com/jackc/pgx/v5"

	"github.com/myahse/babi-life/backend/internal/features"
	"github.com/myahse/babi-life/backend/internal/game"
)

// Des premiers pas plus clairs (the update « premiers-pas-clairs », game/premiersPas.go; web lib/premiersPas.ts).
// Closed, nothing here changes the game. Open:
//   - The BEPC and the bac promised by the « Souvenirs d'enfance » (« Le bac en poche », the BEPC) are really
//     in hand for work: retaken already as far as « examens-avant-travail » goes (Etudes.ReBEPC, ReBAC), the
//     Sim works at once. The Sims who picked them before get them on their next load, once (premiersTurn).
//   - A défi closed lets its action go on, played by itself (lifemode.go autoNow, as le mode vie does).
//   - A shift stopped before its end isn't the day's shift: unpaid, it can be started again (clock.go stop).
// Whatever the update, the steps of the admin's « Nouveaux joueurs » (admin/nouveaux.go): the BEPC passed
// (bepc_ok), the first hire (embauche), the first shift paid (premier_salaire), noted with the Sim saved.

// premiersOpen: the update is with the players (never in the tests that don't set the features up).
func premiersOpen(ctx context.Context) bool {
	return features.Default != nil && features.Default.BlocksKey(ctx, game.PremiersPasKey) == ""
}

// souvenirExam: an exam the « Souvenirs d'enfance » gave (applySouvenirs: the pass mark, no lycée), not one sat.
func souvenirExam(x *game.Exam) bool {
	return x != nil && x.School == "" && x.Note == game.PassNote
}

// premiersDiplomas: the BEPC and the bac of the souvenirs made the ones work asks for (idempotent). Whether one was given.
func (s *Sim) premiersDiplomas() bool {
	e := s.Life.Etudes
	if s.Souvenirs != "done" || e == nil {
		return false
	}
	given := false
	if e.ReBEPC == nil && souvenirExam(e.BEPC) {
		x := *e.BEPC
		e.ReBEPC = &x
		given = true
	}
	// (The bac only with its BEPC, as at the lycée.)
	if e.ReBAC == nil && e.ReBEPC != nil && souvenirExam(e.BAC) {
		x := *e.BAC
		e.ReBAC = &x
		given = true
	}
	return given
}

// premiersTurn, on every load of the Sim (mutateWith), the update open: the souvenirs' diplomas made good, said once.
func premiersTurn(ctx context.Context, s *Sim) []Event {
	if !premiersOpen(ctx) || !s.premiersDiplomas() {
		return nil
	}
	s.funnelStep("bepc_ok")
	return []Event{{Kind: "life", Text: "Les diplômes de ton enfance comptent maintenant pour travailler : plus besoin de les repasser au lycée.", GameTime: s.GameMinutes}}
}

// funnelStep: a step of the admin's « Nouveaux joueurs » reached, noted when the Sim is saved (funnelFlush).
func (s *Sim) funnelStep(step string) {
	for _, x := range s.funnel {
		if x == step {
			return
		}
	}
	s.funnel = append(s.funnel, step)
}

// funnelFlush: the steps reached, kept once per account (user_funnel).
func (s *Sim) funnelFlush(ctx context.Context, tx pgx.Tx, userID string) {
	for _, step := range s.funnel {
		_, _ = tx.Exec(ctx, `INSERT INTO user_funnel (user_id, step) VALUES ($1, $2) ON CONFLICT DO NOTHING`, userID, step)
	}
	s.funnel = nil
}
