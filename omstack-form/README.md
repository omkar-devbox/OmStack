# OmStack — Om Form Engine (`omstack-form`)

Part of **OmStack**. A zero-third-party-runtime-dependency, high-performance, schema-driven React Form Library.

## Project map

| Location | Where to make changes |
| --- | --- |
| `src/index.ts` and `src/types.ts` | Public imports and shared TypeScript types |
| `src/core/` | Form store, provider and React hooks |
| `src/fields/` | Inputs grouped by function. Start with `TextInput.tsx`, `NumberInput.tsx` or `ChoiceInput.tsx`. The advanced component registry is in `src/form/FormField.tsx`. |
| `src/form/` | JSON mapping in `formMapper.ts`, dependencies in `formRules.ts`, drafts and undo in `formRecovery.tsx`, builder and renderers |
| `src/fields/select/` and `src/fields/calendar/` | Picker components and their engines |
| `src/validation/validators.ts` | Built-in rules, Indian identifiers and custom validator registration |
| `src/styles/` and `src/utils/` | CSS, theme tokens, icons, permissions and object paths |
| `schemas/omstack-form.schema.json` | Portable field arrays and the single-input definition under `$defs.textInput` |

Use the root entry for a mixed form or keep existing package subpath imports.

```tsx
import { TextInput, CurrencyInput, Select, DatePicker, DynamicForm, FormBuilder, registerValidator } from "omstack-form";
import "omstack-form/styles/omstack-form.css";
```

For dependent dropdowns, set `dependsOn` to the parent name. With
`optionsByParent`, the child starts disabled until the parent has a value
and clears when that value changes. Register named validators in application code.

```json
[
  {"name":"customer","type":"text","validation":{"required":true,"custom":"checkCustomer"}},
  {"name":"state","type":"select","options":["MH","GA"]},
  {"name":"city","type":"select","dependsOn":"state","optionsByParent":{"MH":["Pune","Mumbai"],"GA":["Panaji"]}}
]
```

## Key Characteristics

- **React peers** — Use React and React DOM 18 or later. Select uses React DOM portals.
- **Tree-Shakeable Subpath Exports**: Import only what you need (`omstack-form`, `omstack-form/core`, `omstack-form/fields`, `omstack-form/fields/advanced`, `omstack-form/select`, `omstack-form/calendar`, `omstack-form/validation`, `omstack-form/schema`).
- **Scoped CSS & Unstyled Mode**: Structural (`omstack-form/styles/structure.css`) and decorative (`omstack-form/styles/theme.css`) CSS with `--sf-*` custom properties, `light`/`dark`/`system` themes, per-instance `tokens`, and `unstyled` mode.
- **Enterprise Select Engine**: Native fixed & dynamic-height virtualization, 1-based page / offset / cursor pagination (default `pageSize: 50`), infinite scroll, debounced search (`300ms`), `AbortController` cancellation, bounded LRU cache, and `resolveValueById` hydration.
- **Single Date & Time Engine**: Native `Date` & `Intl.DateTimeFormat` supporting `date`, `range`, `multiple`, `time`, `time-range`, `datetime`, `month`, `year`, 12h/24h formats, disabled weekends, and `minDate`/`maxDate`.
- **Safe Dynamic JSON Forms**: Minimal JSON schema, auto-generated labels, flat/nested dot-paths, repeatable arrays, multi-step wizards, safe declarative `visibleWhen`/`requiredWhen`/`disabledWhen`/`computed` rules (no `eval`), cyclic dependency detection, schema diff/patch, and `submitChangedOnly`.

## Quick Start

