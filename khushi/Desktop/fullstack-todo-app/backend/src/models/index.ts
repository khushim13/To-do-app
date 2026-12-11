import Task from "./task";
import Subtask from "./subtask";

Task.hasMany(Subtask, {
  as: "subtasks",
  foreignKey: "taskId",
  onDelete: "CASCADE",
});

Subtask.belongsTo(Task, {
  as: "task",
  foreignKey: "taskId",
});

export { Task, Subtask };
