import { useContext, useEffect } from 'react'
import { TasksContext, TasksProvider } from '@/entities/todo'

const TaskPageContent = (props) => {
  const { params } = props
  const taskId = params.id

  const { singleTask, isTaskLoading, hasTaskError, fetchTask } = useContext(TasksContext)

  useEffect(() => {
    fetchTask(taskId)
  }, [taskId, fetchTask])

  if (isTaskLoading) {
    return <div>Loading...</div>
  }

  if (hasTaskError) {
    return <div>Task not found!</div>
  }

  return (
    <div>
      <h1>{singleTask.title}</h1>
      <p>{singleTask.isDone ? 'Задача выполнена' : 'Задача не выполнена'}</p>
    </div>
  )
}

const TaskPage = (props) => {
  return (
    <TasksProvider>
      <TaskPageContent {...props} />
    </TasksProvider>
  )
}

export default TaskPage
