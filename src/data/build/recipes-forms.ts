// /build — Forms & Inputs.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const FORMS_RECIPES: BuildRecipe[] = [
  {
    slug: "multi-step-form",
    title: "A multi-step form",
    category: "forms",
    summary:
      "One form, several screens: keep the values, validate per step, and never let a refresh wipe the answers.",
    minutes: 22,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "steps",
        "All fields in one form, steps as sections",
        "Do not use three forms — a single `<form>` with `<fieldset>`s keeps autofill, validation and one submit working, and the values survive going back.",
        html(`<form id="wizard">
  <fieldset data-step="1">
    <legend>Account</legend>
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email" required />
  </fieldset>
  <fieldset data-step="2" hidden>
    <legend>Profile</legend>
    <label for="name">Name</label>
    <input id="name" name="name" autocomplete="name" required />
  </fieldset>
  <fieldset data-step="3" hidden>
    <legend>Confirm</legend>
    <p id="summary"></p>
  </fieldset>

  <button type="button" data-nav="back">Back</button>
  <button type="button" data-nav="next">Next</button>
  <button type="submit" hidden>Create account</button>
</form>`)
      ),
      step(
        "validate",
        "Validate the step you are leaving",
        "The native `checkValidity()` covers the fields currently shown; hidden ones are skipped, which is exactly right for a wizard.",
        js(`const form = document.getElementById('wizard');
const fieldsets = [...form.querySelectorAll('fieldset')];
let step = 1;

function show(n) {
  step = Math.min(fieldsets.length, Math.max(1, n));
  for (const fs of fieldsets) fs.hidden = Number(fs.dataset.step) !== step;
  form.querySelector('[data-nav="back"]').disabled = step === 1;
  form.querySelector('[data-nav="next"]').hidden = step === fieldsets.length;
  form.querySelector('[type="submit"]').hidden = step !== fieldsets.length;
  if (step === fieldsets.length) renderSummary();
}

form.querySelector('[data-nav="next"]').addEventListener('click', () => {
  const current = fieldsets[step - 1];
  if (!current.checkValidity()) {          // shows the browser's own messages
    current.querySelector(':invalid')?.focus();
    return;
  }
  show(step + 1);
});`)
      ),
      step(
        "persist",
        "Survive a refresh",
        "Save on `input`, restore on load. Passwords never go to storage; everything else is worth keeping for a long form.",
        js(`const KEY = 'wizard-draft';
const skip = new Set(['password']);

form.addEventListener('input', (e) => {
  if (skip.has(e.target.name)) return;
  const data = Object.fromEntries(new FormData(form));
  sessionStorage.setItem(KEY, JSON.stringify(data));
});

const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
for (const [name, value] of Object.entries(saved)) {
  if (form.elements[name]) form.elements[name].value = value;
}`)+
          "\n\n**Check:** fill step 1, go forward, back, forward — values are intact. Refresh mid-form: still there. Submit: one request with every field in it."
      ),
    ],
  },
  {
    slug: "password-strength",
    title: "A password strength meter",
    category: "forms",
    summary:
      "Score length and variety, show what is missing, and say plainly that strength is not a substitute for a breach list.",
    minutes: 14,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "score",
        "Score what actually helps",
        "Length dominates, character classes help a little. Do not punish spaces, and do not reject long passphrases.",
        js(`function score(value) {
  if (!value) return { score: 0, label: 'Empty', hints: ['Use at least 12 characters'] };
  let points = 0;
  if (value.length >= 8) points += 1;
  if (value.length >= 12) points += 1;
  if (value.length >= 16) points += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
  if (/\\d/.test(value)) points += 1;
  if (/[^\\w\\s]/.test(value)) points += 1;

  const hints = [];
  if (value.length < 12) hints.push('12+ characters is the single biggest win');
  if (!/[^\\w\\s]/.test(value)) hints.push('A symbol adds a little');
  if (/^\\d+$/.test(value)) hints.push('Digits only are easy to guess');

  const label = points <= 2 ? 'Weak' : points <= 4 ? 'Okay' : 'Strong';
  return { score: points, label, hints };
}`)
      ),
      step(
        "render",
        "Show the meter and the hint, not a colour alone",
        "A red/green bar means nothing to a colour-blind user: include the word and keep the meter decorative (`aria-hidden`), with a live region for the label.",
        html(`<label for="pw">Password</label>
<input id="pw" type="password" autocomplete="new-password" aria-describedby="pw-help" />
<div class="meter" aria-hidden="true"><span></span></div>
<p id="pw-help" aria-live="polite">Use at least 12 characters</p>`)+
          "\n\n**Check:** `correct horse battery staple` scores strong (length wins); `12345678` scores weak with the \"digits only\" hint. The meter never blocks submit — server-side policy does that."
      ),
    ],
  },
  {
    slug: "custom-checkbox-radio",
    title: "A custom checkbox / radio",
    category: "forms",
    summary:
      "Style the native control with `appearance: none`, keep the semantics, and keep the focus ring — the version that does not break keyboard users.",
    minutes: 12,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "css",
        "Hide nothing; restyle the real input",
        "`appearance: none` removes the platform drawing while keeping the element, its keyboard behaviour, its form value and its accessibility.",
        css(`input[type="checkbox"], input[type="radio"] {
  appearance: none;
  width: 20px; height: 20px;
  border: 1px solid #a1a1aa;
  border-radius: 5px;
  display: inline-grid; place-content: center;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}

input[type="radio"] { border-radius: 50%; }

input[type="checkbox"]::before {
  content: "";
  width: 11px; height: 11px;
  transform: scale(0);
  transition: transform 120ms ease;
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
  background: white;
}

input[type="checkbox"]:checked { background: #2563eb; border-color: #2563eb; }
input[type="checkbox"]:checked::before { transform: scale(1); }

input[type="radio"]:checked { border-color: #2563eb;
  background: radial-gradient(circle, #2563eb 0 5px, transparent 6px); }

input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }`)
      ),
      step(
        "labels",
        "Label wraps or points at the input",
        "Either wrap the input in the label (the whole row becomes clickable) or use `for`/`id`. A div with a click handler is not a checkbox.",
        html(`<label class="row"><input type="checkbox" name="terms" required /> I accept the terms</label>

<fieldset>
  <legend>Plan</legend>
  <label class="row"><input type="radio" name="plan" value="free" checked /> Free</label>
  <label class="row"><input type="radio" name="plan" value="pro" /> Pro</label>
</fieldset>`)+
          "\n\n**Check:** Space toggles, arrow keys move between radios, the ring is visible (and `:focus-visible`, so a mouse click does not leave one), and `:checked` survives a page reload with `checked` in the markup."
      ),
    ],
  },
  {
    slug: "file-upload-preview",
    title: "A file upload with preview",
    category: "forms",
    summary:
      "One input, a preview for images, drag-and-drop on top, and the size/type guards a real uploader needs.",
    minutes: 20,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "input",
        "The native input is the upload",
        "Style the label, keep the input — it is the only thing that opens the file picker on every platform and works with a keyboard.",
        html(`<label class="drop" for="file">
  <input id="file" type="file" accept="image/*" multiple class="sr-only" />
  <strong>Choose images</strong> or drag them here
</label>
<ul id="previews" class="previews"></ul>`)+
          "\n" +
          css(`.drop { display: grid; place-items: center; gap: 6px; padding: 32px;
  border: 2px dashed #d4d4d8; border-radius: 14px; cursor: pointer; }
.drop:focus-within { border-color: #2563eb; }
.previews { display: flex; flex-wrap: wrap; gap: 12px; padding: 0; list-style: none; }
.previews img { width: 120px; height: 120px; object-fit: cover; border-radius: 10px; }`)
      ),
      step(
        "preview",
        "Object URLs, and the leak nobody remembers",
        "`URL.createObjectURL` holds the file in memory until you revoke it. Create on select, revoke when the item is removed or replaced.",
        js(`const input = document.getElementById('file');
const list = document.getElementById('previews');
let urls = [];

function addFiles(files) {
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    if (file.size > 5 * 1024 * 1024) { alert(file.name + ' is larger than 5 MB'); continue; }

    const url = URL.createObjectURL(file);
    urls.push(url);

    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = url;
    img.alt = file.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.addEventListener('click', () => {
      URL.revokeObjectURL(url);
      urls = urls.filter((u) => u !== url);
      li.remove();
    });
    li.append(img, remove);
    list.append(li);
  }
}

input.addEventListener('change', () => addFiles(input.files));
window.addEventListener('beforeunload', () => urls.forEach(URL.revokeObjectURL));`)+
          "\n\n**Check:** drop a PDF — rejected with a message, not a broken image. Drop a 6 MB photo — refused with the reason. Remove a preview and check the memory (DevTools) does not keep growing."
      ),
    ],
  },
  {
    slug: "range-slider",
    title: "A range slider with a value display",
    category: "forms",
    summary:
      "A styled native range input, a live value label, and the `--p` custom-property trick for a filled track.",
    minutes: 12,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "track",
        "Fill the track with a custom property",
        "`input[type=range]` can be themed with `accent-color` (one line) or fully restyled with a gradient whose stop comes from a variable the JS updates.",
        css(`input[type="range"] {
  width: 100%;
  accent-color: #2563eb;            /* the one-line version */
}

/* the custom version: --p is the percentage as a number */
input[type="range"].filled {
  appearance: none;
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(to right, #2563eb calc(var(--p) * 1%), #e4e4e7 0);
}
input[type="range"].filled::-webkit-slider-thumb {
  appearance: none; width: 18px; height: 18px; border-radius: 50%;
  background: white; border: 2px solid #2563eb;
}
input[type="range"].filled::-moz-range-thumb {
  width: 18px; height: 18px; border-radius: 50%; background: white; border: 2px solid #2563eb;
}`)
      ),
      step(
        "value",
        "Update on input, announce sparingly",
        "`input` fires continuously while dragging — update the label every time, but do not put `aria-live` on it, or a screen reader reads a stream of numbers.",
        js(`const range = document.getElementById('budget');
const output = document.getElementById('budget-value');

function sync() {
  const p = ((range.value - range.min) / (range.max - range.min)) * 100;
  range.style.setProperty('--p', String(p));
  output.value = '$' + Number(range.value).toLocaleString();
}

range.addEventListener('input', sync);
sync();`)+
          "\n\n**Check:** arrow keys change by one step and Home/End jump to the ends; the filled part matches the thumb; in Safari and Firefox the thumb looks the same size."
      ),
    ],
  },
  {
    slug: "date-picker",
    title: "A date picker (or the native input)",
    category: "forms",
    summary:
      "Why `<input type=\"date\">` is usually the right answer, how to bound it, and what to do when you need a real calendar.",
    minutes: 11,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "native",
        "Native first",
        "It gives a calendar on mobile, keyboard entry, locale formatting and validation for free. Style the surrounding field; do not rebuild the picker.",
        html(`<label for="checkin">Check-in</label>
<input id="checkin" type="date" name="checkin"
       min="2026-01-01" max="2026-12-31" required />`)+
          "\n\nA native date input's value is always `YYYY-MM-DD`, regardless of how it is displayed. That is what you send to the server."
      ),
      step(
        "bounds",
        "Derive the bounds, do not hard-code last year",
        "Set `min` from today and `max` from the other field, so the form cannot accept a checkout before check-in.",
        js(`const today = new Date().toISOString().slice(0, 10);
checkin.min = today;
checkin.value = today;

checkin.addEventListener('change', () => {
  checkout.min = checkin.value;                    // no earlier than check-in
  if (checkout.value && checkout.value < checkin.value) checkout.value = checkin.value;
});`)+
          "\n\n**Check:** the picker opens at today, past dates are greyed out, and choosing a later check-in pushes the checkout minimum."
      ),
      step(
        "custom",
        "When native is not enough",
        "A calendar with availability or ranges is a component, not an input. Use a library (a date library plus a grid), keep the text input as the accessible fallback, and always allow typing `YYYY-MM-DD`."
      ),
    ],
  },
  {
    slug: "star-rating",
    title: "A star rating component",
    category: "forms",
    summary:
      "Radio inputs styled as stars: keyboard support, a hover preview, and a value that clears properly.",
    minutes: 13,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "Radios in reverse order",
        "Five radios, each labelled. Reversing the row with `flex-direction: row-reverse` lets the `:checked ~ label` selector paint every star up to the chosen one.",
        html(`<fieldset class="rating">
  <legend>Rate this recipe</legend>
  <div class="stars">
    <input type="radio" id="s5" name="rating" value="5" /><label for="s5" title="5 stars">★</label>
    <input type="radio" id="s4" name="rating" value="4" /><label for="s4" title="4 stars">★</label>
    <input type="radio" id="s3" name="rating" value="3" /><label for="s3" title="3 stars">★</label>
    <input type="radio" id="s2" name="rating" value="2" /><label for="s2" title="2 stars">★</label>
    <input type="radio" id="s1" name="rating" value="1" /><label for="s1" title="1 star">★</label>
  </div>
</fieldset>`)
      ),
      step(
        "css",
        "Paint with siblings",
        "The input is visually hidden but still focusable; the label is the star. `input:checked ~ label` and `input:focus-visible ~ label` do the rest.",
        css(`.stars { display: inline-flex; flex-direction: row-reverse; gap: 4px; }
.stars input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.stars label { font-size: 1.75rem; line-height: 1; color: #d4d4d8; cursor: pointer; }

.stars input:checked ~ label,
.stars label:hover, .stars label:hover ~ label { color: #f59e0b; }

.stars input:focus-visible + label { outline: 2px solid #2563eb; outline-offset: 2px; border-radius: 4px; }`)+
          "\n\n**Check:** hover across the row fills leftward from the pointer; arrow keys change the rating; Tab reaches the group once; the value submits with the form."
      ),
    ],
  },
];
