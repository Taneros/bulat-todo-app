# 04 — Data Flow Overview

> **Goal**: Understand how data moves through the entire application — from user action to screen update.

---

## 1. Unidirectional Data Flow — The Core Principle

React enforces **one-way data flow**: data flows *down* (via props/context), events flow *up* (via callbacks). This is not just a React convention — it's the mental model that makes the app predictable.

```mermaid
graph TB
    subgraph "Data flows DOWN"
        A["Provider<br/>(source of truth)"] -->|"context value"| B["Parent"]
        B -->|props| C["Child"]
        C -->|props| D["Grandchild"]
    end

    subgraph "Events flow UP"
        D -->|"callback()"| C
        C -->|"callback()"| B
        B -->|"dispatch()"| A
    end
```

In our app, this looks like:

```mermaid
graph TB
    PROV["TasksProvider<br/>state lives here"] -->|context| TODO["Todo widget"]
    TODO -->|styles prop| ATF["AddTaskForm"]
    TODO -->|styles prop| STF["SearchTaskForm"]
    TODO -->|styles prop| TI["TodoInfo"]
    TODO -->|styles prop| TL["TodoList"]
    TL -->|...task props| TDI["TodoItem"]

    ATF -->|"addTask()"| PROV
    STF -->|"setSearchQuery()"| PROV
    TI -->|"deleteAllTasks()"| PROV
    TDI -->|"toggleTaskComplete()"| PROV
    TDI -->|"deleteTask()"| PROV
```

Notice: every **event** (add, delete, toggle, search) flows *up* to the Provider. Every **data read** flows *down* from the Provider.

---

## 2. The Full Data Lifecycle

Every user action in this app follows the same 4-step cycle:

```mermaid
graph LR
    A["1. User Action<br/>(click, type, submit)"] --> B["2. Handler<br/>(callback from context)"]
    B --> C["3. API Call<br/>(persist to server)"]
    C --> D["4. State Update<br/>(dispatch → re-render)"]
```

| Step | What happens | Who is responsible |
|---|---|---|
| **1. User Action** | User clicks a button, types in a field, toggles a checkbox | Browser event |
| **2. Handler** | The component calls a function it got from context (`addTask`, `deleteTask`, etc.) | Feature/Entity component |
| **3. API Call** | `tasksAPI` sends a fetch request to json-server | `shared/api/tasks` |
| **4. State Update** | `dispatch()` updates the reducer state; React re-renders affected components | `useTasks` (reducer) |

---

## 3. The Three Layers of Data Flow

### 3.1 UI Layer — What the user sees and interacts with

Components that **render** data and **trigger** actions:

| Component | Reads from context | Triggers (calls) |
|---|---|---|
| `AddTaskForm` | `addTask`, `newTaskInputRef` | `addTask(title, callback)` |
| `SearchTaskForm` | `searchQuery`, `setSearchQuery` | `setSearchQuery(value)` |
| `TodoInfo` | `tasks`, `deleteAllTasks` | `deleteAllTasks()` |
| `TodoList` | `tasks`, `filteredTasks` | — (renders only) |
| `TodoItem` | `deleteTask`, `toggleTaskComplete`, `searchQuery`, `disappearingTaskId`, `appearingTaskId`, `firstIncompleteTaskRef`, `firstIncompleteTaskId` | `deleteTask(id)`, `toggleTaskComplete(id, isDone)` |

### 3.2 State Layer — Where data lives and changes

```mermaid
graph TB
    subgraph "useTasks hook"
        R["useReducer<br/>tasks[]"]
        S1["useState<br/>searchQuery"]
        S2["useState<br/>disappearingTaskId"]
        S3["useState<br/>appearingTaskId"]
        REF["useRef<br/>newTaskInputRef"]
    end

    subgraph "useIncompleteTaskScroll hook"
        REF2["useRef<br/>firstIncompleteTaskRef"]
        MEMO["useMemo<br/>firstIncompleteTaskId"]
    end
```

### 3.3 Persistence Layer — Where data is saved

```mermaid
graph LR
    subgraph "tasksAPI"
        GET["getAll()<br/>GET /tasks"]
        POST["add()<br/>POST /tasks"]
        DEL["delete()<br/>DELETE /tasks/:id"]
        PATCH["toggleComplete()<br/>PATCH /tasks/:id"]
        DELALL["deleteAll()<br/>Multiple DELETE"]
    end

    subgraph "json-server"
        DB["db.json<br/>(localStorage-like file)"]
    end

    GET --> DB
    POST --> DB
    DEL --> DB
    PATCH --> DB
    DELALL --> DB
```

