package sims

import (
	"errors"
	"fmt"
	"net/http"
	"slices"

	"github.com/jackc/pgx/v5"

	"github.com/myahse/babi-life/backend/internal/feats"
	"github.com/myahse/babi-life/backend/internal/features"
	"github.com/myahse/babi-life/backend/internal/game"
	"github.com/myahse/babi-life/backend/internal/httpx"
	"github.com/myahse/babi-life/backend/internal/world"
)

// work credits a finished shift and returns the promotion text, if any.
func (s *Sim) work(c game.Career, mood float64) string {
	gain := game.ShiftPerformance(mood, slices.Contains(s.Traits, "travailleur"))
	s.Performance += gain
	if s.CareerLevel >= len(c.Levels)-1 || s.Performance < game.NeededToPromote(s.CareerLevel) {
		return ""
	}
	// Le mode vie (vie.go): the next rung asks for the career's skill; held till it's there.
	if s.promotionHeld(c) != "" {
		return ""
	}
	// The studies (etudes.go): the next rung asks for a diploma; held till it's there (said the first time).
	if g, held := s.promotionGate(c); held {
		if s.Performance-gain < game.NeededToPromote(s.CareerLevel) {
			s.pending = append(s.pending, Event{Kind: "career", Text: fmt.Sprintf("Promotion en attente : pour devenir %s, il faut %s (appli Études).", c.Levels[g.Level].Title, g.Label), GameTime: s.GameMinutes})
		}
		return ""
	}
	s.CareerLevel++
	s.Performance = 0
	l := c.Levels[s.CareerLevel]
	s.feats = append(s.feats, [2]string{feats.Career, fmt.Sprintf("%s:%d", c.ID, s.CareerLevel)})
	return fmt.Sprintf("Promotion ! %s devient %s (%s par service).", s.FirstName, l.Title, game.FCFA(l.Pay))
}

// career joins a new career at the bottom of the ladder, or quits ("").
func (h *Handler) career(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Career string `json:"career"`
	}
	if err := httpx.Decode(r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "requête invalide")
		return
	}
	h.mutateTx(w, r, func(s *Sim, tx pgx.Tx) (game.Outcome, []Event, error) {
		if s.minor() && req.Career != "" {
			return game.Outcome{}, nil, errTooYoungToWork
		}
		if s.Record > 0 && slices.Contains(game.CleanRecordCareers, req.Career) {
			return game.Outcome{}, nil, errRecordCareers
		}
		if req.Career == s.Career {
			return game.Outcome{}, nil, errors.New("c'est déjà ton travail")
		}
		// « examens-avant-travail » (examens.go): no hire without the exams retaken.
		if err := s.workBlock(req.Career); err != nil {
			return game.Outcome{}, nil, err
		}
		// L'espace (espaceFormation.go): Astrélia's jobs behind « espace », the astronaut's after the selection.
		if err := s.espaceHire(req.Career); err != nil {
			return game.Outcome{}, nil, err
		}
		// L'agriculture (ferme.go): the careers of the land behind « agriculture ».
		if err := s.fermeHire(req.Career); err != nil {
			return game.Outcome{}, nil, err
		}
		// L'armée (armee.go): behind its update; joined at the rung the service or the EMPT opens.
		if req.Career == game.ArmeeCareer {
			if features.Default.BlocksKey(r.Context(), game.ArmeeKey) != "" {
				return game.Outcome{}, nil, errors.New("bientôt dans le jeu")
			}
			if err := needCNI(r.Context(), tx, s, errNeedCNIJob); err != nil {
				return game.Outcome{}, nil, err
			}
			text := s.armyJoin()
			return game.Outcome{Text: text}, []Event{{Kind: "career", Text: text, GameTime: s.GameMinutes}}, nil
		}
		// The jobs that ask for a clean record ask for the identity card too (the update « papiers »).
		if slices.Contains(game.CleanRecordCareers, req.Career) {
			if err := needCNI(r.Context(), tx, s, errNeedCNIJob); err != nil {
				return game.Outcome{}, nil, err
			}
		}
		// The contrat de travail (papiers.go).
		s.paperSync = true
		// The admin's « Nouveaux joueurs » (premiersPas.go): the first hire.
		if req.Career != "" {
			s.funnelStep("embauche")
		}
		var text string
		level := 0
		if req.Career == "" {
			text = "Tu as démissionné. Liberté… et plus de salaire."
		} else {
			c, ok := game.FindCareer(req.Career)
			if !ok {
				return game.Outcome{}, nil, errors.New("métier inconnu")
			}
			// A diploma starts the career higher (etudes.go).
			level = min(s.careerStart(c.ID), len(c.Levels)-1)
			// L'héritage (heritage.go): a family of renown, the heir's first job a rung up.
			if f := s.Life.Famille; s.heritageOn && f != nil && f.FirstJob {
				level, f.FirstJob = min(max(level, 1), len(c.Levels)-1), false
			}
			text = fmt.Sprintf("Embauché·e en %s comme %s !", game.LowerFirst(c.Label), c.Levels[level].Title)
			if level > 0 {
				text += " Ton diplôme te fait commencer plus haut."
			}
		}
		s.Career, s.CareerLevel, s.Performance = req.Career, level, 0
		text += s.espaceJoined()
		out := game.Outcome{Text: text}
		return out, []Event{{Kind: "career", Text: text, GameTime: s.GameMinutes}}, nil
	})
}