```tsx
import "omstack-form/styles/omstack-form.css";
import { DynamicForm } from "omstack-form/schema";

const schema = [
  { name: "customer_name", type: "text", required: true },
  { name: "material_id", type: "select", source: "materials" },
  { name: "quantity", type: "number", default: 1 },
];

const sources = {
  materials: {
    loadOptions: async ({ search, page, pageSize, signal }) => {
      const res = await fetch(`/api/materials?q=${encodeURIComponent(search)}&page=${page}&size=${pageSize}`, { signal });
      return res.json(); // { options, hasMore, total }
    },
    labelKey: "material_name",
    valueKey: "material_id",
  },
};

export function OrderForm() {
  return (
    <DynamicForm
      schema={schema}
      sources={sources}
      onSubmit={(values) => fetch("/api/orders", { method: "POST", body: JSON.stringify(values) })}
    />
  );
}
```

## Input fields from JSON

Use the same array in `DynamicForm` or `JsonFormRenderer`. For AI generation
or editor validation, use [omstack-form.schema.json](./schemas/omstack-form.schema.json)
with a JSON Schema 2020-12 validator. It describes a portable subset of flat
options per field. Keep application callbacks in React.

```json
[
  {"name":"contact","type":"phone","digits":"latin","allowCharacters":"digits","maxLength":10},
  {"name":"notes","type":"textarea","rows":4,"counter":"words","trimOnBlur":true},
  {"name":"amount","type":"currency","currency":"INR","locale":"en-IN","decimals":2,"min":0},
  {"name":"discount","type":"percentage","min":0,"max":100},
  {"name":"code","type":"masked","mask":"AA-999","textCase":"upper"},
  {"name":"labels","type":"tags","maxTags":5,"textCase":"lower"},
  {"name":"receipt","type":"file","accept":".pdf","maxSizeBytes":2000000}
]
```

| Types | Relevant options and values |
| --- | --- |
| text, email, password, phone/tel, url, readonly, search | Shared text options below. Password visibility uses showPasswordToggle. |
| textarea | rows, counters, clipboard, transformations and keyboard options. Enter keeps newlines by default. Use Shift+Enter when focusNextOnEnter is active. Native textareas do not mask secrets. |
| number, slider | min, max and stepSize. Use step for wizard navigation. |
| decimal, currency, percentage | min, max, decimals and optional ISO currency code. onChange emits a number or null. Use latin digits for numeric parsing. |
| masked | Provide mask. 9 accepts a digit, A a Latin letter and * either. |
| otp, pin | length, alphanumeric, digits, clearable, clearOnEscape, selectOnFocus. Use strings to preserve leading zeroes. PIN masks the code. In React use onComplete. |
| tags, rating, color | maxTags and text filters for string arrays, max for star count, hex strings for colors. |
| file, multi-file | accept, maxSizeBytes. Both return File arrays. Send files using FormData. |
| checkbox, switch, radio, checkbox-group | Booleans for single toggles. Provide options for grouped choices. |
| select, autocomplete | options, isMulti, isSearchable, isClearable and allowCreate. |
| date | minDate, maxDate, disableWeekends and showTime. |

## TextInput in React and JSON

Use the same flat keys in JSX, DynamicForm and JsonFormRenderer. Import
`omstack-form/styles/omstack-form.css` once for the default appearance.

```tsx
import { TextInput, type TextOptions } from "omstack-form";
import { DynamicForm } from "omstack-form/schema";

const code = {
  textCase: "upper", allowCharacters: "alphanumeric", trimOnPaste: true,
  counter: "remaining", warningAt: 3, selectOnFocus: true
} satisfies TextOptions;

export function Example() {
  return <>
    <TextInput name="sku" label="SKU" {...code} maxLength={12} clearable />
    <DynamicForm schema={[{ name: "sku", type: "text", ...code, maxLength: 12 }]}
      onSubmit={values => console.log(values)} />
  </>;
}
```

For AI generation, validate **each field object** against
[`omstack-form/text-input.schema.json`](./schemas/omstack-form.schema.json). This is a strict
subset for generating portable text fields. Additional React props, advanced
form rules and other field types are outside this schema. Pass an array of
field objects to either renderer. Use unique names and omit unused options.

