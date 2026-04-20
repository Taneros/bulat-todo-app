import { useEffect, useState } from "react";
import tasksAPI from "@/shared/api/tasks";

const TaskPage = (props) => {
  const { params } = props;
  const taskId = params.id;

  const [task, setTask] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

useEffect(() => {
  const controller = new AbortController();
  const { signal } = controller;

  setIsLoading(true); // ensure loading state is set at start

  tasksAPI
    .getById(taskId, signal)
    .then((taskData) => {
      setTask(taskData);
      setHasError(false);
    })
    .catch((error) => {
      // Ignore abort errors – they are expected on unmount
      if (error.name !== 'AbortError') {
        setHasError(true);
      }
    })
    .finally(() => {
      // Only set loading false if the request wasn't aborted
      if (!signal.aborted) {
        setIsLoading(false);
      }
    });

  return () => {
    controller.abort(); // cancels the request
  };
}, [taskId]); // Add taskId as dependency if it can change

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (hasError) {
    return <div>Task not found!</div>;
  }

  return (
    <div>
      <h1>{task.title}</h1>
      <p>{task.isDone ? "Задача выполнена" : "Задача не выполнена"}</p>
    </div>
  );
};

export default TaskPage;
