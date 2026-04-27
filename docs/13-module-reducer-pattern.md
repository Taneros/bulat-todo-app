# 13 — Module Deep Dive: The Reducer Pattern

> **Goal**: Understand `useReducer`, the reducer function, dispatch actions, and why this pattern is used for task state.

---

## 1. `useReducer` vs `useState` — When to Use Which

```mermaid
graph TB
    A["Need to manage state"] --> B{"How complex is the state?"}
    B -->|"Single primitive value"| C["useState<br/>e.g. searchQuery, error"]
    B -->|"Object or array with<br/>multiple update operations"| D["useReducer<br/>e.g. tasks array with ADD, DELETE, TOGGLE"]
    B -->|"Next state depends<br/>on previous + complex logic"| D
```

| Criteria | `useState` | `useReducer` |
|---|---|---|
| State shape | Single value | Object/array |
| Number of update types | 1–2 | 3+ |
| Logic complexity | Simple setter | Complex transitions |
| Testability | Logic in component | Reducer is a pure function — easy to test |
| Debugging | Hard to trace changes | Every change is a named action |

---

## 2. The Reducer Function — A Pure Function

```jsx
const tasksReducer = (state, action) => {
  switch (action.type) {
    case 'SET_ALL':
      return Array.isArray(action.tasks) ? action.tasks : state
    case 'ADD':
      return [...state, action.task]
    case 'TOGGLE_COMPLETE': {
      const { id, isDone } = action
      return state.map((task) =>
        task.id === id ? { ...task, isDone } : task
      )
    }
    case 'DELETE':
      return state.filter((task) => task.id !== action.id)
    case 'DELETE_ALL':
      return []
    default:
      return state
  }
}
```

**What makes it "pure"?**

1. **Same input → same output** — given the same `state` and `action`, it always returns the same result
2. **No side effects** — no API calls, no DOM manipulation, no `Math.random()`
3. **Never mutates** — always returns a new array/object

```mermaid
graph LR
    A["state = [A, B]<br/>action = { type: 'ADD', task: C }"] --> B["tasksReducer"]
    B --> C["[A, B, C]"]
    C --> D["Deterministic: always [A, B, C]<br/>for the same input"]
```

---

## 3. Every Action Type — Visual Reference

### `SET_ALL` — Replace entire task list

```mermaid
graph LR
    A["state = []<br/>action = { type: 'SET_ALL',<br/>tasks: [A, B, C] }"] --> B["return [A, B, C]"]
```

Used on initial load: `tasksAPI.getAll().then(tasks => dispatch({ type: 'SET_ALL', tasks }))`

### `ADD` — Append a new task

```mermaid
graph LR
    A["state = [A, B]<br/>action = { type: 'ADD',<br/>task: C }"] --> B["[...state, action.task]"]
    B --> C["return [A, B, C]"]
```

### `TOGGLE_COMPLETE` — Update a task's done status

```mermaid
graph LR
    A["state = [A✗, B✓, C✗]<br/>action = { type: 'TOGGLE_COMPLETE',<br/>id: A, isDone: true }"] --> B["state.map(t => ...)"]
    B --> C["return [A✓, B✓, C✗]"]
```

### `DELETE` — Remove a single task

```mermaid
graph LR
    A["state = [A, B, C]<br/>action = { type: 'DELETE',<br/>id: B }"] --> B["state.filter(t => t.id !== B)"]
    B --> C["return [A, C]"]
```

### `DELETE_ALL` — Clear everything

```mermaid
graph LR
    A["state = [A, B, C]<br/>action = { type: 'DELETE_ALL' }"] --> B["return []"]
```

---

## 4. The `dispatch` Function

```jsx
const [tasks, dispatch] = useReducer(tasksReducer, [])
```

`dispatch` is the **only way** to change the state. You never call the reducer directly.

```mermaid
graph TB
    A["Component calls dispatch"] --> B["dispatch(action)"]
    B --> C["React calls reducer(currentState, action)"]
    C --> D["Reducer returns newState"]
    D --> E["React replaces state with newState"]
    E --> F["Component re-renders with new state"]
```

**Action object structure:**

```jsx
// Every action has a 'type' property
dispatch({ type: 'ADD', task: newTask })
dispatch({ type: 'DELETE', id: 7 })
dispatch({ type: 'TOGGLE_COMPLETE', id: 7, isDone: true })
dispatch({ type: 'SET_ALL', tasks: [...] })
dispatch({ type: 'DELETE_ALL' })
```

The convention is:
- `type` — a string identifying the action (usually UPPER_SNAKE_CASE)
- Additional properties — the data needed to process the action

---

## 5. Immutability — The Cardinal Rule

The reducer must **never modify** the existing state. It must always return a **new** value.

### Array operations and their immutability

| Operation | Immutable? | Correct pattern |
|---|---|---|
| Add item | `push()` → MUTATES | `[...state, newItem]` |
| Remove item | `splice()` → MUTATES | `state.filter(...)` |
| Update item | `state[i].prop = x` → MUTATES | `state.map(t => t.id === id ? {...t, prop: x} : t)` |
| Replace all | `state = newArr` → DOESN'T WORK | `return newArr` |
| Clear all | `state.length = 0` → MUTATES | `return []` |

### Object spread — shallow copy explained

```jsx
{ ...task, isDone: true }
```

```mermaid
graph TB
    A["Original task"] --> B["{ id: 7, title: 'Buy milk', isDone: false }"]
    C["Spread: ...task"] --> D["Copy all properties"]
    D --> E["{ id: 7, title: 'Buy milk' }"]
    F[", isDone: true"] --> G["Override isDone"]
    E --> H["Result: { id: 7, title: 'Buy milk', isDone: true }"]
    G --> H
```

The spread operator copies properties from left to right. Later properties override earlier ones with the same key.

**Warning — shallow copy only:**

```js
const task = { id: 7, meta: { priority: 'high' } }
const copy = { ...task }

copy.meta.priority = 'low'
// task.meta.priority is ALSO 'low'!
// The nested object is shared, not copied.
```

For our app, tasks are flat objects (`{ id, title, isDone }`), so shallow copy is sufficient.

---

## 6. Why the `default` Case Matters

```jsx
default:
  return state
```

If an unknown action type is dispatched, the reducer returns the **current state unchanged** instead of crashing. This is a safety net.

```mermaid
graph TB
    A["dispatch({ type: 'UNKNOWN' })"] --> B["reducer(state, action)"]
    B --> C{"switch: no case matches"}
    C --> D["default: return state"]
    D --> E["Nothing changes — app keeps working"]
```

Without the `default` case, the reducer would return `undefined`, which would crash the entire app.

---

## 7. The Full Dispatch Map — Every Call Site

```mermaid
graph TB
    subgraph "Dispatch calls"
        A["useTasks.js useEffect<br/>dispatch({ type: 'SET_ALL', tasks })"]
        B["useTasks.js addTask<br/>dispatch({ type: 'ADD', task })"]
        C["useTasks.js toggleTaskComplete<br/>dispatch({ type: 'TOGGLE_COMPLETE', id, isDone })"]
        D["useTasks.js deleteTask<br/>dispatch({ type: 'DELETE', id })"]
        E["useTasks.js deleteAllTasks<br/>dispatch({ type: 'DELETE_ALL' })"]
    end

    subgraph "Reducer"
        R["tasksReducer(state, action)"]
    end

    A --> R
    B --> R
    C --> R
    D --> R
    E --> R
```

All dispatch calls come from a **single place** — the `useTasks` hook. No component ever dispatches directly. This centralization is a feature: it makes the code easy to debug because there's one place to look for all state changes.