// move rents a new home in the commune where the Sim is right now.
func (h *Handler) move(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Housing string `json:"housing"`
		// Where to (any commune of any town, found on the phone); where the Sim is when not given.
		City    string `json:"city"`
		Commune string `json:"commune"`
	}
	if err := httpx.Decode(r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "requête invalide")
		return
	}
	h.mutate(w, r, func(s *Sim) (game.Outcome, []Event, error) {
		cityID, communeID, err := lotsWhere(s, req.City, req.Commune)
		if err != nil {
			return game.Outcome{}, nil, err
		}
		if s.Activity != nil {
			return game.Outcome{}, nil, game.ErrBusy
		}
		to, ok := game.FindHousing(req.Housing)
		if !ok {
			return game.Outcome{}, nil, errors.New("logement inconnu")
		}
		if to.ID == s.Housing && cityID == s.HomeCity && communeID == s.HomeCommune {
			return game.Outcome{}, nil, errors.New("tu habites déjà ici")
		}
		if s.RentArrears > 0 {
			return game.Outcome{}, nil, fmt.Errorf("règle d'abord tes %s d'arriérés de loyer", game.FCFA(s.RentArrears))
		}
		if s.Money < to.Deposit() {
			return game.Outcome{}, nil, game.ErrNotEnoughMoney
		}
		_, cm, _ := world.FindCommune(cityID, communeID)

		before := s.GameMinutes
		s.Money -= to.Deposit()
		s.Needs = s.Needs.Add(game.Needs{Energy: -20})
		s.Housing, s.HomeCity, s.HomeCommune = to.ID, cityID, communeID
		// The contrat de bail (papiers.go).
		s.paperSync = true

		text := fmt.Sprintf("Déménagement : %s %s ! Caution de %d semaines payée.", game.LowerFirst(to.Label), inCommune(cm.Name), game.DepositWeeks)
		out := game.Outcome{Text: text, Money: -to.Deposit()}
		return out, []Event{{Kind: "bill", Text: text, Money: -to.Deposit(), GameTime: before}}, nil
	})
}

// repay pays back the microcredit early, or settles rent arrears.
func (h *Handler) repay(w http.ResponseWriter, r *http.Request) {
	var req struct {
		What   string `json:"what"` // "loan" | "rent"
		Amount int    `json:"amount"`
	}
	if err := httpx.Decode(r, &req); err != nil {
		httpx.Error(w, http.StatusBadRequest, "requête invalide")
		return
	}
	h.mutate(w, r, func(s *Sim) (game.Outcome, []Event, error) {
		owed := &s.Loan
		label := "microcrédit"
		if req.What == "rent" {
			owed, label = &s.RentArrears, "loyer en retard"
		}
		amount := min(req.Amount, *owed)
		switch {
		case *owed == 0:
			return game.Outcome{}, nil, errors.New("tu ne dois rien")
		case amount <= 0:
			return game.Outcome{}, nil, errors.New("montant invalide")
		case s.Money < amount:
			return game.Outcome{}, nil, game.ErrNotEnoughMoney
		}
		s.Money -= amount
		*owed -= amount
		text := fmt.Sprintf("Remboursement (%s) via Waye. Reste %s.", label, game.FCFA(*owed))
		out := game.Outcome{Text: text, Money: -amount}
		return out, []Event{{Kind: "bill", Text: text, Money: -amount, GameTime: s.GameMinutes}}, nil
	})
}
