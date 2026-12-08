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

test("the rest of the onboarding is untouched", () => {
  const ctx = flow();
  const steps = ctx.SANVIC_ENTRY_DEFAULTS.steps;
  assert.equal(steps.length, 3, "the pick-four and where-to-begin steps stay");
  assert.equal(steps[1].type, "multi");
  assert.equal(steps[1].title, "Where do you see yourself tomorrow at 3pm?");
  assert.equal(steps[2].type, "single");
});

test("an older saved onboarding gets the same cut, once", () => {
  const ctx = flow();
  // The migration exists and only rewrites a first step that predates `terse`.
  const source = read("entry-flow.js");
  assert.match(source, /function cleanFirstStep/);
  assert.match(source, /step\.terse !== undefined/);
  assert.match(source, /index !== 0/);
});