---

## 4. End-to-End Data Flow — Complete Map

This diagram shows every data path in the app. Read it from top to bottom:

```mermaid
graph TB
    subgraph "User Actions"
        A1["👤 Type task + Enter"]
        A2["👤 Type search query"]
        A3["👤 Click checkbox"]
        A4["👤 Click delete ✕"]
        A5["👤 Click 'Delete all'"]
        A6["👤 Click 'Show first incomplete'"]
    end

    subgraph "UI Components (features + entities)"
        ATF["AddTaskForm"]
        STF["SearchTaskForm"]
        TDI["TodoItem"]
        TI2["TodoInfo"]
        TODO["Todo"]
    end

    subgraph "State (entities/todo/model)"
        UT["useTasks"]
        SCROLL["useIncompleteTaskScroll"]
        REDUCER["tasksReducer"]
    end

    subgraph "API (shared/api)"
        API["tasksAPI"]
    end

    subgraph "Server"
        SERVER["json-server<br/>db.json"]
    end

    A1 --> ATF
    A2 --> STF
    A3 --> TDI
    A4 --> TDI
    A5 --> TI2
    A6 --> TODO

    ATF -->|"addTask(title, cb)"| UT
    STF -->|"setSearchQuery(q)"| UT
    TDI -->|"toggleTaskComplete(id, isDone)"| UT
    TDI -->|"deleteTask(id)"| UT
    TI2 -->|"deleteAllTasks()"| UT
    TODO -->|"firstIncompleteTaskRef.current?.scrollIntoView()"| SCROLL

    UT -->|"fetch"| API
    API -->|"HTTP"| SERVER
    SERVER -->|"response"| API
    API -->|"data"| UT
    UT -->|"dispatch"| REDUCER
    REDUCER -->|"new state"| UT
    UT -->|"context value"| ATF
    UT -->|"context value"| STF
    UT -->|"context value"| TDI
    UT -->|"context value"| TI2
    UT -->|"context value"| TODO
    SCROLL -->|"context value"| TDI
```

---

## 5. What Each Function Does — Quick Reference

| Function | Source | What it does | API call | Reducer action |
|---|---|---|---|---|
| `addTask(title, cb)` | `useTasks` | Creates a new task | `tasksAPI.add()` → POST | `dispatch({ type: 'ADD' })` |
| `deleteTask(id)` | `useTasks` | Deletes one task (with animation) | `tasksAPI.delete()` → DELETE | `dispatch({ type: 'DELETE' })` |
| `toggleTaskComplete(id, isDone)` | `useTasks` | Toggles task's done status | `tasksAPI.toggleComplete()` → PATCH | `dispatch({ type: 'TOGGLE_COMPLETE' })` |
| `deleteAllTasks()` | `useTasks` | Deletes all tasks after confirm | `tasksAPI.deleteAll()` → multiple DELETE | `dispatch({ type: 'DELETE_ALL' })` |
| `setSearchQuery(q)` | `useTasks` | Updates search filter | None | None (useState only) |
| `getAll()` (on mount) | `useTasks` → `useEffect` | Loads initial data | `tasksAPI.getAll()` → GET | `dispatch({ type: 'SET_ALL' })` |

Each of these is diagrammed in detail in docs **05–10**.

---

## 6. The Animation State Machine

Two special state variables control CSS animations for tasks appearing and disappearing:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Appearing: addTask() completes
    Appearing --> Idle: 400ms setTimeout
    Idle --> Disappearing: deleteTask() completes
    Disappearing --> Idle: 400ms setTimeout + dispatch DELETE
```

| State variable | Set by | Cleared by | CSS effect |
|---|---|---|---|
| `appearingTaskId` | `addTask` after API responds | `setTimeout` 400ms later | Fade-in / slide-in animation |
| `disappearingTaskId` | `deleteTask` after API responds | `setTimeout` 400ms later + dispatch | Fade-out animation, then remove from DOM |

**Why the delay?** The `dispatch` that removes the task from state is delayed by 400ms. During those 400ms, the CSS animation plays. Once the animation finishes, the task is actually removed from the array and disappears from the DOM.
