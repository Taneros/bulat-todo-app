# 20 — Quick Reference

> **Goal**: A cheat sheet for common patterns, imports, and conventions used in this project.

---

## 1. File Structure Cheat Sheet

```
src/
├── app/           → Entry point, routing, global styles
├── pages/         → Route-level components
├── widgets/       → Composed UI blocks (features + entities)
├── features/      → Single user actions
├── entities/      → Business data + its UI
└── shared/        → Reusable, domain-agnostic code
    ├── api/       → Backend communication
    ├── assets/    → Static files (icons, images)
    ├── hooks/     → Generic custom hooks
    ├── ui/        → UI primitives (Button, Field, etc.)
    └── utils/     → Pure utility functions
```

---

## 2. FSD Import Rules

| Layer | Can import from |
|---|---|
| `app` | pages, shared |
| `pages` | widgets, entities, shared |
| `widgets` | features, entities, shared |
| `features` | entities, shared |
| `entities` | shared |
| `shared` | Nothing (only external packages) |

```mermaid
graph BT
    shared --> entities
    entities --> features
    features --> widgets
    widgets --> pages
    pages --> app
```

---

## 3. Import Patterns

```jsx
// Path alias — @ maps to src/
import { TasksContext } from '@/entities/todo'
import Button from '@/shared/ui/Button'
import Todo from '@/widgets/Todo'

// Barrel exports — always import from index, not deep paths
import { TodoItem, TodoList } from '@/entities/todo'        // ✓
import TodoItem from '@/entities/todo/ui/TodoItem/TodoItem'  // ✗

// SCSS modules — import as 'styles' object
import styles from './Button.module.scss'

// Global CSS — side-effect import (no variable needed)
import '@/app/styles'
```

---

## 4. React Hooks Quick Reference

| Hook | Purpose | Syntax |
|---|---|---|
| `useState` | Local state | `const [value, setValue] = useState(initial)` |
| `useReducer` | Complex state | `const [state, dispatch] = useReducer(reducer, init)` |
| `useEffect` | Side effects | `useEffect(() => { ... return cleanup }, [deps])` |
| `useRef` | Mutable ref | `const ref = useRef(null)` |
| `useMemo` | Cache value | `const val = useMemo(() => compute(a), [a])` |
| `useCallback` | Cache function | `const fn = useCallback((x) => do(x), [dep])` |
| `useContext` | Read context | `const { tasks } = useContext(TasksContext)` |
| `memo` | Skip re-render | `export default memo(Component)` |

---

## 5. Reducer Actions Cheat Sheet

| Action | Dispatch | New state |
|---|---|---|
| Load all | `dispatch({ type: 'SET_ALL', tasks })` | Replace with server data |
| Add | `dispatch({ type: 'ADD', task })` | `[...state, task]` |
| Toggle | `dispatch({ type: 'TOGGLE_COMPLETE', id, isDone })` | `state.map(t => t.id === id ? {...t, isDone} : t)` |
| Delete | `dispatch({ type: 'DELETE', id })` | `state.filter(t => t.id !== id)` |
| Delete all | `dispatch({ type: 'DELETE_ALL' })` | `[]` |

---

## 6. API Methods Cheat Sheet

| Method | HTTP | URL | Body |
|---|---|---|---|
| `tasksAPI.getAll()` | GET | `/tasks` | — |
| `tasksAPI.getById(id)` | GET | `/tasks/:id` | — |
| `tasksAPI.add(task)` | POST | `/tasks` | `{ title, isDone }` |
| `tasksAPI.delete(id)` | DELETE | `/tasks/:id` | — |
| `tasksAPI.deleteAll(tasks)` | DELETE | `/tasks/:id` x N | — |
| `tasksAPI.toggleComplete(id, isDone)` | PATCH | `/tasks/:id` | `{ isDone }` |

---

## 7. Context Value — Full Map

```jsx
const value = {
  // Data
  tasks,                  // Array of all tasks
  filteredTasks,          // Array or null (null = no filter)

  // Operations
  addTask,                // (title, callback) => void
  deleteTask,             // (id) => void
  deleteAllTasks,         // () => void
  toggleTaskComplete,     // (id, isDone) => void

  // Search
  searchQuery,            // Current search string
  setSearchQuery,         // (query) => void

  // Refs
  newTaskInputRef,        // Ref to "new task" input
  firstIncompleteTaskRef, // Ref to first incomplete task <li>
  firstIncompleteTaskId,  // ID of first incomplete task

  // Animation
  disappearingTaskId,     // ID of task fading out
  appearingTaskId,        // ID of task fading in
}
```

---

## 8. JavaScript Syntax Cheat Sheet

| Syntax | Name | Example |
|---|---|---|
| `...` (spread) | Spread operator | `[...arr, newItem]`, `{...obj, key: val}` |
| `??` | Nullish coalescing | `val ?? default` — returns default only if val is null/undefined |
| `?.` | Optional chaining | `obj?.prop` — safe access, returns undefined if obj is null |
| `${}` | Template literal | `` `Hello ${name}` `` |
| `{ id }` | Destructuring | `const { id } = task` — extracts `task.id` |
| `({ id })` | Destructuring in params | `(task) => task.id` becomes `({ id }) => id` |
| `...rest` | Rest parameters | `const { to, ...rest } = props` — collects remaining props |
| `() => expr` | Arrow function (implicit return) | `() => ({})` — returns empty object (needs parens) |
| `$&` | Regex match reference | In `.replace()`, refers to the entire matched string |

---

## 9. Key NPM Scripts

```bash
npm run dev      # Start Vite dev server
npm run build    # Production build
npm run lint     # Run ESLint
npm run preview  # Preview production build locally
```

**json-server** (if used):

```bash
npx json-server --watch db.json --port 3001
```
