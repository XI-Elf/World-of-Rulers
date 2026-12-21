import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, SECTIONS, sectionFromPath } from '../js/encsections.js';
import { DICT, LANGS } from '../js/i18n.js';

test('энциклопедия: разделы без хронологии', () => {
  assert.deepEqual(SECTIONS, ['organizations', 'units', 'buildings', 'resources', 'geology', 'cults', 'skills', 'actions']);
  assert.ok(!ALL.some((k) => /chron/.test(k)));
});

test('энциклопедия: подписи на всех языках', () => {
  for (const { code } of LANGS) {
    for (const k of [...ALL, 'title', 'pageTitle', 'sections', 'back', 'toMap', 'empty']) assert.ok(DICT[code][`enc.${k}`], `${code} enc.${k}`);
  }
});

test('энциклопедия: раздел из адреса', () => {
  assert.equal(sectionFromPath('/encyclopedia'), null);
  assert.equal(sectionFromPath('/encyclopedia/units'), 'units');
  assert.equal(sectionFromPath('/encyclopedia/units/'), 'units');
  assert.equal(sectionFromPath('/encyclopedia/chronology'), null);
  assert.equal(sectionFromPath('/encyclopedia/units/x'), null);
});
