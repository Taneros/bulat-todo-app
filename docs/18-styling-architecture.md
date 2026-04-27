# 18 — Styling Architecture

> **Goal**: Understand how styles are organized — global CSS, CSS Modules, SCSS, and the import chain.

---

## 1. The Two Styling Approaches in This App

```mermaid
graph TB
    subgraph "Global Styles (app/styles/)"
        A["normalize.css"]
        B["variables.css"]
        C["utils.css"]
        D["globals.css"]
        E["fonts.css"]
    end

    subgraph "Component Styles (SCSS Modules)"
        F["Button.module.scss"]
        G["Field.module.scss"]
        H["TodoItem.module.scss"]
        I["Todo.module.scss"]
    end

    subgraph "Import chain"
        J["styles/index.js<br/>imports all global CSS"]
        K["App.jsx<br/>import '@/app/styles'"]
    end

    A --> J
    B --> J
    C --> J
    D --> J
    E --> J
    J --> K
```

---

## 2. Global Styles — Loaded Once, Affect Everything

### `normalize.css` — Consistent Browser Defaults

Different browsers have different default styles. `normalize.css` makes them consistent:

| Without normalize | With normalize |
|---|---|
| Chrome: margins on body = 8px | All browsers: margins reset |
| Safari: different default font | All browsers: same font stack |
| Firefox: different button styling | All browsers: consistent buttons |

### `variables.css` — Design Tokens

CSS custom properties (variables) defined once, used everywhere:

```css
:root {
  --color-primary: #4a90d9;
  --font-size-base: 16px;
  --spacing-unit: 8px;
}
```

This ensures consistency — change a color in one place, it updates everywhere.

### `utils.css` — Utility Classes

Small, single-purpose classes like:

```css
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}
```

Used for **accessibility** — visually hides content but keeps it available to screen readers. `TodoItem.jsx` uses this:

```jsx
<label className={`${styles.label} visually-hidden`} htmlFor={id}>
  {title}
</label>
```

### `globals.css` — Base Styles

General element styling that applies to the whole page:

```css
body {
  font-family: var(--font-family-base);
  color: var(--color-text);
}
```

### `fonts.css` — @font-face Declarations

Loads custom web fonts if the project uses any.

---

## 3. SCSS Modules — Scoped Component Styles

### What is SCSS?

SCSS (Sassy CSS) is a **preprocessor** that adds features to CSS:

| CSS | SCSS |
|---|---|
| No nesting | Nest selectors inside each other |
| No variables | `$color-primary: #4a90d9` |
| No mixins | `@mixin flex-center { display: flex; justify-content: center; }` |
| No imports within a file | `@use 'variables'` |
| No math | `width: $spacing * 2` |

### What are CSS Modules?

CSS Modules **scope** class names to the component that imports them:

```scss
// Button.module.scss
.button {
  padding: 8px 16px;
  border-radius: 4px;
  
  &:hover {
    background: var(--color-primary);
  }
}
```

```jsx
// Button.jsx
import styles from './Button.module.scss'

<button className={styles.button}>Click</button>
```

**In the browser, `styles.button` becomes something like `Button_button__a3xK9`** — a unique, collision-free class name.

### The `styles` prop pattern

This project uses an unusual pattern where the `Todo` widget passes its SCSS module `styles` object to children:

```jsx
// Todo.jsx
import styles from './Todo.module.scss'

<AddTaskForm styles={styles} />
<SearchTaskForm styles={styles} />
<TodoInfo styles={styles} />
<TodoList styles={styles} />
```

```jsx
// AddTaskForm.jsx
const AddTaskForm = (props) => {
  const { styles } = props
  return <form className={styles.form}>...</form>
}
```

```mermaid
graph TB
    subgraph "Todo.module.scss"
        A[".form"]
        B[".field"]
        C[".info"]
        D[".list"]
        E[".item"]
    end

    TODO["Todo.jsx<br/>imports styles"] -->|"styles prop"| ATF["AddTaskForm<br/>uses styles.form"]
    TODO -->|"styles prop"| STF["SearchTaskForm<br/>uses styles.form"]
    TODO -->|"styles prop"| TI["TodoInfo<br/>uses styles.info"]
    TODO -->|"styles prop"| TL["TodoList<br/>uses styles.list"]
```

**Why this approach?** The Todo widget and its children form a single visual block — they share layout classes. This avoids duplicating the same SCSS in multiple module files.

**Trade-off**: The child components are **coupled** to the Todo widget's style structure. If `AddTaskForm` were used outside the Todo widget, it wouldn't have access to these styles. For a more reusable component, each would have its own `.module.scss`.

---

## 4. Style Import Order

The order CSS files are imported matters — later imports override earlier ones:

```mermaid
graph TB
    A["1. normalize.css<br/>Resets browser defaults"] --> B["2. fonts.css<br/>Loads custom fonts"]
    B --> C["3. variables.css<br/>Defines design tokens"]
    C --> D["4. utils.css<br/>Utility classes"]
    D --> E["5. globals.css<br/>Base element styles"]
    E --> F["6. Component modules<br/>Scoped component styles override globals"]
```

**Why this order?**

1. `normalize` first — resets everything before we add our styles
2. `fonts` early — available for all subsequent styles
3. `variables` before everything else — design tokens needed by all
4. `utils` — utility classes that can be overridden by component styles
5. `globals` — base styles that component modules override
6. Component modules last — most specific, highest specificity

---

## 5. The `styles/index.js` Barrel

```jsx
// app/styles/index.js
import './normalize.css'
import './fonts.css'
import './variables.css'
import './utils.css'
import './globals.css'
```

One import in `App.jsx` loads all global styles:

```jsx
// App.jsx
import '@/app/styles'  // imports index.js which imports all CSS
```

This is the **barrel pattern** applied to stylesheets — same concept as barrel `index.js` for JavaScript.
