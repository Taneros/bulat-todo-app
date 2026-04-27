# 07 — Data Flow: Toggle Task Complete

> **Goal**: Trace the complete path from "user clicks a task's checkbox" to "the task's done status updates visually and on the server."

---

## 1. Sequence Diagram

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant TDI as TodoItem
    participant CTX as TasksContext
    participant UT as useTasks
    participant API as tasksAPI
    participant Server as json-server
    participant R as tasksReducer

    User->>TDI: Clicks checkbox
    TDI->>TDI: onChange event fires
    TDI->>TDI: Read target.checked (true/false)
    TDI->>CTX: toggleTaskComplete(id, target.checked)
    CTX->>UT: toggleTaskComplete(taskId, isDone)
    UT->>API: tasksAPI.toggleComplete(taskId, isDone)
    API->>Server: PATCH /tasks/:id { isDone }
    Server-->>API: 200 OK
    API-->>UT: Promise resolves
    UT->>R: dispatch({ type: 'TOGGLE_COMPLETE', id, isDone })
    R-->>UT: New state: task.isDone updated
    UT-->>CTX: Context re-renders consumers
    CTX-->>TDI: Checkbox shows new checked state
```

---

## 2. Flow Diagram

```mermaid
graph TB
    A["👤 Click checkbox"] --> B["onChange fires"]
    B --> C["event.target.checked<br/>= true or false"]
    C --> D["toggleTaskComplete(id, isDone)"]
    D --> E["tasksAPI.toggleComplete(id, isDone)"]
    E --> F["PATCH /tasks/:id<br/>body: { isDone }"]
    F --> G["Server responds 200"]
    G --> H["dispatch({ type: 'TOGGLE_COMPLETE',<br/>id, isDone })"]
    H --> I["Reducer: state.map()"]
    I --> J["Find task where task.id === id"]
    J --> K["Return { ...task, isDone: action.isDone }"]
    K --> L["New state array"]
    L --> M["Context re-renders"]
    M --> N["Checkbox reflects new state"]
```

---

## 3. Code Walkthrough

### 3.1 `TodoItem.jsx` — The Checkbox

```jsx
<input
  className={styles.checkbox}
  id={id}
  type="checkbox"
  checked={isDone}
  onChange={({ target }) => {
    toggleTaskComplete(id, target.checked)
  }}
/>
```

**Line by line:**

| Code | What it does |
|---|---|
| `type="checkbox"` | Renders a checkbox input |
| `checked={isDone}` | **Controlled component** — the checkbox's visual state mirrors the `isDone` prop from context |
| `onChange={({ target }) => ...}` | Destructures the event object to get `target` directly — same as `(event) => { const target = event.target }` |
| `target.checked` | Boolean — `true` if checked, `false` if unchecked |
| `toggleTaskComplete(id, target.checked)` | Calls the context handler with the task ID and the new done status |

### 3.2 `useTasks.js` — The toggleTaskComplete Handler

```jsx
const toggleTaskComplete = useCallback((taskId, isDone) => {
  tasksAPI.toggleComplete(taskId, isDone).then(() => {
    dispatch({ type: 'TOGGLE_COMPLETE', id: taskId, isDone })
  })
}, [])
```

This is the **simplest** handler in the app — no animation, no callback, no setTimeout. Just: API call → dispatch.

**Why no animation?** Toggling a checkbox is a minor visual change — the checkbox itself provides immediate visual feedback. No need for a fade-in/fade-out.

### 3.3 `tasksAPI.toggleComplete()` — The API Call

```jsx
toggleComplete: (id, isDone, signal) => {
  return fetch(`${URL}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isDone }),
    signal,
  })
}
```

| Part | What it does |
|---|---|
| `` `${URL}/${id}` `` | Template literal — builds URL like `http://localhost:3001/tasks/7` |
| `method: 'PATCH'` | **Partial update** — only changes the `isDone` field, leaves `title` untouched |
| `body: JSON.stringify({ isDone })` | Sends only `{ isDone: true }` or `{ isDone: false }` — not the entire task |

**PATCH vs PUT:**

| Method | What it does | Body |
|---|---|---|
| `PUT` | Replace the entire resource | `{ id: 7, title: "Buy milk", isDone: true }` |
| `PATCH` | Partially update the resource | `{ isDone: true }` |

Using PATCH is more efficient — we only send what changed.

### 3.4 The Reducer — `TOGGLE_COMPLETE` case

```jsx
case 'TOGGLE_COMPLETE': {
  const { id, isDone } = action
  return state.map((task) => {
    return task.id === id ? { ...task, isDone } : task
  })
}
```

**The `map` + spread pattern explained:**

```mermaid
graph TB
    A["state.map(task => ...)"] --> B{"task.id === id?"}
    B -->|"No — keep as-is"| C["Return task unchanged"]
    B -->|"Yes — update"| D["Return { ...task, isDone: action.isDone }"]
    C --> E["New array with one updated object"]
    D --> E
```

| Syntax | Meaning |
|---|---|
| `state.map()` | Creates a new array by transforming each element |
| `task.id === id` | Find the task we want to update |
| `{ ...task, isDone }` | **Spread + override** — copy all properties from `task`, then replace `isDone` with the new value |
| `: task` | If it's not the target task, return it unchanged |

**Immutability in action:**

```js
// WRONG — mutates the original object
task.isDone = isDone

// CORRECT — creates a new object with the changed property
{ ...task, isDone }
```

The spread operator `{ ...task }` creates a **shallow copy**. Then `, isDone` overrides just that one field. The original `task` object is never modified.

---

## 4. The `checked` Prop — Controlled Checkbox

```jsx
<input type="checkbox" checked={isDone} onChange={...} />
```

A **controlled checkbox** means React decides whether it's checked — not the DOM. Without `checked={isDone}`, clicking the checkbox would toggle visually but the state wouldn't update.

```mermaid
graph LR
    A["User clicks checkbox"] --> B["onChange fires"]
    B --> C["toggleTaskComplete called"]
    C --> D["API + dispatch"]
    D --> E["New isDone in state"]
    E --> F["Re-render"]
    F --> G["checked={isDone} reflects new value"]
```

If you use `defaultChecked` instead of `checked`, the checkbox would be **uncontrolled** — it toggles on its own and React doesn't track it. That's not what we want here.
