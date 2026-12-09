import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  PRESET_FEELINGS,
  getFeelingLabel,
  resolveFeelingType,
} from '../src/components/MoodMascot';
import { CANVAS_COLORS } from '../src/components/games/DrawGuessCanvas';
import { isLightHexColor } from '../src/components/games/ColorSpectrumPickerModal';

describe('Emociones (MoodMascot) y Paleta de Colores', () => {
  it('resuelve todas las emociones con etiquetas de género correctas', () => {
    assert.equal(getFeelingLabel('enamorado', 'Karla'), 'Enamorada');
    assert.equal(getFeelingLabel('enamorado', 'Javier'), 'Enamorado');
    assert.equal(getFeelingLabel('mimitos', 'Karla'), 'Consentida');
    assert.equal(getFeelingLabel('mimitos', 'Javier'), 'Consentido');
    assert.equal(resolveFeelingType('SUENO'), 'sueno');
    assert.equal(resolveFeelingType(undefined, '🥺', ''), 'triste');
    assert.equal(resolveFeelingType('', '', 'tengo mucho antojo de pizza'), 'antojo');
  });

  it('todas las emociones tienen ícono vectorial definido sin faltar campos', () => {
    assert.ok(PRESET_FEELINGS.length >= 30, `Se esperaban >= 30 emociones, hay ${PRESET_FEELINGS.length}`);
    for (const f of PRESET_FEELINGS) {
      assert.ok(f.icon && f.icon.length > 0, `Falta icono en ${f.id}`);
      assert.ok(f.auraColor.startsWith('#'), `Color inválido en ${f.id}`);
      assert.ok(f.description.length > 0);
    }
  });

  it('Pinta y Dibuja ofrece paleta extendida y detecta correctamente colores claros', () => {
    assert.ok(CANVAS_COLORS.length >= 30, `Se esperaban >= 30 colores, hay ${CANVAS_COLORS.length}`);
    assert.equal(isLightHexColor('#ffffff'), true);
    assert.equal(isLightHexColor('#fef08a'), true);
    assert.equal(isLightHexColor('#0f172a'), false);
    assert.equal(isLightHexColor('#ef4444'), false);
  });
});
