# 15 — Module Deep Dive: Shared UI Components

> **Goal**: Understand the reusable UI primitives in `shared/ui/` and how they follow composition patterns.

---

## 1. The Three Shared Components

```mermaid
graph TB
    subgraph "shared/ui"
        BTN["Button"]
        FLD["Field"]
        RL["RouterLink"]
    end

    subgraph "Used by"
        ATF["AddTaskForm<br/>uses Button + Field"]
        STF["SearchTaskForm<br/>uses Field"]
        TDI["TodoItem<br/>uses RouterLink"]
        TODO["Todo widget<br/>uses Button"]
    end

    BTN --> ATF
    BTN --> TODO
    FLD --> ATF
    FLD --> STF
    RL --> TDI
```

---

## 2. Button — The Simplest Primitive

```jsx
const Button = (props) => {
  const {
    children,
    type = 'button',
    isDisabled = false,
    onClick,
  } = props

  return (
    <button type={type} disabled={isDisabled} onClick={onClick}>
      {children}
    </button>
  )
}
```

**Design decisions:**

| Decision | Why |
|---|---|
| `type = 'button'` default | HTML forms default to `type="submit"` which causes page reload. Explicitly defaulting to `'button'` prevents accidental form submissions |
| `isDisabled` prop name | Not `disabled` — avoids confusion with the HTML `disabled` attribute. The prop maps to the HTML attribute inside the component |
| `{children}` | Composition pattern — the parent decides what goes inside the button |

**Usage examples:**

```jsx
// Submit button in AddTaskForm
<Button type="submit" isDisabled={isNewTaskTitleEmpty}>Add</Button>

// Regular button in Todo widget
<Button onClick={() => scrollIntoView()}>Show first incomplete task</Button>
```

---

## 3. Field — Input with Label and Error

```jsx
const Field = (props) => {
  const {
    className = '',
    id,
    label,
    type = 'text',
    value,
    error,
    onInput,
    ref,
  } = props

  return (
    <div className={`${styles.field} ${className}`}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        className={`${styles.input} ${error ? styles.isInvalid : ''}`}
        id={id}
        placeholder=" "
        autoComplete="off"
        type={type}
        value={value}
        onInput={onInput}
        ref={ref}
      />
      {error && (
        <span className={styles.error} title={error}>{error}</span>
      )}
    </div>
  )
}
```

**Design decisions:**

| Decision | Why |
|---|---|
| `id` + `htmlFor` | Links the label to the input — clicking the label focuses the input (accessibility) |
| `placeholder=" "` | A space character! This is a CSS trick: the floating-label pattern uses `:placeholder-shown` to detect if the input is empty |
| `autoComplete="off"` | Prevents browser autocomplete dropdowns from covering the UI |
| `ref` prop | React 19 supports `ref` as a regular prop. In React 18 and earlier, you'd need `forwardRef` |
| Conditional error | `{error && (...)}` renders the error span only when `error` is truthy |
| `onInput` vs `onChange` | `onInput` fires on every keystroke. `onChange` in React also fires on every keystroke for text inputs, but `onInput` is the native DOM event — more explicit |

**The `ref` prop and React versions:**

```mermaid
graph TB
    A["Parent passes ref"] --> B{"React version?"}
    B -->|"React 19+"| C["ref is a regular prop<br/>Field receives it directly"]
    B -->|"React 18 and earlier"| D["Must use forwardRef<br/>and ref is the second parameter"]
```

In React 18, `ref` was a special reserved prop that didn't get passed through. You had to wrap the component with `React.forwardRef`:

```jsx
// React 18 pattern
const Field = React.forwardRef((props, ref) => {
  return <input ref={ref} {...props} />
})
```

In React 19 (which this project uses), `ref` is just another prop — no `forwardRef` needed.

---

## 4. RouterLink — Client-Side Navigation

```jsx
const RouterLink = ({ to, children, ...rest }) => {
  const handleClick = (event) => {
    event.preventDefault()
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
}
```

**Why render an `<a>` tag?**

- Semantic HTML — screen readers announce it as a link
- Users can right-click → "Open in new tab" (the `href` is real)
- Browser shows the URL on hover
- Keyboard navigation works (Tab to focus, Enter to activate)

**The `...rest` spread pattern:**

```jsx
// Parent can pass any additional <a> attributes:
<RouterLink to="/tasks/7" aria-label="Task detail page" className="link">
  Task 7
</RouterLink>

// RouterLink receives:
// to = "/tasks/7"
// children = "Task 7"
// ...rest = { aria-label: "Task detail page", className: "link" }
```

`...rest` collects everything except `to` and `children`, then spreads it onto the `<a>` element. This makes the component **extensible** without knowing every possible HTML attribute.

---

## 5. Component Composition Pattern

All three components follow the same pattern:

```mermaid
graph TB
    A["Props in"] --> B["Destructure"]
    B --> C["Apply defaults"]
    C --> D["Render HTML elements"]
    D --> E["Return JSX"]
    E --> F["Children/content slot"]
```

| Pattern | Button | Field | RouterLink |
|---|---|---|---|
| Destructure props | Yes | Yes | Yes |
| Default values | `type='button'`, `isDisabled=false` | `type='text'`, `className=''` | — |
| Children slot | `{children}` | — (no children) | `{children}` |
| Spread rest | No | No | `{...rest}` |
| Conditional rendering | No | `{error && (...)}` | No |

---

## 6. SCSS Modules — Scoped Styling

Each component has a corresponding `.module.scss` file:

```
Button/
├── Button.jsx
├── Button.module.scss    ← scoped styles
└── index.js
```

**What "scoped" means:**

```scss
// Button.module.scss
.button { padding: 8px 16px; }
```

```jsx
// Button.jsx
import styles from './Button.module.scss'

<button className={styles.button}>Click</button>
```

Vite processes `.module.scss` files by generating **unique class names**:

| What you write | What Vite generates |
|---|---|
| `styles.button` | `Button_button__a3xK9` |
| `styles.isInvalid` | `Field_isInvalid__b7mP2` |

This prevents class name collisions — two components can both use `.button` without conflicting.

**Regular `.css` vs `.module.css`:**

| Regular CSS | CSS Modules |
|---|---|
| Class names are global | Class names are locally scoped |
| `import './style.css'` — affects everything | `import styles from './style.module.css'` — use via `styles.xxx` |
| Risk of name collisions | No risk — each file gets unique hashes |
