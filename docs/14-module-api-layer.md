# 14 — Module Deep Dive: The API Layer

> **Goal**: Understand how the app communicates with the backend, and how the API abstraction works.

---

## 1. Architecture — Where the API Layer Sits

```mermaid
graph TB
    subgraph "FSD Layers"
        UT["useTasks<br/>(entities/todo/model)"]
        API["tasksAPI<br/>(shared/api/tasks)"]
        SVR["json-server<br/>(external)"]
    end

    UT -->|"calls methods"| API
    API -->|"fetch requests"| SVR
    SVR -->|"JSON responses"| API
    API -->|"resolved promises"| UT
```

The API layer lives in `shared/` because it knows nothing about the domain (tasks, todos). It is a thin wrapper around `fetch` — any part of the app could use it.

---

## 2. The Full Code

```jsx
const URL = 'http://localhost:3001/tasks'

const headers = {
  'Content-Type': 'application/json',
}

const tasksAPI = {
  getAll: (signal) => {
    return fetch(URL, { signal })
      .then((response) => response.json())
  },

  getById: (id, signal) => {
    return fetch(`${URL}/${id}`, { signal })
      .then((response) => response.json())
  },

  add: (task, signal) => {
    return fetch(URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(task),
      signal,
    }).then((response) => response.json())
  },

  delete: (id, signal) => {
    return fetch(`${URL}/${id}`, {
      method: 'DELETE',
      signal,
    })
  },

  deleteAll: (tasks, signal) => {
    return Promise.all(
      tasks.map(({ id }) => tasksAPI.delete(id, signal))
    )
  },

  toggleComplete: (id, isDone, signal) => {
    return fetch(`${URL}/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ isDone }),
      signal,
    })
  },
}

export default tasksAPI
```

---

## 3. REST API Methods Mapped

| Method | HTTP Verb | Endpoint | Body | Response |
|---|---|---|---|---|
| `getAll()` | GET | `/tasks` | — | Array of all tasks |
| `getById(id)` | GET | `/tasks/:id` | — | Single task object |
| `add(task)` | POST | `/tasks` | `{ title, isDone }` | New task with server-generated `id` |
| `delete(id)` | DELETE | `/tasks/:id` | — | Empty response (200) |
| `deleteAll(tasks)` | DELETE | `/tasks/:id` x N | — | Array of responses |
| `toggleComplete(id, isDone)` | PATCH | `/tasks/:id` | `{ isDone }` | Updated task |

```mermaid
graph LR
    subgraph "tasksAPI Methods"
        A["getAll()"]
        B["getById(id)"]
        C["add(task)"]
        D["delete(id)"]
        E["deleteAll(tasks)"]
        F["toggleComplete(id, isDone)"]
    end

    subgraph "HTTP Verbs"
        G["GET"]
        H["POST"]
        I["DELETE"]
        J["PATCH"]
    end

    A --> G
    B --> G
    C --> H
    D --> I
    E --> I
    F --> J
```

### REST conventions explained

| HTTP Method | Purpose | Idempotent? | Safe? |
|---|---|---|---|
| GET | Read data | Yes (calling twice gives same result) | Yes (no side effects) |
| POST | Create new data | No (two POSTs create two resources) | No |
| DELETE | Remove data | Yes (deleting same ID twice = same result) | No |
| PATCH | Partially update data | No (depends on the implementation) | No |

---

## 4. The `fetch` API — Key Concepts

### Basic fetch structure

```js
fetch(url, options)
  .then(response => response.json())   // Parse JSON body
  .then(data => { /* use data */ })     // Work with parsed data
  .catch(error => { /* handle error */ })
```

```mermaid
sequenceDiagram
    participant Code as Your Code
    participant Fetch as fetch()
    participant Server as json-server

    Code->>Fetch: fetch(url, options)
    Fetch->>Server: HTTP Request
    Server-->>Fetch: HTTP Response
    Fetch-->>Code: Response object (raw)
    Code->>Fetch: .then(r => r.json())
    Fetch-->>Code: Parsed JavaScript object
