const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { read } = require("./support/client.cjs");

// The flows are browser code, so they are loaded in a bare context that only
// answers the two questions they ask at load: is the document ready, and where
// do I attach the load listener. Nothing renders, so nothing needs a DOM.
function flow() {
  const source = read("entry-flow.js");
  const context = {
    document: { readyState: "loading" },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    location: { search: "" },
    addEventListener: () => {},
    setTimeout: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context;
}

test("the first screen is one welcome line and two choices", () => {
  const ctx = flow();
  const identity = ctx.SANVIC_ENTRY_DEFAULTS.steps[0];

  assert.equal(identity.type, "identity");
  assert.equal(identity.terse, true, "the partners' cut, not the long version");
  assert.equal(identity.title, "Welcome to San Vicente");
  // Everything the partners circled must be gone from the shipped step.
  assert.equal(identity.subtitle, undefined, "no subtitle");
  assert.equal(identity.note, undefined, "no name-field fine print");
  assert.equal(identity.eyebrow, undefined, "no small kicker above the headline");
  assert.equal(identity.options.length, 2, "two choices, nothing else");
  assert.equal(identity.options.map((o) => o.label).join(" · "), "Traveler · Local");
  assert.equal(
    identity.options.every((o) => !o.note),
    true,
    "no descriptions under the choices",
  );
  // The choice still carries its meaning and its destination.
  assert.equal(identity.options.map((o) => o.value).join(","), "visitor,local");
  assert.equal(
    identity.options.every((o) => o.nextAction === "discover:all"),
    true,
  );
});

test("the questionnaire is back: welcome screen, then pick exactly four", () => {
  const ctx = flow();
  const steps = ctx.SANVIC_ENTRY_DEFAULTS.steps;
  assert.equal(steps[0].id, "identity");
  const legacy = ctx.sanvicCleanEntrySteps([
    { id: "identity", type: "identity", title: "Welcome to San Vicente", options: [] },
    { id: "feels", type: "multi", title: "Where do you see yourself tomorrow at 3pm?", options: [] },
    { id: "begin", type: "single", title: "Where should we begin?", options: [] },
  ]);
  assert.equal(
    legacy.map((s) => s.id).join(","),
    "identity,feels",
    "the pick-four step ships and the where-to-begin step stays retired",
  );
  const source = read("entry-flow.js");
  assert.match(source, /const MULTI_REQUIRED = 4/, "exactly four answers");
});

test("a saved three-step flow keeps the pick-four and drops where-to-begin", () => {
  const ctx = flow();
  const legacy = [
    {
      id: "identity",
      type: "identity",
      title: "Are you visiting?",
      options: [
        { id: "visitor", label: "I'm visiting", value: "visitor", nextAction: "discover:beaches" },
      ],
    },
    {
      id: "feels",
      type: "multi",
      title: "Where do you see yourself tomorrow at 3pm?",
      options: [],
    },
    { id: "begin", type: "single", title: "Where should we begin?", options: [] },
  ];
  const cleaned = ctx.sanvicCleanEntrySteps(legacy);
  assert.equal(cleaned.map((s) => s.id).join(","), "identity,feels");
  assert.equal(cleaned[0].terse, true, "the first screen keeps the partners' cut");
  assert.equal(cleaned[0].title, "Welcome to San Vicente");
  // A step the partners add later has its own id and is left alone.
  const kept = ctx.sanvicCleanEntrySteps([
    legacy[0],
    { id: "step4", type: "single", title: "Anything else?", options: [] },
  ]);
  assert.equal(kept.length, 2);
  assert.equal(kept[1].title, "Anything else?");
});

test("an older saved onboarding gets the same cut, once", () => {
  const ctx = flow();
  // The migration exists and only rewrites a first step that predates `terse`.
  const source = read("entry-flow.js");
  assert.match(source, /function cleanFirstStep/);
  assert.match(source, /step\.terse !== undefined/);
  assert.match(source, /RETIRED_STEPS/);
  assert.match(source, /index !== 0/);
});

test("the onboarding card scrolls on a small phone", () => {
  const src = read("entry-flow.js");
  // `100dvh` alone left older phones with no height limit at all, so the card
  // grew past the screen, was centred off the top, and could not scroll.
  assert.match(src, /max-height:calc\(100vh - 24px\)/, "a vh fallback ships first");
  assert.match(src, /max-height:calc\(100dvh - 24px\)/, "and dvh wins where it is understood");
  assert.match(src, /align-items:flex-start/, "the card starts at the top, not centred off-screen");
  assert.match(src, /overflow-y:auto/, "the card is the scroll container");
  assert.match(src, /-webkit-overflow-scrolling:touch/);
  assert.match(src, /safe-area-inset-bottom/, "the last row clears the home bar");
});
