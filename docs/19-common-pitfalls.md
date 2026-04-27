# 19 — Common React Pitfalls (Found in This Project)

> **Goal**: Learn from the actual bugs, anti-patterns, and risky patterns present in this codebase — so your mentee can recognize and avoid them.

---

## 1. The `deleteAllTasks` Bug — Label Instead of Property

**File**: `entities/todo/model/TasksContext.jsx:44`

```jsx
const value = useMemo(() => ({
  tasks,
  filteredTasks,
  deleteTask,
  deleteAllTasks:        // ← LABEL with no value!
  toggleTaskComplete,    // ← This becomes the value of deleteAllTasks
  searchQuery,
  // ...
}), [...])
```

**What happened**: A colon (`:`) after `deleteAllTasks` makes it a **label**, not a shorthand property. JavaScript interprets the next line as the value. So `deleteAllTasks` in context is actually `toggleTaskComplete`!

**Fix:**

```jsx
deleteAllTasks,          // Shorthand property (correct)
// or
deleteAllTasks: deleteAllTasks,  // Explicit (correct)
```

**Lesson**: When mixing shorthand and explicit properties in an object, be careful with colons.

---

## 2. Missing Error Handling on API Calls

**File**: All handlers in `useTasks.js`

```jsx
const addTask = useCallback((title, callbackAfterAdding) => {
  tasksAPI.add(newTask).then((addedTask) => {
    // What if the server is down? This never runs.
    dispatch({ type: 'ADD', task: addedTask })
  })
  // No .catch() — unhandled promise rejection
}, [])
```

**What happens on failure**: The promise rejects, no `.catch()` handles it, the UI stays unchanged, and the user gets no feedback. The error appears only in the browser console as "Unhandled Promise Rejection."

**Fix:**

```jsx
tasksAPI.add(newTask)
  .then((addedTask) => { /* success */ })
  .catch((error) => {
    console.error('Failed to add task:', error)
    setError('Failed to add task. Please try again.')
  })
```

---

## 3. `console.log` Left in Production Code

**File**: `features/add-task/AddTaskForm.jsx:37`

```jsx
const onInput = (event) => {
  const { value } = event.target
  const clearValue = value.trim()
  const hasOnlySpaces = value.length > 0 && clearValue.length === 0

  console.log(clearValue)  // ← Debug artifact

  setNewTaskTitle(value)
  setError(hasOnlySpaces ? 'The task cannot be empty' : '')
}
```

**Lesson**: Always remove `console.log` before committing. ESLint rules like `no-console` can enforce this automatically.

---

## 4. Commented-Out Code — A Smell

**File**: `features/add-task/AddTaskForm.jsx:18`

```jsx
// const clearNewTaskTitle = newTaskTitle.trim() //2 ????
```

**File**: `entities/todo/model/TasksContext.jsx:29-37`

```jsx
// () => ({})  /  /** ...  () => ({}); ... */
```

**Why this is problematic**:
- Future readers wonder: "Is this important? Should I uncomment it?"
- It clutters the code without adding value
- Version control (git) already preserves history — no need to keep dead code in files

**Lesson**: Delete dead code. Git remembers everything. If you need it back, use `git log` or `git stash`.

---

## 5. Stale Closure Risk in `useCallback`

**File**: `entities/todo/model/useTasks.js:40-47`

```jsx
const deleteAllTasks = useCallback(() => {
  const isConfirmed = confirm('Are you sure you want to delete all?')

  if (isConfirmed) {
    tasksAPI.deleteAll(tasks)  // ← reads 'tasks' from closure
      .then(() => dispatch({ type: 'DELETE_ALL' }))
  }
}, [tasks])  // ← depends on 'tasks'
```

This one is actually **correct** because `[tasks]` is in the dependency array. But imagine if someone forgot it:

```jsx
// DANGER — stale closure
const deleteAllTasks = useCallback(() => {
  tasksAPI.deleteAll(tasks)  // 'tasks' is frozen at first render
}, [])  // ← missing 'tasks' dependency!
```

