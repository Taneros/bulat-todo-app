# 21 — Glossary

> **Goal**: A quick lookup for every technical term used across the documentation.

---

## React Terms

| Term | Definition |
|---|---|
| **Component** | A function that takes props and returns JSX (UI) |
| **JSX** | JavaScript XML — syntax that looks like HTML but compiles to `React.createElement()` calls |
| **Props** | Inputs passed from a parent to a child component |
| **State** | Data that changes over time and triggers re-renders when updated |
| **Render** | The process of a component executing its function and producing JSX output |
| **Re-render** | A component rendering again because its state or props changed |
| **Hook** | A function starting with `use` that lets functional components use React features |
| **useEffect** | A hook for side effects — runs code after render, with optional cleanup |
| **useState** | A hook for simple local state — returns `[value, setter]` |
| **useReducer** | A hook for complex state — returns `[state, dispatch]`, uses a reducer function |
| **useRef** | A hook for mutable values that persist across renders without causing re-renders |
| **useMemo** | A hook that caches a computed value — only recalculates when dependencies change |
| **useCallback** | A hook that caches a function reference — only creates a new function when dependencies change |
| **useContext** | A hook that reads the current value from a Context |
| **memo** | A higher-order component that skips re-rendering if props haven't changed |
| **Context** | A mechanism for sharing data across the component tree without prop drilling |
| **Provider** | A component that supplies a value to all descendants via Context |
| **Consumer** | Any component that reads from a Context using `useContext` |
| **Controlled component** | A form element whose value is driven by React state |
| **Uncontrolled component** | A form element that manages its own state in the DOM |
| **Key prop** | A unique identifier React uses to track list items — helps with efficient re-rendering |
| **Stale closure** | A callback that captures old values from a previous render because dependencies were omitted |
| **Prop drilling** | Passing props through multiple intermediate components that don't use them |
| **Children** | The content between opening and closing JSX tags: `<Comp>children</Comp>` |
| **Cleanup** | The function returned from `useEffect` — runs before the next effect and on unmount |

---

## FSD Terms

| Term | Definition |
|---|---|
| **FSD** | Feature-Sliced Design — a methodology for organizing frontend code into horizontal layers |
| **Layer** | A horizontal division of the app with a specific purpose (app, pages, widgets, features, entities, shared) |
| **Slice** | A vertical division within a layer — e.g., `entities/todo`, `features/add-task` |
| **Segment** | A subdivision within a slice — e.g., `model/`, `ui/`, `api/` |
| **Barrel export** | An `index.js` file that re-exports a slice's public API from a single entry point |
| **Public API** | The set of exports that other slices are allowed to import — defined by the barrel file |
| **Import rule** | A layer can only import from layers below it — never above |
| **Shared** | The lowest layer — domain-agnostic, reusable code |
| **Entity** | A business domain object (e.g., "todo", "user", "product") |
| **Feature** | A single user action that operates on one or more entities |
| **Widget** | A composed UI block that combines features and entities |
| **Page** | A route-level component that assembles widgets |
| **App** | The application shell — routing, global styles, providers |

---

## JavaScript Terms

| Term | Definition |
|---|---|
| **Arrow function** | `() => {}` — a concise function syntax that doesn't bind its own `this` |
| **Destructuring** | Extracting values from objects/arrays: `const { id } = obj` |
| **Spread operator** | `...` — expands an iterable: `[...arr]`, `{...obj}` |
| **Rest parameters** | `...rest` — collects remaining items: `const { a, ...rest } = obj` |
| **Template literal** | `` `Hello ${name}` `` — string interpolation with backticks |
| **Optional chaining** | `obj?.prop` — safe property access, returns `undefined` if obj is nullish |
| **Nullish coalescing** | `val ?? default` — returns default only if val is `null` or `undefined` |
| **Promise** | An object representing a value that may be available now, later, or never |
| **Promise.all** | Waits for all promises in an array to resolve |
| **then** | Attaches callbacks for promise resolution: `promise.then(onSuccess).catch(onError)` |
| **JSON.stringify** | Converts a JavaScript object to a JSON string |
| **response.json()** | Parses a response body as JSON — returns a promise |
| **fetch** | The browser API for making HTTP requests |
| **Immutability** | Never modifying existing data — always creating new copies with changes |
| **Shallow copy** | A copy that duplicates the top level but shares nested objects |
| **Callback** | A function passed as an argument to be called later |
| **Event handler** | A function that runs in response to a user action (click, type, etc.) |
| **Pure function** | A function that always returns the same output for the same input, with no side effects |

---

## Architecture Terms

| Term | Definition |
|---|---|
| **Separation of concerns** | Each module handles one responsibility |
| **Single Responsibility Principle** | A module/component should have only one reason to change |
| **Coupling** | How much one module depends on another — less is better |
| **Cohesion** | How closely related the responsibilities of a module are — more is better |
| **Abstraction layer** | A layer that hides implementation details behind a clean interface |
| **Data flow** | The path data takes through an application |
| **Unidirectional data flow** | Data flows in one direction (down), events flow in the opposite direction (up) |
| **Side effect** | Code that reaches outside the React render cycle (API calls, DOM manipulation, subscriptions) |
| **Idempotent** | An operation that produces the same result regardless of how many times it's performed |
| **REST** | Representational State Transfer — a convention for HTTP API design |
| **XSS** | Cross-Site Scripting — a security vulnerability where attacker injects malicious scripts |
