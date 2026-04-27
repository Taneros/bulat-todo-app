# 16 — Performance Optimization

> **Goal**: Understand the performance techniques used in this app — `memo`, `useMemo`, `useCallback` — and when they actually help vs when they're unnecessary.

---

## 1. Why Performance Matters in React

Every time state or props change, React **re-renders** the component and all its children. In a todo list with 100 items, changing one checkbox could re-render all 100 `TodoItem` components — even though only one changed.

```mermaid
graph TB
    A["State changes in Provider"] --> B["All consumers re-render"]
    B --> C["TodoList re-renders"]
    C --> D["50 TodoItem components re-render"]
    D --> E["50 checkbox elements update DOM"]

    style E fill:#cc5555,color:#fff
```

With optimization:

```mermaid
graph TB
    A["State changes in Provider"] --> B["TodoList re-renders"]
    B --> C{"Each TodoItem: props changed?"}
    C -->|"Yes (1 item)"| D["Re-render that 1 item"]
    C -->|"No (49 items)"| E["Skip re-render (memo)"]

    style D fill:#7bc67e,color:#fff
    style E fill:#7bc67e,color:#fff
```

---

## 2. `React.memo` — Skip Re-renders When Props Haven't Changed

### How it works

```mermaid
graph TB
    A["Parent re-renders"] --> B{"Child props changed?"}
    B -->|"Yes"| C["Re-render child"]
    B -->|"No"| D{"Child wrapped in memo()?"}
    D -->|"Yes"| E["SKIP re-render"]
    D -->|"No"| F["Re-render child anyway"]
```

### Our usage — `TodoItem`

```jsx
const TodoItem = (props) => {
  // ...render logic
}

export default memo(TodoItem)
```

**Why memo `TodoItem`?** When one task is toggled, the `tasks` array in context changes. Every consumer re-renders. `TodoList` re-renders, which means all `TodoItem` children receive new render calls. But only the toggled task's `isDone` prop changed — the other 49 tasks have identical props. `memo` lets those 49 skip their re-render.

### Our usage — `TodoList`

```jsx
const TodoList = (props) => {
  // ...render logic
}

export default memo(TodoList)
```

**When `memo` does NOT help:** If the parent passes a **new object/function reference** every render, `memo` can't save you because the prop is always "new":

```jsx
// BAD — new object every render
<TodoItem style={{ color: 'red' }} />

// BAD — new function every render
<TodoItem onClick={() => doSomething()} />

// GOOD — stable reference
const style = useMemo(() => ({ color: 'red' }), [])
const handleClick = useCallback(() => doSomething(), [])
<TodoItem style={style} onClick={handleClick} />
```

---

## 3. `useMemo` — Cache Expensive Calculations

### When to use it

```mermaid
graph TB
    A["Calculation in render"] --> B{"Is it expensive?"}
    B -->|"Yes (filtering, sorting 1000+ items)"| C["Wrap in useMemo"]
    B -->|"No (simple arithmetic, string concat)"| D["Skip useMemo — not worth it"]
    A --> E{"Is the result used as a prop<br/>or context value?"}
    E -->|"Yes"| F["Use useMemo to stabilize the reference"]
    E -->|"No"| G["Probably don't need useMemo"]
```

### Our usage — filtered tasks

```jsx
const filteredTasks = useMemo(() => {
  const clearSearchQuery = searchQuery.trim().toLowerCase()
  return clearSearchQuery.length > 0
    ? tasks.filter(({ title }) => title.toLowerCase().includes(clearSearchQuery))
    : null
}, [searchQuery, tasks])
```

Without `useMemo`, this filter would run on **every render** — even renders caused by unrelated state changes (like `disappearingTaskId`). With `useMemo`, it only re-runs when `searchQuery` or `tasks` actually change.

### Our usage — context value

```jsx
const value = useMemo(() => ({
  tasks, filteredTasks, deleteTask, /* ... */
}), [tasks, filteredTasks, deleteTask, /* ... */])
```

**This is the most critical `useMemo` in the app.** Without it, every Provider render creates a new value object → every consumer re-renders, even if nothing changed.

---

## 4. `useCallback` — Cache Function References

### The problem it solves

```jsx
// Without useCallback — new function every render
const addTask = (title, cb) => { /* ... */ }
// Every render: addTask is a NEW function object

// With useCallback — same function reference across renders
const addTask = useCallback((title, cb) => { /* ... */ }, [])
// addTask keeps the same reference until dependencies change
```

### Our usage — all CRUD handlers

```jsx
const deleteTask = useCallback((taskId) => { /* ... */ }, [])
const deleteAllTasks = useCallback(() => { /* ... */ }, [tasks])
const toggleTaskComplete = useCallback((taskId, isDone) => { /* ... */ }, [])
const addTask = useCallback((title, callbackAfterAdding) => { /* ... */ }, [])
```

**Why this matters**: These functions are passed through context to child components. If they were new references every render, `memo` on the children would be useless (props always "change").

---

## 5. The Optimization Chain

These three tools work **together**:

```mermaid
graph TB
    A["useCallback<br/>Stabilizes function references"] --> B["useMemo<br/>Stabilizes context value object"]
    B --> C["memo<br/>Skips child re-renders when props are stable"]

    style A fill:#e09040,color:#fff
    style B fill:#c4c44e,color:#333
    style C fill:#7bc67e,color:#fff
```

| Step | Tool | What it prevents |
|---|---|---|
| 1. Stable functions | `useCallback` | New function objects on every render |
| 2. Stable context value | `useMemo` | New context object on every render |
| 3. Skip child re-renders | `memo` | Re-rendering children with unchanged props |

**If you skip step 1**: Functions in context are new every render → `useMemo` context value always changes → all consumers re-render → `memo` on children is useless.

**If you skip step 2**: Context value is a new object every render → all `useContext` consumers re-render regardless.

**If you skip step 3**: Even with stable props, children re-render because React's default behavior is "always re-render children when parent re-renders."

---

## 6. When NOT to Optimize

Optimization has a cost — extra code, more dependencies to track, harder to read.

```mermaid
graph TB
    A["Should I optimize?"] --> B{"Is the component slow?"}
    B -->|"No — renders fast"| C["Don't optimize"]
    B -->|"Yes — measurable lag"| D{"What causes it?"}
    D -->|"Expensive calculation"| E["useMemo"]
    D -->|"Too many re-renders"| F["memo + useCallback"]
    D -->|"Large list rendering"| G["Consider virtualization"]
```

**Rules of thumb:**

| Scenario | Optimize? |
|---|---|
| Component renders < 50 items | Probably not needed |
| Component renders 100+ items | `memo` is worthwhile |
| Expensive calculation (filter, sort) on 1000+ items | `useMemo` is worthwhile |
| Function passed as prop to memo'd child | `useCallback` is worthwhile |
| Simple component with few props | Don't bother |
