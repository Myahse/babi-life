// The exams (backend game.IsExam) and the written concours: played straight to their questions with the
// update « premiers-pas-clairs » (Action.tsx), never left to play by themselves (an exam not sat isn't passed).
export const isExamId = (id?: string) => !!id && (id === 'examen-bepc' || id.startsWith('bac-serie-') || id === 'partiel' || id.endsWith('concours-ecrit'))