```

### The `options` object

| Option | What it does | Example |
|---|---|---|
| `method` | HTTP verb | `'POST'`, `'PATCH'`, `'DELETE'` |
| `headers` | Request metadata | `{ 'Content-Type': 'application/json' }` |
| `body` | Request payload (must be a string) | `JSON.stringify({ title: 'Buy milk' })` |
| `signal` | AbortController signal for cancellation | `controller.signal` |

### `JSON.stringify()` and `.json()`

```mermaid
graph LR
    A["JS Object<br/>{ title: 'Buy milk' }"] -->|"JSON.stringify()"| B["JSON String<br/>sent over HTTP"]
    B -->|"Server responds"| C["Response object"]
    C -->|"response.json()"| D["JS Object<br/>{ id: 7, title: 'Buy milk' }"]
```

| Direction | Function | What it does |
|---|---|---|
| JS to Server | `JSON.stringify()` | Object to JSON string |
| Server to JS | `response.json()` | JSON string to Object |

---

## 5. The `signal` Parameter — Request Cancellation

Every method accepts an optional `signal` parameter:

```js
getAll: (signal) => {
  return fetch(URL, { signal }).then(r => r.json())
}
```

**What is it?** An `AbortController` signal that lets you cancel an in-flight request:

```js
const controller = new AbortController()

// Start the request
tasksAPI.getAll(controller.signal)

// Cancel it (e.g., user navigated away)
controller.abort()
```

```mermaid
sequenceDiagram
    participant Code as Component
    participant API as tasksAPI
    participant Server as json-server

    Code->>API: getAll(signal)
    API->>Server: GET /tasks
    Code->>Code: Component unmounts
    Code->>API: controller.abort()
    API-->>API: Request cancelled
    Note over API: No .then() runs - no state update on unmounted component
```

**Why is this important?** If a component unmounts while a request is in-flight, the `.then()` callback would try to update state on an unmounted component — causing a React warning and potential bugs. `signal` lets us cancel the request cleanly.

**In this project**: The `signal` parameter is accepted but **never actually passed** by `useTasks`. This is a prepared-but-unused feature — a good practice for future-proofing.

---

## 6. `Promise.all()` — Batch Deletion

```js
deleteAll: (tasks, signal) => {
  return Promise.all(
    tasks.map(({ id }) => tasksAPI.delete(id, signal))
  )
}
```

```mermaid
graph TB
    A["deleteAll called with 3 tasks"] --> B["tasks.map()"]
    B --> C["tasksAPI.delete(1)"]
    B --> D["tasksAPI.delete(2)"]
    B --> E["tasksAPI.delete(3)"]
    C --> F["DELETE /tasks/1"]
    D --> G["DELETE /tasks/2"]
    E --> H["DELETE /tasks/3"]
    F --> I["Promise.all waits for ALL"]
    G --> I
    H --> I
    I --> J["All resolved - .then() fires"]
```

**`Promise.all()` rules:**

| Scenario | Result |
|---|---|
| All promises resolve | `Promise.all` resolves with an array of results |
| Any promise rejects | `Promise.all` rejects immediately (other requests continue but result is ignored) |
| Empty array | Resolves immediately with `[]` |

**Alternative approach**: A single `DELETE /tasks` endpoint that the server handles in bulk would be more efficient. But json-server does not support that, so we loop.

---

## 7. Template Literals — Dynamic URLs

```js
const URL = 'http://localhost:3001/tasks'

// Static URL
fetch(URL, ...)              // http://localhost:3001/tasks

// Dynamic URL with template literal
fetch(`${URL}/${id}`, ...)   // http://localhost:3001/tasks/7
```

Template literals use **backticks** and `${}` for interpolation:

| Syntax | Result |
|---|---|
| `` `${URL}/${id}` `` with `id=7` | `"http://localhost:3001/tasks/7"` |
| `` `${URL}/${id}` `` with `id=42` | `"http://localhost:3001/tasks/42"` |

This is how REST APIs identify specific resources — the ID goes in the URL path.

---

## 8. What is Missing — Error Handling

The current API layer has **no error handling**:

```js
// Current — no .catch()
tasksAPI.add(newTask).then((addedTask) => { ... })

// What if the server is down?
// fetch rejects
// Unhandled Promise Rejection
// UI stays unchanged (user does not know what happened)
```

**Production-grade approach:**

```js
// With error handling
tasksAPI.add(newTask)
  .then((addedTask) => { /* success path */ })
  .catch((error) => {
    console.error('Failed to add task:', error)
    // Show error toast, retry button, etc.
  })
```
