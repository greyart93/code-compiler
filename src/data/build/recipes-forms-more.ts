// /build — Forms & Inputs, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const FORMS_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "phone-input",
    title: "A phone input with formatting",
    category: "forms",
    summary:
      "Format as the user types without fighting the caret, store digits only, and never reject an international number.",
    minutes: 16,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Format a digit string, keep the caret sane",
        html(`<label for="phone">Phone</label>
<input id="phone" type="tel" inputmode="tel" autocomplete="tel" name="phone" />
<input type="hidden" name="phoneDigits" id="digits" />`)+
          "\n" +
          js(`const phone = document.getElementById('phone');
const digits = document.getElementById('digits');

function format(value) {
  const d = value.replace(/\\D/g, '').slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return '(' + d.slice(0, 3) + ') ' + d.slice(3);
  return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
}

phone.addEventListener('input', () => {
  // Remember where the caret is by counting the digits to its left, reformat,
  // then put it back after the same number of digits. Counting characters
  // instead is what makes the caret jump when a bracket or dash appears.
  const caret = phone.selectionStart ?? phone.value.length;
  const digitsBefore = phone.value.slice(0, caret).replace(/\\D/g, '').length;

  phone.value = format(phone.value);
  digits.value = phone.value.replace(/\\D/g, '');

  let seen = 0;
  let pos = 0;
  if (digitsBefore > 0) {
    for (let i = 0; i < phone.value.length; i += 1) {
      if (/\\d/.test(phone.value[i])) seen += 1;
      if (seen === digitsBefore) { pos = i + 1; break; }
    }
  }
  phone.setSelectionRange(pos, pos);
});`)
      ),
      step(
        "check",
        "Check it",
        "- Type in the middle: the caret stays right after the digit you typed, instead of jumping to the end.\n- Paste `+44 20 7946 0958`: the `+` survives in the visible field, digits still go to the hidden input.\n- Store E.164 (`+442079460958`), not the formatted string, and let the server validate; the input uses `type=\"tel\"` and `inputmode=\"tel\"`."
      ),
    ],
  },
  {
    slug: "credit-card-input",
    title: "A credit card input with formatting",
    category: "forms",
    summary:
      "Group digits by four, detect the brand from the prefix, and never store or log the number.",
    minutes: 18,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Groups of four, brand from prefix",
        js(`const BRANDS = [
  { name: 'Visa', test: /^4/, groups: [4, 4, 4, 4] },
  { name: 'Mastercard', test: /^5[1-5]/, groups: [4, 4, 4, 4] },
  { name: 'Amex', test: /^3[47]/, groups: [4, 6, 5] },
];

function brandOf(digits) {
  return BRANDS.find((b) => b.test.test(digits)) ?? null;
}

function group(digits, groups) {
  const out = [];
  let i = 0;
  for (const size of groups) { out.push(digits.slice(i, i + size)); i += size; }
  return out.filter(Boolean).join(' ');
}

card.addEventListener('input', () => {
  const digits = card.value.replace(/\\D/g, '').slice(0, 19);
  const brand = brandOf(digits);
  card.value = digits ? group(digits, brand?.groups ?? [4, 4, 4, 4]) : '';
  brandEl.textContent = brand?.name ?? '';
  validEl.textContent = digits.length >= 15 ? (luhn(digits) ? 'Looks valid' : 'Check the number') : '';
});

function luhn(digits) {
  let sum = 0;
  for (const [i, ch] of [...digits].reverse().entries()) {
    let n = Number(ch);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}`)
      ),
      step(
        "check",
        "Check it",
        "- Amex groups as 4-6-5, not 4-4-4-4; the brand label updates before the number is complete.\n- No space at the end after a full group (`filter(Boolean)`).\n- Never put the card number in `localStorage`, analytics or a console log; `autocomplete=\"cc-number\"` lets the browser fill it. Luhn is a typo check, not a validity check."
      ),
    ],
  },
  {
    slug: "upload-progress",
    title: "A file upload with a progress bar",
    category: "forms",
    summary:
      "`fetch` cannot report upload progress; `XMLHttpRequest` can. The version that shows a real percentage.",
    minutes: 18,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "XHR, because of progress events",
        js(`const input = document.getElementById('file');
const bar = document.getElementById('bar');
const status = document.getElementById('status');

input.addEventListener('change', () => {
  const file = input.files?.[0];
  if (!file) return;

  const body = new FormData();
  body.append('file', file);

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/upload');
  xhr.upload.addEventListener('progress', (e) => {
    if (!e.lengthComputable) return;
    bar.value = Math.round((e.loaded / e.total) * 100);
    status.textContent = bar.value + '%';
  });
  xhr.addEventListener('load', () => {
    status.textContent = xhr.status < 300 ? 'Uploaded' : 'Failed — try again';
  });
  xhr.addEventListener('error', () => { status.textContent = 'Network error'; });
  xhr.send(body);
});`)
      ),
      step(
        "check",
        "Check it",
        "`fetch` exposes download progress only — upload progress needs XHR (or a stream in newer browsers). Use `<progress value max=\"100\">` for semantics. Cancel means `xhr.abort()` and a visible \"Cancelled\" state. Cap the size before uploading (`file.size`) so a 2 GB video fails instantly instead of at 99%."
      ),
    ],
  },
  {
    slug: "conditional-fields",
    title: "A form with conditional fields",
    category: "forms",
    summary:
      "Show only relevant fields, disable the hidden ones so they do not block submit, and keep the layout from jumping.",
    minutes: 14,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Hide + disable, together",
        html(`<label><input type="radio" name="delivery" value="pickup" checked /> Pickup</label>
<label><input type="radio" name="delivery" value="shipping" /> Shipping</label>

<fieldset id="address" hidden disabled>
  <legend>Shipping address</legend>
  <input name="street" required autocomplete="street-address" />
</fieldset>`)+
          "\n" +
          js(`const form = document.getElementById('order');
const address = document.getElementById('address');

form.addEventListener('change', (e) => {
  if (e.target.name !== 'delivery') return;
  const shipping = e.target.value === 'shipping';
  address.hidden = !shipping;
  address.disabled = !shipping;      // disabled fields are skipped by validation AND not submitted
});`)+
          "\n\n`hidden` alone leaves the required inputs in the form: the visitor gets \"Please fill out this field\" pointing at something invisible. `disabled` fixes both problems."
      ),
      step(
        "check",
        "Check it",
        "- Choose shipping, submit empty: the browser points at the street input, which is visible.\n- Switch back to pickup and submit: it succeeds, and no address is sent.\n- Wrap the conditional block in a fixed-height container if the jump is jarring — do not animate `height: auto`."
      ),
    ],
  },
  {
    slug: "survey-form",
    title: "A survey with radio and checkbox groups",
    category: "forms",
    summary:
      "Fieldsets with legends, a required single-choice group, and results you can actually tabulate.",
    minutes: 16,
    stack: ["HTML"],
    steps: [
      step(
        "build",
        "Groups need legends",
        html(`<form>
  <fieldset>
    <legend>How often do you use the playground?</legend>
    <label><input type="radio" name="frequency" value="daily" required /> Daily</label>
    <label><input type="radio" name="frequency" value="weekly" /> Weekly</label>
    <label><input type="radio" name="frequency" value="never" /> Never</label>
  </fieldset>

  <fieldset>
    <legend>Which languages? (select all that apply)</legend>
    <label><input type="checkbox" name="langs" value="ts" /> TypeScript</label>
    <label><input type="checkbox" name="langs" value="py" /> Python</label>
    <label><input type="checkbox" name="langs" value="go" /> Go</label>
  </fieldset>

  <button type="submit">Send</button>
</form>`)+
          "\n\n`required` on one radio in a group makes the whole group required — that is the only way the browser can enforce a choice. Checkbox groups have no such rule: validate \"at least one\" in JS if it matters."
      ),
      step(
        "check",
        "Check it",
        "- Tab moves into the radio group once and arrows change the selection; checkboxes are each a tab stop.\n- Names are the same within a group (`frequency`), or you get two independent groups by accident.\n- Labels wrap the input, so the whole row is clickable and the text is associated."
      ),
    ],
  },
  {
    slug: "login-form",
    title: "A login form with show/hide password",
    category: "forms",
    summary:
      "The eye toggle done right: a real button, `aria-pressed`, caret preserved, and no autocomplete sabotage.",
    minutes: 12,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Toggle the type, keep the value",
        html(`<label for="password">Password</label>
<div class="with-action">
  <input id="password" type="password" autocomplete="current-password" required />
  <button type="button" id="reveal" aria-pressed="false" aria-label="Show password">Show</button>
</div>`)+
          "\n" +
          js(`const pw = document.getElementById('password');
const reveal = document.getElementById('reveal');

reveal.addEventListener('click', () => {
  const showing = pw.type === 'text';
  const start = pw.selectionStart;
  const end = pw.selectionEnd;
  pw.type = showing ? 'password' : 'text';
  pw.setSelectionRange(start, end);          // some browsers move the caret
  reveal.setAttribute('aria-pressed', String(!showing));
  reveal.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  reveal.textContent = showing ? 'Show' : 'Hide';
});`)
      ),
      step(
        "check",
        "Check it",
        "- `autocomplete=\"current-password\"` (and `new-password` on signup) is what makes password managers work; do not remove it to \"prevent autofill\".\n- The toggle is `type=\"button\"` — inside a form, a bare `<button>` submits it.\n- `aria-pressed` plus a changing label means the state is announced once, not twice."
      ),
    ],
  },
  {
    slug: "signup-form",
    title: "A signup form with password confirmation",
    category: "forms",
    summary:
      "Confirm without fighting paste, validate on blur rather than per keystroke, and never block a password manager.",
    minutes: 15,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Compare on input, report on blur",
        js(`const form = document.getElementById('signup');
const pw = form.elements.password;
const confirm = form.elements.confirm;
const error = document.getElementById('confirm-error');

function check(show) {
  const match = confirm.value === '' || confirm.value === pw.value;
  if (show) {
    confirm.setAttribute('aria-invalid', String(!match));
    error.textContent = match ? '' : 'Passwords do not match';
  }
  return match;
}

confirm.addEventListener('input', () => check(true));
confirm.addEventListener('blur', () => check(true));

form.addEventListener('submit', (e) => {
  if (!check(true)) {
    e.preventDefault();
    confirm.focus();
  }
});`)+
          "\n\nClear the message as soon as they match — a stale \"do not match\" next to two identical fields is worse than no message. Allow paste in both fields: blocking it breaks every password manager."
      ),
      step(
        "check",
        "Check it",
        "- Type in the first field after filling the second: the message updates (the `input` listener is on the confirm field, so also call `check()` from `pw`).\n- The error is text, not a red border, and `aria-describedby` points at it.\n- Say the minimum length up front instead of failing after submit."
      ),
    ],
  },
  {
    slug: "contact-form",
    title: "A contact form with a success message",
    category: "forms",
    summary:
      "Submit without a full page reload, keep focus sensible, and make the success state impossible to miss.",
    minutes: 16,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Fetch, then swap the form for a confirmation",
        js(`form.addEventListener('submit', async (e) => {
  e.preventDefault();
  button.disabled = true;
  button.textContent = 'Sending…';
  errorEl.textContent = '';

  try {
    const res = await fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(String(res.status));

    const done = document.createElement('div');
    done.setAttribute('role', 'status');
    done.tabIndex = -1;
    done.innerHTML = '<h2>Message sent</h2><p>We reply within two working days.</p>';
    form.replaceWith(done);
    done.focus();                       // announce it, and move the reader there
    clearDraft();
  } catch {
    errorEl.textContent = 'Could not send. Your text is still here — try again.';
    button.disabled = false;
    button.textContent = 'Send';
  }
});`)
      ),
      step(
        "check",
        "Check it",
        "- The form is not cleared on failure: the message the visitor typed is the most expensive thing on the page.\n- Focus moves to the confirmation (`tabIndex = -1`, then `.focus()`), so a screen reader reads it.\n- A draft in `sessionStorage` survives an accidental reload; the server still validates and still rate-limits."
      ),
    ],
  },
];