With `[]`, the `tasks` variable inside the callback would always reference the **initial** empty array — even after tasks are loaded. `deleteAllTasks` would try to delete an empty list.

**Lesson**: Always include every value from the component scope that the callback uses. The `react-hooks/exhaustive-deps` ESLint rule catches this automatically.

---

## 6. `dangerouslySetInnerHTML` — XSS Risk

**File**: `entities/todo/ui/TodoItem/TodoItem.jsx:53`

```jsx
<span dangerouslySetInnerHTML={{ __html: highlightedTitle }} />
```

This is safe **only because** `highlight.js` runs `escapeHTML()` first. But if someone refactors the highlighting logic and forgets the escape, the app becomes vulnerable to XSS.

```mermaid
graph TB
    A["Task title contains<br/>'<script>alert(1)</script>'"] --> B{"escapeHTML called?"}
    B -->|"Yes"| C["&lt;script&gt;...<br/>Rendered as text — safe"]
    B -->|"No — forgot!"| D["<script>...<br/>EXECUTED as code — XSS!"]
```

**Lesson**: Treat `dangerouslySetInnerHTML` as a last resort. If you use it, always sanitize the input. Consider using a library like `DOMPurify` for extra safety.

---

## 7. `confirm()` — Not a React Pattern

**File**: `entities/todo/model/useTasks.js:41`

```jsx
const isConfirmed = confirm('Are you sure you want to delete all?')
```

`confirm()` is a **synchronous, blocking** browser API. It freezes the entire page until the user responds. Issues:

| Problem | Why it matters |
|---|---|
| Not styled | Looks different in every browser |
| Blocks the main thread | The page is unresponsive while the dialog is open |
| Can be suppressed | Browsers allow users to disable these dialogs |
| Not accessible | Some screen readers handle it poorly |

**Better approach**: Build a custom modal component with React state:

```jsx
const [showConfirm, setShowConfirm] = useState(false)

{showConfirm && (
  <ConfirmDialog
    message="Delete all tasks?"
    onConfirm={() => { /* delete */ setShowConfirm(false) }}
    onCancel={() => setShowConfirm(false)}
  />
)}
```

---

## 8. `useTasksLocalStorage.js` — Unused File

**File**: `entities/todo/model/useTasksLocalStorage.js`

This file exists but is **never imported** anywhere. It's likely an earlier implementation that was replaced by the `tasksAPI` + json-server approach.

**Lesson**: Delete unused files. They add confusion ("Should I use this?") and clutter the codebase. Git preserves the history if you ever need it.

---

## 9. Potential Memory Leak — setTimeout Without Cleanup

**File**: `entities/todo/model/useTasks.js:53-57`

```jsx
setTimeout(() => {
  dispatch({ type: 'DELETE', id: taskId })
  setDisappearingTaskId(null)
}, 400)
```

If the component unmounts before the 400ms timeout fires, the callback tries to update state on an unmounted component. While React 18+ no longer warns about this, it's still a potential issue in older versions.

**Fix**: Store the timeout ID and clear it on unmount:

```jsx
const timeoutRef = useRef(null)

useEffect(() => {
  return () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
  }
}, [])
```

---

## 10. Summary — Pitfall Checklist

| Pitfall | Severity | File | Fix |
|---|---|---|---|
| `deleteAllTasks:` label bug | **Critical** | TasksContext.jsx:44 | Use shorthand or explicit property |
| No error handling on API calls | High | useTasks.js | Add `.catch()` handlers |
| `console.log` in production | Low | AddTaskForm.jsx:37 | Remove it |
| Commented-out code | Low | AddTaskForm.jsx:18, TasksContext.jsx:29 | Delete dead code |
| Stale closure risk | Medium | useTasks.js | Always list all deps in useCallback |
| `dangerouslySetInnerHTML` | Medium | TodoItem.jsx:53 | Always escape HTML first |
| Blocking `confirm()` | Low | useTasks.js:41 | Build a React modal |
| Unused file | Low | useTasksLocalStorage.js | Delete it |
| setTimeout without cleanup | Low | useTasks.js:53 | Clear timeout on unmount |
