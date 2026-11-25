import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeGuess,
  buildWordMask,
  hashWordWithSalt,
  generateDistanceOneHashes,
  evaluateGuess,
  getWordChoicesForRound,
} from '../src/components/games/drawGuessWords';

describe('Pinta y Dibuja - Lógica de palabras y evaluación', () => {
  beforeEach(() => {
    global.__kmrgTestEnv.reset();
  });

  it('normaliza acentos, mayúsculas y espacios de manera consistente', () => {
    assert.equal(normalizeGuess('  Árbol  '), 'arbol');
    assert.equal(normalizeGuess('Corazón'), 'corazon');
    assert.equal(normalizeGuess('Casa'), 'casa');
  });

  it('construye máscara oculta y revela índices descubiertos', () => {
    assert.equal(buildWordMask('SOL', []), '_ _ _');
    assert.equal(buildWordMask('SOL', [0, 2]), 'S _ L');
    assert.equal(buildWordMask('EL SOL', []), '_ _   _ _ _');
  });

  it('evalúa acierto exacto, casi (distancia 1) e incorrecto y valida hashes con salt', () => {
    assert.deepEqual(evaluateGuess('corazon', 'Corazón'), { isCorrect: true, isClose: false });
    assert.deepEqual(evaluateGuess('corazo', 'Corazón'), { isCorrect: false, isClose: true });
    assert.deepEqual(evaluateGuess('mesa', 'Corazón'), { isCorrect: false, isClose: false });

    const salt = 'round-1';
    const word = 'Corazón';
    const targetHash = hashWordWithSalt(word, salt);
    const dist1 = generateDistanceOneHashes(word, salt);

    assert.equal(hashWordWithSalt('corazon', salt), targetHash);
    assert.equal(dist1.includes(hashWordWithSalt('corazo', salt)), true);
    assert.equal(dist1.includes(hashWordWithSalt('mesa', salt)), false);
  });

  it('elige 3 opciones (fácil, media, difícil) sin repetir palabras usadas', async () => {
    const used = ['Gato', 'Perro', 'Pizza', 'Guitarra'];
    const choices = await getWordChoicesForRound(used);

    assert.equal(choices.easy.difficulty, 'facil');
    assert.equal(choices.medium.difficulty, 'media');
    assert.equal(choices.hard.difficulty, 'dificil');
    const pickedNorms = [choices.easy.word, choices.medium.word, choices.hard.word].map(normalizeGuess);
    for (const u of used.map(normalizeGuess)) {
      assert.equal(pickedNorms.includes(u), false);
    }
  });
});
