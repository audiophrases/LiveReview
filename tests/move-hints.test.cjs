'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const constants = app.slice(app.indexOf('const BEST_REVIEW_MODES ='), app.indexOf('const SWEEP_DEPTH ='));
const optionFns = app.slice(app.indexOf('function normalizeHintMode('), app.indexOf('function saveOpts('));
const reviewFns = app.slice(app.indexOf('function bestReviewActive('), app.indexOf('function bestReviewPosition('));

function makeHarness(opts = {}, playerColor = 'white') {
  const context = vm.createContext({
    study: null,
    state: {
      game: { info: { playerColor } },
      opts: { arrow: 'on', alts: 'on', lines: true, bestReview: 'Disabled', ...opts },
    },
  });
  vm.runInContext(`${constants}
${optionFns}
${reviewFns}`, context);
  return context;
}

test('turning After ON switches active Best and 2nd/3rd hints to opponent-only instead of off', () => {
  const ctx = makeHarness({ arrow: 'on', alts: 'off', bestReview: 'Disabled' });
  ctx.setOption('bestReview', 'My slips');
  assert.equal(ctx.state.opts.arrow, 'opponent');
  assert.equal(ctx.state.opts.alts, 'off');
  assert.equal(ctx.state.opts.lines, true);
});

test('Best and 2nd/3rd cycle on -> off -> opponent when After is disabled', () => {
  const ctx = makeHarness({ arrow: 'on', bestReview: 'Disabled' });
  ctx.setOption('arrow', ctx.nextHintMode('arrow'));
  assert.equal(ctx.state.opts.arrow, 'off');
  ctx.setOption('arrow', ctx.nextHintMode('arrow'));
  assert.equal(ctx.state.opts.arrow, 'opponent');
  ctx.setOption('arrow', ctx.nextHintMode('arrow'));
  assert.equal(ctx.state.opts.arrow, 'on');
});

test('Best and 2nd/3rd toggle between opponent and off while After is active', () => {
  const ctx = makeHarness({ arrow: 'off', bestReview: 'All my moves' });
  ctx.setOption('arrow', ctx.nextHintMode('arrow'));
  assert.equal(ctx.state.opts.arrow, 'opponent');
  assert.equal(ctx.state.opts.bestReview, 'All my moves');
  ctx.setOption('arrow', ctx.nextHintMode('arrow'));
  assert.equal(ctx.state.opts.arrow, 'off');
  assert.equal(ctx.state.opts.bestReview, 'All my moves');
});

test('opponent-only hints appear only on the opponent turn and clear once opponent moves', () => {
  const ctx = makeHarness({ arrow: 'opponent', bestReview: 'My blunders' }, 'white');
  const blackToMove = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
  const whiteToMove = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';

  assert.equal(ctx.isOpponentTurn(blackToMove), true);
  assert.equal(ctx.hintVisible('opponent', true, true), true);
  assert.equal(ctx.isOpponentTurn(whiteToMove), false);
  assert.equal(ctx.hintVisible('opponent', true, false), false);
});

test('legacy boolean saved values normalize to on/off', () => {
  const ctx = makeHarness();
  assert.equal(ctx.normalizeHintMode(true), 'on');
  assert.equal(ctx.normalizeHintMode(false), 'off');
  assert.equal(ctx.normalizeHintMode('opponent'), 'opponent');
  assert.equal(ctx.normalizeHintMode('invalid', 'off'), 'off');
});
