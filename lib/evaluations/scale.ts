// Escala de calificación de las evaluaciones (1 a 5). La usan el formulario
// del entrenador y la vista de la evaluación, para que digan lo mismo.
export const SCALE_MEANINGS: Record<number, string> = {
  1: 'No lo ha aprendido',
  2: 'En proceso de aprendizaje',
  3: 'Aprendido',
  4: 'Lo controla conscientemente',
  5: 'Lo maneja al 100%',
};

export const SCALE_VALUES = [1, 2, 3, 4, 5] as const;
