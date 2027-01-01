import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorking, isBusy, busyBadge, hourglass, isStunned, pawnMark } from '../js/pawnwork.js';
import { PAWN_STRINGS } from '../js/pawnstrings.js';

test('песочные часы: пока лорд строит и ни секундой дольше', () => {
  assert.equal(isWorking({ works: 60 }, 1000, 1000), true);
  assert.equal(isWorking({ works: 60 }, 1000, 60999), true);
  assert.equal(isWorking({ works: 60 }, 1000, 61000), false, 'стройка закончилась, ответ сервера ещё прежний');
  for (const p of [null, {}, { works: null }]) assert.equal(isWorking(p, 0, 0), false, 'свободен или сервер без works');
});

test('песочные часы: перерисовка поля не сбивает оборот, подпись на трёх языках', () => {
  assert.match(hourglass(9500), /animation-delay:-1500ms/);
  for (const l of ['en', 'uk', 'ru']) assert.ok(PAWN_STRINGS[l]['pawn.works'] && PAWN_STRINGS[l]['pawn.stunned']);
});

test('песочные часы на портретах: стройка и дорога, свободный лорд без них', () => {
  assert.equal(isBusy({ works: null, walk: { sec: 3 } }, 0, 0), true);
  assert.equal(isBusy({ works: 60 }, 0, 0), true);
  assert.equal(isBusy({ works: null, walk: null }, 0, 0), false);
  assert.match(busyBadge({ walk: {} }, 0), /pawn-badge/);
  assert.equal(busyBadge({}, 0), '');
});

test('звёздочки: только пока сервер говорит об оглушении, и важнее часов', () => {
  assert.equal(isStunned({ stun: 5 }, 0, 4999), true);
  assert.equal(isStunned({ stun: 5 }, 0, 5000), false);
  assert.equal(isStunned({ works: 60 }, 0, 0), false);
  const now = performance.now();
  assert.equal(pawnMark({ stun: 60, works: 60 }, now).label, 'pawn.stunned');
  assert.equal(pawnMark({ works: 60 }, now).label, 'pawn.works');
  assert.equal(pawnMark({ works: null }, now), null);
});
