# 06 — Data Flow: Delete Task

> **Goal**: Trace the complete path from "user clicks the delete button on a task" to "the task disappears with animation."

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

    User->>TDI: Clicks ✕ (delete button)
    TDI->>CTX: deleteTask(id)
    CTX->>UT: deleteTask(taskId)
    UT->>API: tasksAPI.delete(taskId)
    API->>Server: DELETE /tasks/:id
    Server-->>API: 200 OK
    API-->>UT: Promise resolves
    UT->>UT: setDisappearingTaskId(taskId)
    Note over UT: CSS fade-out animation plays
    UT->>UT: setTimeout(400ms)
    UT->>R: dispatch({ type: 'DELETE', id: taskId })
    R-->>UT: New state: tasks.filter(t => t.id !== id)
    UT->>UT: setDisappearingTaskId(null)
    UT-->>CTX: Context re-renders consumers
    CTX-->>TDI: Task removed from DOM
```

---

## 2. Flow Diagram

```mermaid
graph TB
    A["👤 Click delete button"] --> B["onClick={() => deleteTask(id)}"]
    B --> C["tasksAPI.delete(taskId)"]
    C --> D["DELETE /tasks/:id → json-server"]
    D --> E["Server responds 200 OK"]
    E --> F["setDisappearingTaskId(taskId)"]
    F --> G["TodoItem gets CSS class: isDisappearing"]
    G --> H["CSS animation: fade-out (400ms)"]
    H --> I["setTimeout(400ms) fires"]
    I --> J["dispatch({ type: 'DELETE', id })"]
    J --> K["Reducer: state.filter(t => t.id !== id)"]
    K --> L["Task removed from state array"]
    L --> M["Context re-renders"]
    M --> N["TodoList: task no longer in the list"]
    I --> O["setDisappearingTaskId(null)"]
```

---

## 3. Code Walkthrough

### 3.1 `TodoItem.jsx` — The Delete Button

```jsx
<button
  className={styles.deleteButton}
  aria-label="Delete"
  title="Delete"
  onClick={() => deleteTask(id)}
>
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M15 5L5 15M5 5L15 15" stroke="#757575" strokeWidth="2" />
  </svg>
</button>
```

**Key points:**

| Syntax | What it means |
|---|---|
| `onClick={() => deleteTask(id)}` | Arrow function that calls `deleteTask` with the task's `id`. We wrap it in `() =>` so it doesn't fire immediately on render |
| `aria-label="Delete"` | Accessibility — screen readers announce "Delete" |
| Inline SVG | An ✕ icon drawn with two diagonal lines |

**Why `() => deleteTask(id)` and not `onClick={deleteTask(id)}`?**

```jsx
// WRONG — calls deleteTask immediately during render (crashes!)
<button onClick={deleteTask(id)}>

// CORRECT — passes a function that will be called when clicked
<button onClick={() => deleteTask(id)}>
```

### 3.2 `useTasks.js` — The deleteTask Handler

```jsx
const deleteTask = useCallback((taskId) => {
  tasksAPI.delete(taskId).then(() => {
    setDisappearingTaskId(taskId)
    setTimeout(() => {
      dispatch({ type: 'DELETE', id: taskId })
      setDisappearingTaskId(null)
    }, 400)
  })
}, [])
```

**Timeline:**

```mermaid
graph LR
    A["deleteTask called"] --> B["API DELETE request"]
    B --> C["Server responds"]
    C --> D["setDisappearingTaskId = taskId"]
    D --> E["400ms animation window"]
    E --> F["dispatch DELETE"]
    F --> G["setDisappearingTaskId = null"]
```

**Why the two-step removal?**

1. **First**: Set `disappearingTaskId` — this tells `TodoItem` to apply a CSS "fade-out" class
2. **Wait 400ms**: Let the CSS animation play
3. **Then**: `dispatch({ type: 'DELETE' })` actually removes the task from state, which removes it from the DOM
4. **Finally**: Clear `disappearingTaskId`

If we dispatched immediately, the task would vanish from the DOM instantly — no animation. The delay creates a smooth visual transition.

### 3.3 `TodoItem.jsx` — How It Reads the Animation State

```jsx
const { disappearingTaskId, appearingTaskId } = useContext(TasksContext)

<li
  className={`
    ${styles.todoItem}
    ${disappearingTaskId === id ? styles.isDisappearing : ''}
    ${appearingTaskId === id ? styles.isAppearing : ''}
  `}
>
```

When `disappearingTaskId === id`, the CSS class `isDisappearing` is added. That class (in `TodoItem.module.scss`) likely has a `transition` or `animation` property that fades the element out.

### 3.4 The Reducer — `DELETE` case

```jsx
case 'DELETE':
  return state.filter((task) => task.id !== action.id)
```

`Array.filter()` returns a **new array** containing only tasks whose `id` does NOT match the deleted one. The original array is untouched (immutability).

---

## 4. The Animation State Machine

```mermaid
stateDiagram-v2
    state "Task exists in state" as Exists
    state "disappearingTaskId = this task's id" as Fading
    state "Task removed from state" as Removed

    [*] --> Exists
    Exists --> Fading: deleteTask() API responds
    Fading --> Removed: 400ms setTimeout fires
    Removed --> [*]
```

| Phase | State variable | DOM | Visual |
|---|---|---|---|
| Before delete | `disappearingTaskId = null` | Task in list | Normal |
| Animation starts | `disappearingTaskId = <this id>` | Task in list, CSS class added | Fading out |
| Animation ends | `disappearingTaskId = null` | Task removed from list | Gone |

---

## 5. What If the API Call Fails?

Currently, this app has **no error handling** on API calls. If `tasksAPI.delete()` rejects (network error, 404, etc.), the `.then()` callback never runs — the task stays in the list with no animation.

This is a **pitfall to be aware of**. A production app would add `.catch()` handling:

```jsx
// Current (no error handling)
tasksAPI.delete(taskId).then(() => { /* ... */ })

// Production-grade (with error handling)
tasksAPI.delete(taskId)
  .then(() => { /* animate + dispatch */ })
  .catch((error) => { console.error('Delete failed:', error) /* show toast */ })
```
