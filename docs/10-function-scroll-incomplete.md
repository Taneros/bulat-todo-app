# 10 — Data Flow: Scroll to First Incomplete Task

> **Goal**: Trace the complete path from "user clicks 'Show first incomplete task'" to "the browser smoothly scrolls to that task."

---

## 1. Sequence Diagram

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant TODO as Todo widget
    participant REF as firstIncompleteTaskRef
    participant DOM as Browser DOM

    User->>TODO: Clicks "Show first incomplete task" button
    TODO->>REF: firstIncompleteTaskRef.current
    REF-->>TODO: <li> DOM element (or null)
    alt Ref has a value
        TODO->>DOM: .scrollIntoView({ behavior: 'smooth' })
        DOM-->>User: Smooth scroll to the element
    else Ref is null
        TODO->>TODO: Optional chaining (?.) — does nothing
    end
```

---

## 2. Flow Diagram

```mermaid
graph TB
    A["👤 Click 'Show first incomplete task'"] --> B["onClick handler"]
    B --> C["firstIncompleteTaskRef.current"]
    C --> D{"Ref has a DOM element?"}
    D -->|"Yes"| E["scrollIntoView({ behavior: 'smooth' })"]
    D -->|"No (null)"| F["?. — safely does nothing"]
    E --> G["Browser scrolls to element"]
```

---

## 3. Code Walkthrough

### 3.1 `Todo.jsx` — The Button That Triggers Scroll

```jsx
const Todo = () => {
  const { firstIncompleteTaskRef } = useContext(TasksContext)

  return (
    <div className={styles.todo}>
      <h1 className={styles.title}>To Do List</h1>
      <AddTaskForm styles={styles} />
      <SearchTaskForm styles={styles} />
      <TodoInfo styles={styles} />
      <Button
        onClick={() => firstIncompleteTaskRef.current?.scrollIntoView({ behavior: 'smooth' })}
      >
        Show first incomplete task
      </Button>
      <TodoList styles={styles} />
    </div>
  )
}
```

**Key syntax:**

| Code | What it does |
|---|---|
| `firstIncompleteTaskRef.current` | Accesses the DOM element that the ref is attached to |
| `?.` (optional chaining) | If `current` is `null` or `undefined`, stops — no error thrown |
| `.scrollIntoView({ behavior: 'smooth' })` | Native browser API — scrolls the element into the visible area with a smooth animation |

**Why `?.` instead of just `.`?**

If all tasks are complete, no `TodoItem` gets the ref assigned — so `current` would be `null`. Calling `null.scrollIntoView()` would crash with `TypeError`. The `?.` prevents this:

```js
// Without ?. — CRASH if current is null
firstIncompleteTaskRef.current.scrollIntoView(...)

// With ?. — SAFE: does nothing if current is null
firstIncompleteTaskRef.current?.scrollIntoView(...)
```

### 3.2 `useIncompleteTaskScroll.js` — The Custom Hook

```jsx
import { useMemo, useRef } from 'react'

const useIncompleteTaskScroll = (tasks) => {
  const firstIncompleteTaskRef = useRef(null)

  const firstIncompleteTaskId = useMemo(() => {
    const firstIncompleteTask = tasks.find(({ isDone }) => !isDone)
    return firstIncompleteTask?.id ?? null
  }, [tasks])

  return { firstIncompleteTaskRef, firstIncompleteTaskId }
}

export default useIncompleteTaskScroll
```

**Line by line:**

| Code | What it does |
|---|---|
| `useRef(null)` | Creates a ref — initially points to nothing |
| `tasks.find(({ isDone }) => !isDone)` | Finds the **first** task where `isDone` is `false` |
| `firstIncompleteTask?.id` | If a task was found, get its `id`; if not, returns `undefined` |
| `?? null` | Nullish coalescing — if `undefined`, use `null` instead |
| `useMemo(..., [tasks])` | Only recalculates when the tasks array changes |

**`find()` vs `filter()`:**

| Method | Returns | Stops early? |
|---|---|---|
| `filter()` | Array of ALL matches | No — always checks every element |
| `find()` | First match (single object) | Yes — stops after first match |

Since we only need the *first* incomplete task, `find()` is more efficient.

### 3.3 `TodoItem.jsx` — Where the Ref Gets Attached

```jsx
const { firstIncompleteTaskRef, firstIncompleteTaskId } = useContext(TasksContext)

<li
  ref={id === firstIncompleteTaskId ? firstIncompleteTaskRef : null}
  className={...}
>
```

**Conditional ref assignment:**

```mermaid
graph TB
    A["TodoItem renders with id=7"] --> B{"id === firstIncompleteTaskId?"}
    B -->|"Yes"| C["ref={firstIncompleteTaskRef}<br/>→ DOM element stored in ref"]
    B -->|"No"| D["ref={null}<br/>→ no ref attached"]
```

Only the **one** task that is first-incomplete gets the ref. All other tasks get `null`. This means `firstIncompleteTaskRef.current` always points to exactly one DOM element — the one we want to scroll to.

---

## 4. How `scrollIntoView` Works

```mermaid
graph TB
    subgraph "Browser Viewport"
        A["Visible area"]
        B["⬇️ Scrolled content"]
        C["First incomplete task (off-screen)"]
    end

    D["scrollIntoView({ behavior: 'smooth' })"] --> E["Browser animates scroll"]
    E --> F["C moves into visible area"]
```

| Option | Effect |
|---|---|
| `scrollIntoView()` | Instant jump (default behavior) |
| `scrollIntoView({ behavior: 'smooth' })` | Animated smooth scroll |
| `scrollIntoView({ behavior: 'smooth', block: 'center' })` | Scrolls so the element is centered vertically |

---

## 5. The Complete Data Flow — Ref Lifecycle

```mermaid
graph TB
    subgraph "1. On mount / tasks change"
        A["useIncompleteTaskScroll recalculates"] --> B["find first task with isDone=false"]
        B --> C["firstIncompleteTaskId = that task's id"]
    end

    subgraph "2. During render"
        D["TodoItem checks: id === firstIncompleteTaskId?"]
        D -->|"Match"| E["ref={firstIncompleteTaskRef}"]
        D -->|"No match"| F["ref={null}"]
        E --> G["React attaches ref to this <li>"]
        F --> H["No ref on this <li>"]
    end

    subgraph "3. On button click"
        I["Read firstIncompleteTaskRef.current"]
        I --> J["Call scrollIntoView on the <li>"]
        J --> K["Browser scrolls to it"]
    end
```

**Key insight**: The ref is a **bridge** between React's declarative world and the browser's imperative DOM API. React renders the list; the ref lets us imperatively tell the browser "scroll to this specific element."
