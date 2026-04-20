const URL = 'http://localhost:3001/tasks'

const headers = {
  'Content-Type': 'application/json',
}

const tasksAPI = {
  getAll: (signal) => {
    return fetch(URL, { signal })
      .then((response) => response.json());
  },

  getById: (id, signal) => {
    return fetch(`${URL}/${id}`, { signal })
      .then((response) => response.json());
  },

  add: (task, signal) => {
    return fetch(URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(task),
      signal,
    }).then((response) => response.json());
  },

  delete: (id, signal) => {
    return fetch(`${URL}/${id}`, {
      method: 'DELETE',
      signal,
    });
  },

  deleteAll: (tasks, signal) => {
    // AbortController cannot cancel multiple fetches individually,
    // but we can pass the same signal to each delete call.
    // If the signal aborts, all pending delete requests will abort.
    return Promise.all(
      tasks.map(({ id }) => tasksAPI.delete(id, signal))
    );
  },

  toggleComplete: (id, isDone, signal) => {
    return fetch(`${URL}/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ isDone }),
      signal,
    });
  },
};

export default tasksAPI
