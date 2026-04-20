import Field from '@/shared/ui/Field'
import Button from '@/shared/ui/Button'
import {useContext, useState} from 'react'
import { TasksContext } from '@/entities/todo'

const AddTaskForm = (props) => {
  const { styles } = props

  const [newTaskTitle, setNewTaskTitle] = useState('')

  const {
    addTask,
    newTaskInputRef,
  } = useContext(TasksContext)

  const [error, setError] = useState('')

  // const clearNewTaskTitle = newTaskTitle.trim() //2 ????
  const isNewTaskTitleEmpty = newTaskTitle.length === 0

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!isNewTaskTitleEmpty) {
      addTask(
        newTaskTitle,
        () => setNewTaskTitle('')
      )
    }
  }

  const onInput = (event) => {
    const { value } = event.target
    const clearValue = value.trim() // 1
    const hasOnlySpaces = value.length > 0 && clearValue.length === 0

    console.log(clearValue)

    setNewTaskTitle(value)
    setError(hasOnlySpaces ? 'The task cannot be empty' : '')
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <Field
        className={styles.field}
        label="New task title"
        id="new-task"
        value={newTaskTitle}
        error={error}
        onInput={onInput}
        ref={newTaskInputRef}
      />
      <Button
        type="submit"
        isDisabled={isNewTaskTitleEmpty}
      >
        Add
      </Button>
    </form>
  )
}

export default AddTaskForm