```json
[
  {
    "name": "customer", "type": "text", "label": "Customer",
    "allowCharacters": "letters-and-spaces", "removeExtraSpaces": true,
    "trimOnBlur": true, "normalizeUnicode": true, "focusNextOnEnter": true
  },
  {
    "name": "city", "type": "text", "label": "City",
    "suggestions": ["Pune", "Mumbai", "Nagpur"], "highlightMatches": true,
    "inlineAutocomplete": true, "clearable": true
  },
  {
    "name": "reference", "type": "text", "label": "Reference",
    "digits": "latin", "allowCharacters": "digits", "inputMode": "numeric",
    "showLast": 4, "hideOnBlur": true, "revealMs": 3000
  }
]
```

| Task | Options |
| --- | --- |
| Change text | `textCase` (upper, lower, title, capitalize), `locale`, `digits` (latin, devanagari), `normalizeUnicode` |
| Filter characters | `allowCharacters` (letters, letters-and-spaces, digits, alphanumeric), literal `allowedCharacters` and `blockedCharacters`, `allowSpecialCharacters` |
| Manage spaces | `trimOnBlur`, `noSpaces`, `allowLeadingSpace`, `allowConsecutiveSpaces`, `removeExtraSpaces`, `singleLinePaste`, `trimOnPaste` |
| Keyboard | `selectOnFocus`, `clearOnEscape`, `blurOnEnter`, `focusNextOnEnter`, `autoFocusNext` with maxLength, `keyboardShortcut` e.g. ctrl+shift+k |
| Appearance | `variant` (outlined, filled, underline, borderless), `floatingLabel`, `radius`, `focusEffect`, `direction`, `tooltip`, `showOptional`, `editable`, `skeleton` |
| Feedback | `loading`, `validationStatus`, `warningMessage`, `successMessage`, `errors`, `errorTooltip` |
| Count | `counter` (characters, remaining, words, circular), `warningAt`, `showMinimum`. The character count uses graphemes where available. Native maxLength, remaining and progress use UTF-16 units. |
| Clipboard and masking | `copyable`, `pasteable` require browser clipboard permission. `isPII`, `maskChar`, `showLast`, `revealMs`, `hideOnBlur` control display only. |
| Suggestions | `suggestions`, `historySize` (in memory), `highlightMatches`, `inlineAutocomplete`. Use arrows and Enter or accept a suffix with Right Arrow. Sensitive fields skip suggestions and history. |

### Application callbacks

Bind functions in React, through DynamicForm field `props` in trusted TypeScript,
or through JsonFormRenderer's `fieldMapper`. Keep executable code out of JSON.

```tsx
<TextInput label="Username" debounceMs={300}
  loadSuggestions={(query, signal) => searchUsers(query, signal)}
  checkAvailability={async (value, signal) =>
    (await isTaken(value, signal)) ? "Already taken" : undefined}
  onValueCommit={value => console.log(value)}
/>
```

Provide your own `searchUsers` returning a string array and `isTaken` returning
a boolean. Both can be async. Availability feedback is advisory. To block
DynamicForm submission, register a validator with `registerValidator` and use
`validatorId`. Choose onChange, onBlur, onSubmit or manual validation on the form.

Use `parser`, `inputFilter`, `transform` and `transformPaste` for custom input
processing. Supply a synchronous `transliterate` adapter for conversion on commit.
`formatter` changes the blurred display and keeps the raw form value.
Use `onValueChange`, `onDebouncedChange`, `onValueTransform`, `onPressEnter`
and `onEscape` for events. Customize output with `actions`, `renderSuggestion`
and `formatCounter`. The regular ref targets the input. A separate
`actionRef` of type `React.Ref<TextActions>` exposes focus, select, clear,
reset and commit.

## Security Notice

Frontend validation, RBAC field hiding (`roles`, `permissions`), and `readOnly`/`disabled` rules improve UX only. Always enforce authorization and input validation on the backend.

## Copy-Paste Portability

Use the package exports for stable imports. Internal source paths can change between releases.
